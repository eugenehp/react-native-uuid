//! The v1/v6 sequence. One test, so the steps don't race with each other (the
//! sequence is process-wide), in its own binary so no other test touches it.
use std::collections::HashSet;

use react_native_uuid::*;

const T: u64 = 1_700_000_000_000;

fn node(u: &Uuid) -> [u8; 6] {
    u.as_bytes()[10..16].try_into().unwrap()
}

#[test]
fn sequence() {
    let r1 = [0x11; 16];
    let r2 = [0x22; 16];

    // Same millisecond: same node, increasing time, distinct UUIDs
    let a = v1_at(T, &r1);
    let b = v1_at(T, &r2);
    assert_ne!(a, b);
    assert_eq!(node(&a), node(&b));
    assert_eq!(node(&a), [0x11, 0x11, 0x11, 0x11, 0x11, 0x11]);

    // Calls with options don't affect the sequence. They used to reset it, so
    // the next v1() in the same millisecond repeated the previous UUID.
    let past = V1Options {
        msecs: Some(1_645_557_742_000),
        random: Some([0x33; 16]),
        ..V1Options::default()
    };
    v1_with(&past).unwrap();
    v6_with(&past).unwrap();
    let c = v1_at(T, &r1);
    assert!(c != a && c != b);
    assert_eq!(node(&c), node(&a));

    // More than 10,000 in one millisecond: unique, with a new node after 10,000
    let mut ids = HashSet::new();
    let mut nodes = HashSet::new();
    for i in 0..25_000u32 {
        let mut r = [0u8; 16];
        r[10..14].copy_from_slice(&i.to_be_bytes());
        let id = v1_at(T + 1, &r);
        nodes.insert(node(&id));
        assert!(ids.insert(id), "duplicate at {i}");
    }
    assert_eq!(nodes.len(), 3);

    // Clock goes back: new node
    let d = v1_at(T + 10, &r1);
    let e = v1_at(T + 5, &r2);
    assert_ne!(node(&d), node(&e));
    assert_eq!(node(&e), [0x23, 0x22, 0x22, 0x22, 0x22, 0x22]);

    // v6 shares the time sequence but has a random node per UUID, and sorts
    let f = v6_at(T + 20, &r1);
    let g = v6_at(T + 20, &r2);
    assert!(f < g);
    assert_eq!(f.version(), 6);
    assert_ne!(node(&f), node(&g));
}

#[test]
fn options_without_clock_or_random() {
    // msecs is required without the std feature; random without rng
    let no_msecs = V1Options {
        random: Some([0x44; 16]),
        ..V1Options::default()
    };
    if cfg!(feature = "std") {
        assert!(v1_with(&no_msecs).is_ok());
    } else {
        assert_eq!(v1_with(&no_msecs), Err(Error::ClockUnavailable));
    }
    let no_random = V1Options {
        msecs: Some(1),
        ..V1Options::default()
    };
    if cfg!(feature = "rng") {
        assert!(v1_with(&no_random).is_ok());
    } else {
        assert_eq!(v1_with(&no_random), Err(Error::RandomUnavailable));
    }
}
