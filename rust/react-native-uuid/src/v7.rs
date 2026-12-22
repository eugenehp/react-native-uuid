use crate::Uuid;
#[cfg(target_has_atomic = "8")]
use crate::sync::SpinLock;

/// Random 31-bit starting sequence, same as the `uuid` npm package.
const fn sequence(random: &[u8; 16]) -> u32 {
    (((random[6] & 0x7f) as u32) << 24)
        | ((random[7] as u32) << 16)
        | ((random[8] as u32) << 8)
        | random[9] as u32
}

/// Build a v7 UUID from explicit parts, without touching the monotonic state.
/// Same output as `v7({msecs, seq, random})` in the JS package; `seq`
/// defaults to a value derived from `random`.
pub fn v7_with(msecs: u64, seq: Option<u32>, random: &[u8; 16]) -> Uuid {
    let seq = seq.unwrap_or_else(|| sequence(random));
    let mut b = [0u8; 16];
    // 48-bit big-endian millisecond timestamp
    b[0..6].copy_from_slice(&msecs.to_be_bytes()[2..8]);
    // Version 7 + top 4 bits of seq
    b[6] = 0x70 | ((seq >> 28) & 0x0f) as u8;
    b[7] = (seq >> 20) as u8;
    // Variant + next 6 bits of seq
    b[8] = 0x80 | ((seq >> 14) & 0x3f) as u8;
    b[9] = (seq >> 6) as u8;
    // Last 6 bits of seq + 2 random bits
    b[10] = ((seq << 2) as u8) | (random[10] & 0x03);
    b[11..16].copy_from_slice(&random[11..16]);
    Uuid::from_bytes(b)
}

#[cfg(target_has_atomic = "8")]
struct State {
    msecs: Option<u64>,
    seq: u32,
}

#[cfg(target_has_atomic = "8")]
static STATE: SpinLock<State> = SpinLock::new(State {
    msecs: None,
    seq: 0,
});

#[cfg(target_has_atomic = "8")]
/// Generate a v7 UUID for time `now` (Unix milliseconds) using the
/// process-wide monotonic state: UUIDs from successive calls strictly
/// increase, even within one millisecond or if the clock goes back.
pub fn v7_at(now: u64, random: &[u8; 16]) -> Uuid {
    let mut state = STATE.lock();
    match state.msecs {
        Some(last) if now <= last => {
            // Same (or earlier) millisecond: increment, rolling into the timestamp
            state.seq = state.seq.wrapping_add(1);
            if state.seq == 0 {
                state.msecs = Some(last + 1);
            }
        }
        _ => {
            state.seq = sequence(random);
            state.msecs = Some(now);
        }
    }
    let (msecs, seq) = (state.msecs.expect("set above"), state.seq);
    drop(state);
    v7_with(msecs, Some(seq), random)
}
