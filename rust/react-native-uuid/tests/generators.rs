//! Behaviour of the stateful and random generators.
use std::collections::HashSet;

use react_native_uuid::*;

#[test]
fn v4_is_random_and_valid() {
    let ids: HashSet<Uuid> = (0..1000).map(|_| v4()).collect();
    assert_eq!(ids.len(), 1000);
    assert!(ids.iter().all(|u| u.version() == 4 && u.is_valid()));
}

#[test]
fn v7_is_strictly_increasing() {
    let ids: Vec<Uuid> = (0..10_000).map(|_| v7()).collect();
    assert!(ids.windows(2).all(|w| w[0] < w[1]));
    assert!(ids.iter().all(|u| u.version() == 7 && u.is_valid()));
}

#[test]
fn v7_at_increments_within_a_millisecond_and_on_clock_regression() {
    let random = [0x42; 16];
    let a = v7_at(5_000_000_000_000, &random);
    let b = v7_at(5_000_000_000_000, &random);
    let c = v7_at(4_000_000_000_000, &random); // clock went back
    assert!(a < b && b < c);
}

#[test]
fn v1_and_v6_are_valid() {
    let a = v1().unwrap();
    let b = v1().unwrap();
    assert_eq!(a.version(), 1);
    assert_ne!(a, b);
    // Same node for the whole process
    assert_eq!(a.as_bytes()[10..], b.as_bytes()[10..]);

    let c = v6().unwrap();
    assert_eq!(c.version(), 6);
    assert!(c.is_valid());
}

#[test]
fn v1_rejects_more_than_10k_per_millisecond() {
    let opts = V1Options {
        msecs: Some(1),
        nsecs: Some(10_000),
        ..V1Options::default()
    };
    assert_eq!(v1_with(&opts), Err(Error::TooManyUuids));
}

#[test]
fn v1_with_random_seeds_node() {
    let opts = V1Options {
        node: None,
        clockseq: Some(0),
        msecs: Some(1_645_557_742_000),
        nsecs: Some(0),
        random: Some([0xaa; 16]),
    };
    let id = v6_with(&opts).unwrap();
    // Multicast bit set on the random node
    assert_eq!(&id.as_bytes()[10..], &[0xab, 0xaa, 0xaa, 0xaa, 0xaa, 0xaa]);
}

#[test]
fn threads_get_unique_v7() {
    let handles: Vec<_> = (0..8)
        .map(|_| std::thread::spawn(|| (0..2000).map(|_| v7()).collect::<Vec<_>>()))
        .collect();
    let all: HashSet<Uuid> = handles
        .into_iter()
        .flat_map(|h| h.join().unwrap())
        .collect();
    assert_eq!(all.len(), 16_000);
}
