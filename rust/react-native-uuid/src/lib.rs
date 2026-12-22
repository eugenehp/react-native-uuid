//! RFC 9562 UUIDs: versions 1, 3, 4, 5, 6 and 7, plus nil and max.
//!
//! Output matches the [`react-native-uuid`](https://www.npmjs.com/package/react-native-uuid)
//! and [`uuid`](https://www.npmjs.com/package/uuid) npm packages for the same
//! inputs, so IDs can be generated on either side.
//!
//! The crate is `no_std` and doesn't allocate. Time-based UUIDs need a clock:
//! pass the time to the `*_at` functions, or enable the `std` feature for
//! [`v1`], [`v6`] and [`v7`] (system clock).
//!
//! ```
//! use react_native_uuid::{Uuid, v4_from_random, v5, v7_at, validate};
//!
//! // With the default `rng` feature, `v4()` and `random_bytes()` read the OS
//! let id = v4_from_random([0x42; 16]);
//! assert_eq!(id.version(), 4);
//!
//! let named = v5(&Uuid::NAMESPACE_DNS, "example.com");
//! assert_eq!(named.to_string(), "cfbff0d1-9375-5685-968c-48ce8b15ae17");
//!
//! // v7 UUIDs sort by creation time (here with an explicit clock)
//! let a = v7_at(1_700_000_000_000, &[1; 16]);
//! let b = v7_at(1_700_000_000_000, &[2; 16]);
//! assert!(a < b);
//! assert!(validate("cfbff0d1-9375-5685-968c-48ce8b15ae17"));
//! ```
//!
//! # Features
//!
//! - `rng` (default): random bytes from the OS via `getrandom` (works without
//!   `std`), used by [`v4`], [`random_bytes`], and defaults in
//!   [`v1_with`]/[`v6_with`]. Without it, supply bytes yourself
//!   ([`v4_from_random`], [`v7_at`], [`V1Options::random`]).
//! - `std`: the system clock, for [`v1`], [`v6`] and [`v7`] and for
//!   [`v1_with`]/[`v6_with`] without `msecs`.

#![no_std]
#![deny(unsafe_code)]
#![warn(missing_docs)]

#[cfg(any(feature = "std", test))]
extern crate std;

mod hash;
// The v1/v6/v7 sequences need atomic compare-and-swap (all common targets
// have it; e.g. thumbv6m doesn't)
#[cfg(target_has_atomic = "8")]
mod sync;
mod uuid;
mod v1;
mod v7;

use core::fmt;

pub use crate::uuid::Uuid;
pub use crate::v1::V1Options;
#[cfg(target_has_atomic = "8")]
pub use crate::v1::{v1_at, v6_at};
#[cfg(target_has_atomic = "8")]
pub use crate::v7::v7_at;
pub use crate::v7::v7_with;

/// Errors from parsing and generating UUIDs.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
#[non_exhaustive]
pub enum Error {
    /// The string is not a valid UUID (see [`validate`]).
    InvalidUuid,
    /// No longer returned: since 3.1.1, [`v1`] and [`v6`] pick a new node ID
    /// instead of failing above 10,000 UUIDs per millisecond. Kept so existing
    /// matches still compile.
    TooManyUuids,
    /// No random source: the OS failed, or the `rng` feature is disabled and
    /// no random bytes were supplied.
    RandomUnavailable,
    /// No clock: the `std` feature is disabled and no `msecs` was supplied.
    ClockUnavailable,
}

impl fmt::Display for Error {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        f.write_str(match self {
            Error::InvalidUuid => "Invalid UUID",
            Error::TooManyUuids => "Can't create more than 10M uuids/sec",
            Error::RandomUnavailable => "No random source available",
            Error::ClockUnavailable => "No clock available (enable the `std` feature)",
        })
    }
}

impl core::error::Error for Error {}

/// 16 random bytes from the OS.
pub fn random_bytes() -> Result<[u8; 16], Error> {
    #[cfg(feature = "rng")]
    {
        let mut bytes = [0u8; 16];
        getrandom::fill(&mut bytes).map_err(|_| Error::RandomUnavailable)?;
        Ok(bytes)
    }
    #[cfg(not(feature = "rng"))]
    {
        Err(Error::RandomUnavailable)
    }
}

/// Milliseconds since the Unix epoch, from the system clock (`std` feature).
fn now_ms() -> Result<u64, Error> {
    #[cfg(feature = "std")]
    {
        Ok(std::time::SystemTime::now()
            .duration_since(std::time::UNIX_EPOCH)
            .map(|d| d.as_millis() as u64)
            .unwrap_or(0))
    }
    #[cfg(not(feature = "std"))]
    {
        Err(Error::ClockUnavailable)
    }
}

