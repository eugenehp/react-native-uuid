//! C API over the `react-native-uuid` crate. See `packages/rust/cpp/react_native_uuid.h`.
//!
//! Pointers come from the JSI module (C++), which sizes every buffer; each
//! function still checks for null.

#![no_std]

#[cfg(test)]
extern crate std;

use core::cell::UnsafeCell;
use core::slice;
use core::sync::atomic::{AtomicBool, Ordering};

use react_native_uuid::{Error, Uuid};

const OK: i32 = 0;
const ERR_INVALID_UUID: i32 = 1;
const ERR_TOO_MANY_UUIDS: i32 = 2;
const ERR_RANDOM_UNAVAILABLE: i32 = 3;
const ERR_NULL_POINTER: i32 = 4;
const LEN: usize = 36;

// One OS call per 256 UUIDs instead of one per UUID
const POOL_SIZE: usize = 4096;

struct Pool {
    bytes: [u8; POOL_SIZE],
    pos: usize,
}

// A tiny spin lock (no std Mutex); the critical section copies 16 bytes
struct PoolLock {
    locked: AtomicBool,
    pool: UnsafeCell<Pool>,
}

// SAFETY: `pool` is only accessed while `locked` is held (see with_pool)
unsafe impl Sync for PoolLock {}

static POOL: PoolLock = PoolLock {
    locked: AtomicBool::new(false),
    pool: UnsafeCell::new(Pool {
        bytes: [0; POOL_SIZE],
        pos: POOL_SIZE,
    }),
};

fn with_pool<R>(f: impl FnOnce(&mut Pool) -> R) -> R {
    while POOL
        .locked
        .compare_exchange_weak(false, true, Ordering::Acquire, Ordering::Relaxed)
        .is_err()
    {
        core::hint::spin_loop();
    }
    // SAFETY: the lock is held until the store below
    let result = f(unsafe { &mut *POOL.pool.get() });
    POOL.locked.store(false, Ordering::Release);
    result
}

/// 16 random bytes from a pool refilled from the OS.
fn random() -> Result<[u8; 16], Error> {
    with_pool(|pool| {
        if pool.pos + 16 > POOL_SIZE {
            getrandom::fill(&mut pool.bytes).map_err(|_| Error::RandomUnavailable)?;
            pool.pos = 0;
        }
        let range = pool.pos..pool.pos + 16;
        let mut out = [0u8; 16];
        out.copy_from_slice(&pool.bytes[range.clone()]);
        // Don't keep handed-out bytes around
        pool.bytes[range].fill(0);
        pool.pos += 16;
        Ok(out)
    })
}

fn code(err: Error) -> i32 {
    match err {
        Error::InvalidUuid => ERR_INVALID_UUID,
        Error::TooManyUuids => ERR_TOO_MANY_UUIDS,
        _ => ERR_RANDOM_UNAVAILABLE,
    }
}

/// Write `uuid` as 36 chars at `out`.
///
/// # Safety
/// `out` must be valid for 36 bytes of writes.
unsafe fn write(uuid: Uuid, out: *mut u8) {
    let mut buf = [0u8; LEN];
    uuid.encode_lower(&mut buf);
    // SAFETY: caller guarantees 36 writable bytes
    unsafe { core::ptr::copy_nonoverlapping(buf.as_ptr(), out, LEN) };
}

/// # Safety
/// `out` must be null or valid for 36 bytes of writes.
unsafe fn emit(result: Result<Uuid, Error>, out: *mut u8) -> i32 {
    if out.is_null() {
        return ERR_NULL_POINTER;
    }
    match result {
        // SAFETY: out is non-null and the caller guarantees 36 bytes
        Ok(uuid) => unsafe {
            write(uuid, out);
            OK
        },
        Err(e) => code(e),
    }
}

/// # Safety
/// `ptr` must be null or valid for `len` bytes of reads.
unsafe fn bytes<'a>(ptr: *const u8, len: usize) -> Option<&'a [u8]> {
    if ptr.is_null() {
        // A null pointer is fine for an empty slice
        return (len == 0).then_some(&[]);
    }
    // SAFETY: caller guarantees `len` readable bytes
    Some(unsafe { slice::from_raw_parts(ptr, len) })
}

/// # Safety
/// `ptr` must be null or valid for `len` bytes of reads.
unsafe fn parse(ptr: *const u8, len: usize) -> Result<Uuid, Error> {
    // SAFETY: forwarded from the caller
    let s = unsafe { bytes(ptr, len) }.ok_or(Error::InvalidUuid)?;
    let s = core::str::from_utf8(s).map_err(|_| Error::InvalidUuid)?;
    Uuid::parse_str(s)
}

