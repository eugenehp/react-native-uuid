#[cfg(target_has_atomic = "8")]
use crate::Uuid;
#[cfg(target_has_atomic = "8")]
use crate::sync::SpinLock;

/// Options for [`v1_with`](crate::v1_with) and [`v6_with`](crate::v6_with).
///
/// Calls with options are stateless: they don't use or change the sequence of
/// [`v1`](crate::v1)/[`v6`](crate::v6)/[`v1_at`]/[`v6_at`], like `v1(options)`
/// in the JS and `uuid` packages.
#[derive(Clone, Copy, Debug, Default, PartialEq, Eq)]
pub struct V1Options {
    /// 6-byte node ID. Defaults to `random[10..16]` with the multicast bit set.
    pub node: Option<[u8; 6]>,
    /// 14-bit clock sequence. Defaults to `random[8..10]`.
    pub clockseq: Option<u16>,
    /// Milliseconds since the Unix epoch. Defaults to the current time with
    /// the `std` feature; required without it.
    pub msecs: Option<u64>,
    /// Extra 100-nanosecond units added to `msecs`. Defaults to 0.
    pub nsecs: Option<u32>,
    /// 16 random bytes for a default `node` and `clockseq`. Defaults to OS
    /// randomness (with the `rng` feature).
    pub random: Option<[u8; 16]>,
}

// Sequence for calls without options (same algorithm as the `uuid` package):
// within one millisecond nsecs counts up; after 10,000 UUIDs in a millisecond,
// or if the clock goes back, a new random node ID is picked.
#[cfg(target_has_atomic = "8")]
struct State {
    msecs: Option<u64>,
    nsecs: u32,
    node: Option<[u8; 6]>,
    clockseq: u16,
}

#[cfg(target_has_atomic = "8")]
static STATE: SpinLock<State> = SpinLock::new(State {
    msecs: None,
    nsecs: 0,
    node: None,
    clockseq: 0,
});

fn random_node(random: &[u8; 16]) -> [u8; 6] {
    let mut node = [0u8; 6];
    node.copy_from_slice(&random[10..16]);
    node[0] |= 0x01; // multicast bit: not a real MAC address
    node
}

fn random_clockseq(random: &[u8; 16]) -> u16 {
    (((random[8] as u16) << 8) | random[9] as u16) & 0x3fff
}

// Milliseconds between the Gregorian epoch (1582-10-15) and the Unix epoch
const GREGORIAN_OFFSET_MS: u64 = 12_219_292_800_000;

/// v1 UUID bytes from all fields.
fn v1_bytes(msecs: u64, nsecs: u32, clockseq: u16, node: [u8; 6]) -> [u8; 16] {
    // 60-bit count of 100ns intervals since the Gregorian epoch
    let ts = (msecs + GREGORIAN_OFFSET_MS) * 10_000 + nsecs as u64;
    let tl = ts as u32;
    let tmh = ((ts >> 32) & 0xfff_ffff) as u32;

    let mut b = [0u8; 16];
    b[0..4].copy_from_slice(&tl.to_be_bytes());
    b[4] = (tmh >> 8) as u8;
    b[5] = tmh as u8;
    b[6] = ((tmh >> 24) & 0x0f) as u8 | 0x10;
    b[7] = (tmh >> 16) as u8;
    b[8] = (clockseq >> 8) as u8 | 0x80;
    b[9] = clockseq as u8;
    b[10..16].copy_from_slice(&node);
    b
}

/// v1 bytes from options. `random` is only called when a default is needed.
pub(crate) fn v1_with_options(
    opts: &V1Options,
    now: impl FnOnce() -> Result<u64, crate::Error>,
    random: impl FnOnce() -> Result<[u8; 16], crate::Error>,
) -> Result<[u8; 16], crate::Error> {
    let needs_random = opts.node.is_none() || opts.clockseq.is_none();
    let rnds = match (opts.random, needs_random) {
        (Some(r), _) => r,
        (None, true) => random()?,
        (None, false) => [0; 16],
    };
    Ok(v1_bytes(
        match opts.msecs {
            Some(msecs) => msecs,
            None => now()?,
        },
        opts.nsecs.unwrap_or(0),
        opts.clockseq.unwrap_or_else(|| random_clockseq(&rnds)),
        opts.node.unwrap_or_else(|| random_node(&rnds)),
    ))
}

#[cfg(target_has_atomic = "8")]
/// Next v1 bytes in the process-wide sequence. `for_v6` gives each UUID a
/// random node and clock sequence from `random`.
fn v1_sequence(now: u64, random: &[u8; 16], for_v6: bool) -> [u8; 16] {
    let mut s = STATE.lock();
    match s.msecs {
        Some(last) if now == last => {
            s.nsecs += 1;
            if s.nsecs >= 10_000 {
                s.node = None;
                s.nsecs = 0;
            }
        }
        Some(last) if now < last => s.node = None, // clock went back
        _ => s.nsecs = 0,
    }
    let node = match s.node {
        Some(node) => node,
        None => {
            let node = random_node(random);
            s.node = Some(node);
            s.clockseq = random_clockseq(random);
            node
        }
    };
    s.msecs = Some(now);
    let (nsecs, clockseq) = (s.nsecs, s.clockseq);
    drop(s);

    if for_v6 {
        v1_bytes(now, nsecs, random_clockseq(random), random_node(random))
    } else {
        v1_bytes(now, nsecs, clockseq, node)
    }
}

#[cfg(target_has_atomic = "8")]
/// Generate the next version 1 UUID of the process-wide sequence for time
/// `now` (Unix milliseconds), using `random` when a new node ID is needed.
///
/// Like [`v1`](crate::v1) with your own clock and random source. UUIDs are
/// unique within the process: up to 10,000 per millisecond share a node ID,
/// then (or when the clock goes back) a new node ID comes from `random`.
pub fn v1_at(now: u64, random: &[u8; 16]) -> Uuid {
    Uuid::from_bytes(v1_sequence(now, random, false))
}

#[cfg(target_has_atomic = "8")]
/// Generate the next version 6 UUID of the process-wide sequence (shared
/// with [`v1_at`]) for time `now`. Node and clock sequence come from `random`.
pub fn v6_at(now: u64, random: &[u8; 16]) -> Uuid {
    Uuid::from_bytes(v1_sequence(now, random, true)).to_v6()
}
