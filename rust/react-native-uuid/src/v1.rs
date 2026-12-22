use std::sync::Mutex;

use crate::{Error, Uuid};

/// Options for [`v1_with`](crate::v1_with) and [`v6_with`](crate::v6_with).
/// Unset fields use the generator's state or fresh random values, like the
/// options object of `v1()` in the JS package.
#[derive(Clone, Copy, Debug, Default, PartialEq, Eq)]
pub struct V1Options {
    /// 6-byte node ID. Defaults to a random value with the multicast bit set.
    pub node: Option<[u8; 6]>,
    /// 14-bit clock sequence. Defaults to a random value.
    pub clockseq: Option<u16>,
    /// Milliseconds since the Unix epoch. Defaults to the current time.
    pub msecs: Option<u64>,
    /// Extra 100-nanosecond units (0-9999) added to `msecs`.
    pub nsecs: Option<u32>,
    /// 16 random bytes that seed `node` and `clockseq` when they're needed.
    pub random: Option<[u8; 16]>,
}

struct State {
    node: Option<[u8; 6]>,
    clockseq: Option<u16>,
    last_msecs: u64,
    last_nsecs: u32,
}

static STATE: Mutex<State> = Mutex::new(State {
    node: None,
    clockseq: None,
    last_msecs: 0,
    last_nsecs: 0,
});

// Milliseconds between the Gregorian epoch (1582-10-15) and the Unix epoch
const GREGORIAN_OFFSET_MS: u64 = 12_219_292_800_000;

/// Port of `v1Bytes` from the JS package. `random_node` (used by v6) makes
/// node and clockseq random per call instead of per process.
pub(crate) fn v1_bytes(
    opts: &V1Options,
    random_node: bool,
    now: impl FnOnce() -> u64,
    random: impl FnOnce() -> Result<[u8; 16], Error>,
) -> Result<[u8; 16], Error> {
    let mut state = STATE.lock().unwrap_or_else(|e| e.into_inner());

    let mut node = opts.node.or(if random_node { None } else { state.node });
    let mut clockseq = opts
        .clockseq
        .or(if random_node { None } else { state.clockseq });

    // node and clockseq are seeded lazily, only when needed
    if node.is_none() || clockseq.is_none() {
        let seed = match opts.random {
            Some(r) => r,
            None => random()?,
        };
        if node.is_none() {
            // 47 random bits + multicast bit
            let n = [seed[0] | 0x01, seed[1], seed[2], seed[3], seed[4], seed[5]];
            if !random_node {
                state.node = Some(n);
            }
            node = Some(n);
        }
        if clockseq.is_none() {
            let cs = (((seed[6] as u16) << 8) | seed[7] as u16) & 0x3fff;
            if !random_node {
                state.clockseq = Some(cs);
            }
            clockseq = Some(cs);
        }
    }
    let node = node.expect("seeded above");
    let mut clockseq = clockseq.expect("seeded above") & 0x3fff;

    let msecs = opts.msecs.unwrap_or_else(now);
    let mut nsecs = opts.nsecs.unwrap_or(state.last_nsecs + 1);

    // Time since the last UUID, in 100ns units. Negative means the clock went back
    let dt = (msecs as i128 - state.last_msecs as i128) * 10_000
        + (nsecs as i128 - state.last_nsecs as i128);

    if dt < 0 && opts.clockseq.is_none() {
        clockseq = (clockseq + 1) & 0x3fff;
    }
    if (dt < 0 || msecs > state.last_msecs) && opts.nsecs.is_none() {
        nsecs = 0;
    }
    if nsecs >= 10_000 {
        return Err(Error::TooManyUuids);
    }

    state.last_msecs = msecs;
    state.last_nsecs = nsecs;
    if !random_node {
        state.clockseq = Some(clockseq);
    }
    drop(state);

    let msecs = msecs + GREGORIAN_OFFSET_MS;
    let mut b = [0u8; 16];

    // time_low: low 32 bits of the 100ns timestamp
    let tl = ((msecs & 0xfff_ffff) * 10_000 + nsecs as u64) % 0x1_0000_0000;
    b[0..4].copy_from_slice(&(tl as u32).to_be_bytes());

    // time_mid and time_high. Computed in f64 exactly like the JS package so
    // the result is bit-identical, including rounding at tie boundaries
    let tmh = (((msecs as f64 / 4_294_967_296.0) * 10_000.0) as i64 & 0xfff_ffff) as u32;
    b[4] = (tmh >> 8) as u8;
    b[5] = tmh as u8;
    b[6] = ((tmh >> 24) & 0x0f) as u8 | 0x10;
    b[7] = (tmh >> 16) as u8;

    // clock_seq with the RFC variant
    b[8] = (clockseq >> 8) as u8 | 0x80;
    b[9] = clockseq as u8;

    b[10..16].copy_from_slice(&node);
    Ok(b)
}

pub(crate) fn v1_uuid(
    opts: &V1Options,
    now: impl FnOnce() -> u64,
    random: impl FnOnce() -> Result<[u8; 16], Error>,
) -> Result<Uuid, Error> {
    v1_bytes(opts, false, now, random).map(Uuid::from_bytes)
}

pub(crate) fn v6_uuid(
    opts: &V1Options,
    now: impl FnOnce() -> u64,
    random: impl FnOnce() -> Result<[u8; 16], Error>,
) -> Result<Uuid, Error> {
    v1_bytes(opts, true, now, random).map(|b| Uuid::from_bytes(b).to_v6())
}