/// # Safety
/// `out` must be null or valid for 36 bytes of writes.
#[unsafe(no_mangle)]
pub unsafe extern "C" fn rnuuid_v1(out: *mut u8) -> i32 {
    let result = random().map(|r| react_native_uuid::v1_at(now_ms(), &r));
    unsafe { emit(result, out) }
}

/// # Safety
/// `out` must be null or valid for 36 bytes of writes.
#[unsafe(no_mangle)]
pub unsafe extern "C" fn rnuuid_v4(out: *mut u8) -> i32 {
    let result = random().map(react_native_uuid::v4_from_random);
    unsafe { emit(result, out) }
}

/// # Safety
/// `out` must be null or valid for 36 bytes of writes.
#[unsafe(no_mangle)]
pub unsafe extern "C" fn rnuuid_v6(out: *mut u8) -> i32 {
    let result = random().map(|r| react_native_uuid::v6_at(now_ms(), &r));
    unsafe { emit(result, out) }
}

/// # Safety
/// `out` must be null or valid for 36 bytes of writes.
#[unsafe(no_mangle)]
pub unsafe extern "C" fn rnuuid_v7(out: *mut u8) -> i32 {
    unsafe { emit(v7(), out) }
}

/// Milliseconds since the Unix epoch.
fn now_ms() -> u64 {
    let mut ts = libc::timespec {
        tv_sec: 0,
        tv_nsec: 0,
    };
    // SAFETY: `ts` is a valid timespec to write into
    if unsafe { libc::clock_gettime(libc::CLOCK_REALTIME, &mut ts) } != 0 {
        return 0;
    }
    (ts.tv_sec as u64) * 1000 + (ts.tv_nsec as u64) / 1_000_000
}

/// Panics can't unwind into C, and there's no std to print them: abort.
#[cfg(not(test))]
#[panic_handler]
fn panic(_: &core::panic::PanicInfo) -> ! {
    // SAFETY: abort() takes no arguments and never returns
    unsafe { libc::abort() }
}

/// The precompiled `core` library references this unwinding hook (on Apple
/// targets through its unwind tables). Nothing unwinds with panic = "abort",
/// so it's never called; the iOS build keeps it out of the exported symbols.
#[cfg(not(test))]
#[unsafe(no_mangle)]
extern "C" fn rust_eh_personality() {}

fn v7() -> Result<Uuid, Error> {
    random().map(|r| react_native_uuid::v7_at(now_ms(), &r))
}

/// # Safety
/// `name` valid for `name_len` reads, `ns` for `ns_len` reads, `out` for 36
/// writes (each may be null only where its length is 0, except `out`).
#[unsafe(no_mangle)]
pub unsafe extern "C" fn rnuuid_v3(
    name: *const u8,
    name_len: usize,
    ns: *const u8,
    ns_len: usize,
    out: *mut u8,
) -> i32 {
    unsafe {
        v35(
            |n, s| react_native_uuid::v3(n, s),
            name,
            name_len,
            ns,
            ns_len,
            out,
        )
    }
}

/// # Safety
/// Same as [`rnuuid_v3`].
#[unsafe(no_mangle)]
pub unsafe extern "C" fn rnuuid_v5(
    name: *const u8,
    name_len: usize,
    ns: *const u8,
    ns_len: usize,
    out: *mut u8,
) -> i32 {
    unsafe {
        v35(
            |n, s| react_native_uuid::v5(n, s),
            name,
            name_len,
            ns,
            ns_len,
            out,
        )
    }
}

unsafe fn v35(
    f: impl Fn(&Uuid, &[u8]) -> Uuid,
    name: *const u8,
    name_len: usize,
    ns: *const u8,
    ns_len: usize,
    out: *mut u8,
) -> i32 {
    let result = (|| {
        // SAFETY: forwarded from the caller
        let ns = unsafe { parse(ns, ns_len) }?;
        let name = unsafe { bytes(name, name_len) }.ok_or(Error::InvalidUuid)?;
        Ok(f(&ns, name))
    })();
    unsafe { emit(result, out) }
}

/// # Safety
/// `out` must be null or valid for `count * 36` bytes of writes.
unsafe fn batch(out: *mut u8, count: usize, mut next: impl FnMut() -> Result<Uuid, Error>) -> i32 {
    if out.is_null() {
        return if count == 0 { OK } else { ERR_NULL_POINTER };
    }
    for i in 0..count {
        match next() {
            // SAFETY: i < count, so out + i * 36 has 36 writable bytes
            Ok(uuid) => unsafe { write(uuid, out.add(i * LEN)) },
            Err(e) => return code(e),
        }
    }
    OK
}