/// Whether `s` is a valid UUID string: hyphenated hex (any case), versions
/// 1-8 with the RFC variant, the nil UUID, or the max UUID.
pub fn validate(s: &str) -> bool {
    Uuid::parse_str(s).is_ok()
}

/// The version of a UUID string: 1-8, `0` for nil, `15` for max.
pub fn version(s: &str) -> Result<u8, Error> {
    Uuid::parse_str(s).map(|u| u.version())
}

// ---- v4 ----

/// Build a v4 UUID from 16 random bytes (version and variant bits are set).
pub const fn v4_from_random(mut random: [u8; 16]) -> Uuid {
    random[6] = (random[6] & 0x0f) | 0x40;
    random[8] = (random[8] & 0x3f) | 0x80;
    Uuid::from_bytes(random)
}

/// Generate a random (version 4) UUID.
///
/// # Panics
/// If the OS random source fails.
#[cfg(feature = "rng")]
pub fn v4() -> Uuid {
    v4_from_random(random_bytes().expect("OS random source failed"))
}

// ---- v3 / v5 ----

fn v35(version: u8, hash: &[u8]) -> Uuid {
    let mut b = [0u8; 16];
    b.copy_from_slice(&hash[..16]);
    b[6] = (b[6] & 0x0f) | version;
    b[8] = (b[8] & 0x3f) | 0x80;
    Uuid::from_bytes(b)
}

/// Name-based (version 3, MD5) UUID. `name` is hashed as bytes; for strings
/// that is UTF-8, like the JS package.
pub fn v3(namespace: &Uuid, name: impl AsRef<[u8]>) -> Uuid {
    v35(0x30, &hash::md5(&[namespace.as_bytes(), name.as_ref()]))
}

/// Name-based (version 5, SHA-1) UUID. `name` is hashed as bytes; for
/// strings that is UTF-8, like the JS package.
pub fn v5(namespace: &Uuid, name: impl AsRef<[u8]>) -> Uuid {
    v35(0x50, &hash::sha1(&[namespace.as_bytes(), name.as_ref()]))
}

// ---- v1 / v6 ----

/// Generate a time-based (version 1) UUID.
///
/// UUIDs from this process are unique: the node ID and clock sequence are
/// random per process, and a new random node ID is picked after 10,000 UUIDs
/// in one millisecond or when the clock goes back. Errors only if the OS
/// random source fails. Needs the `std` (clock) and `rng` features.
#[cfg(all(feature = "std", feature = "rng", target_has_atomic = "8"))]
pub fn v1() -> Result<Uuid, Error> {
    Ok(v1_at(now_ms()?, &random_bytes()?))
}

/// Generate a version 1 UUID from options, without touching the sequence of
/// [`v1`]. Unset fields: the system clock (`std` feature; otherwise
/// [`Error::ClockUnavailable`]), `nsecs` 0, and node and clock sequence from
/// [`V1Options::random`] (or the OS with the `rng` feature).
pub fn v1_with(options: &V1Options) -> Result<Uuid, Error> {
    v1::v1_with_options(options, now_ms, random_bytes).map(Uuid::from_bytes)
}

/// Generate a reordered time-based (version 6) UUID. Sorts by creation time;
/// shares the sequence of [`v1`], with a random node and clock sequence for
/// every UUID. Needs the `std` (clock) and `rng` features.
#[cfg(all(feature = "std", feature = "rng", target_has_atomic = "8"))]
pub fn v6() -> Result<Uuid, Error> {
    Ok(v6_at(now_ms()?, &random_bytes()?))
}

/// Generate a version 6 UUID from options (see [`v1_with`]).
pub fn v6_with(options: &V1Options) -> Result<Uuid, Error> {
    v1_with(options).map(|u| u.to_v6())
}

// ---- v7 ----

/// Generate a Unix-time-based (version 7) UUID. UUIDs from this process
/// strictly increase, even within one millisecond.
///
/// Needs the `std` (clock) and `rng` features.
///
/// # Panics
/// If the OS random source fails.
#[cfg(all(feature = "std", feature = "rng", target_has_atomic = "8"))]
pub fn v7() -> Uuid {
    let now = now_ms().expect("std clock");
    v7_at(now, &random_bytes().expect("OS random source failed"))
}

/// Convert a v1 UUID to the equivalent v6 UUID.
pub const fn v1_to_v6(uuid: &Uuid) -> Uuid {
    uuid.to_v6()
}

/// Convert a v6 UUID to the equivalent v1 UUID.
pub const fn v6_to_v1(uuid: &Uuid) -> Uuid {
    uuid.to_v1()
}

// Compile and run the README examples as doctests (they use the std feature)
#[cfg(all(doctest, feature = "std"))]
#[doc = include_str!("../README.md")]
struct ReadmeDoctests;