/// # Safety
/// `out` must be null or valid for `count * 36` bytes of writes.
#[unsafe(no_mangle)]
pub unsafe extern "C" fn rnuuid_v4_batch(out: *mut u8, count: usize) -> i32 {
    unsafe {
        batch(out, count, || {
            random().map(react_native_uuid::v4_from_random)
        })
    }
}

/// # Safety
/// `out` must be null or valid for `count * 36` bytes of writes.
#[unsafe(no_mangle)]
pub unsafe extern "C" fn rnuuid_v7_batch(out: *mut u8, count: usize) -> i32 {
    unsafe { batch(out, count, v7) }
}

/// # Safety
/// `s` must be null or valid for `len` bytes of reads.
#[unsafe(no_mangle)]
pub unsafe extern "C" fn rnuuid_validate(s: *const u8, len: usize) -> i32 {
    unsafe { parse(s, len) }.is_ok() as i32
}

/// # Safety
/// `s` must be null or valid for `len` bytes of reads.
#[unsafe(no_mangle)]
pub unsafe extern "C" fn rnuuid_version(s: *const u8, len: usize) -> i32 {
    unsafe { parse(s, len) }.map_or(-1, |u| u.version() as i32)
}

#[cfg(test)]
mod tests {
    use super::*;

    use std::{string::String, vec, vec::Vec};

    fn call(f: unsafe extern "C" fn(*mut u8) -> i32) -> String {
        let mut out = [0u8; LEN];
        assert_eq!(unsafe { f(out.as_mut_ptr()) }, OK);
        String::from_utf8(out.to_vec()).unwrap()
    }

    #[test]
    fn generators() {
        for (f, v) in [
            (rnuuid_v1 as unsafe extern "C" fn(*mut u8) -> i32, 1),
            (rnuuid_v4, 4),
            (rnuuid_v6, 6),
            (rnuuid_v7, 7),
        ] {
            let s = call(f);
            let len = s.len();
            assert_eq!(unsafe { rnuuid_version(s.as_ptr(), len) }, v);
        }
    }

    #[test]
    fn name_based() {
        let ns = "6ba7b810-9dad-11d1-80b4-00c04fd430c8";
        let name = "example.com";
        let mut out = [0u8; LEN];
        let rc = unsafe {
            rnuuid_v5(
                name.as_ptr(),
                name.len(),
                ns.as_ptr(),
                ns.len(),
                out.as_mut_ptr(),
            )
        };
        assert_eq!(rc, OK);
        assert_eq!(&out, b"cfbff0d1-9375-5685-968c-48ce8b15ae17");
        let rc = unsafe {
            rnuuid_v3(
                name.as_ptr(),
                name.len(),
                b"bad".as_ptr(),
                3,
                out.as_mut_ptr(),
            )
        };
        assert_eq!(rc, ERR_INVALID_UUID);
        // Empty name with a null pointer
        let rc = unsafe {
            rnuuid_v3(
                core::ptr::null(),
                0,
                ns.as_ptr(),
                ns.len(),
                out.as_mut_ptr(),
            )
        };
        assert_eq!(rc, OK);
    }

    #[test]
    fn batches() {
        let mut out = vec![0u8; LEN * 100];
        assert_eq!(unsafe { rnuuid_v7_batch(out.as_mut_ptr(), 100) }, OK);
        let ids: Vec<&[u8]> = out.chunks(LEN).collect();
        assert!(ids.windows(2).all(|w| w[0] < w[1]));
        assert_eq!(unsafe { rnuuid_v4_batch(out.as_mut_ptr(), 100) }, OK);
        assert_eq!(unsafe { rnuuid_v4_batch(core::ptr::null_mut(), 0) }, OK);
        assert_eq!(
            unsafe { rnuuid_v4_batch(core::ptr::null_mut(), 1) },
            ERR_NULL_POINTER
        );
    }

    #[test]
    fn validation() {
        let ok = "6BA7B810-9DAD-11D1-80B4-00C04FD430C8";
        assert_eq!(unsafe { rnuuid_validate(ok.as_ptr(), ok.len()) }, 1);
        assert_eq!(unsafe { rnuuid_validate(b"nope".as_ptr(), 4) }, 0);
        assert_eq!(unsafe { rnuuid_validate(core::ptr::null(), 0) }, 0);
        assert_eq!(unsafe { rnuuid_version(b"nope".as_ptr(), 4) }, -1);
        assert_eq!(
            unsafe { rnuuid_v4(core::ptr::null_mut()) },
            ERR_NULL_POINTER
        );
    }
}
