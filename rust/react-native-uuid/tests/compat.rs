//! Output must match the JS package for the same inputs.
mod js_vectors;

use js_vectors::*;
use react_native_uuid::*;

#[test]
fn v4_matches_js() {
    for (random, expected) in V4 {
        assert_eq!(v4_from_random(*random).to_string(), *expected);
    }
}

#[test]
fn v3_v5_match_js() {
    for (ns, name, v3_expected, v5_expected) in V35 {
        let ns = Uuid::parse_str(ns).unwrap();
        assert_eq!(v3(&ns, name).to_string(), *v3_expected, "v3 {name:?}");
        assert_eq!(v5(&ns, name).to_string(), *v5_expected, "v5 {name:?}");
    }
}

#[test]
fn v7_matches_js() {
    for (msecs, seq, random, expected) in V7 {
        assert_eq!(v7_with(*msecs, *seq, random).to_string(), *expected);
    }
}

#[test]
fn v1_v6_match_js() {
    for (node, clockseq, msecs, nsecs, v1_expected, v6_expected) in V1_V6 {
        let opts = V1Options {
            node: Some(*node),
            clockseq: Some(*clockseq),
            msecs: Some(*msecs),
            nsecs: Some(*nsecs),
            random: None,
        };
        let a = v1_with(&opts).unwrap();
        assert_eq!(a.to_string(), *v1_expected, "v1 msecs={msecs}");
        assert_eq!(v6_with(&opts).unwrap().to_string(), *v6_expected);
        assert_eq!(v1_to_v6(&a).to_string(), *v6_expected);
        assert_eq!(v6_to_v1(&v1_to_v6(&a)), a);
    }
}

#[test]
fn v1_v6_partial_options_match_js() {
    for (random, msecs, nsecs, clockseq, v1_expected, v6_expected) in V1_V6_RANDOM {
        let opts = V1Options {
            node: None,
            clockseq: *clockseq,
            msecs: Some(*msecs),
            nsecs: *nsecs,
            random: Some(*random),
        };
        assert_eq!(v1_with(&opts).unwrap().to_string(), *v1_expected);
        assert_eq!(v6_with(&opts).unwrap().to_string(), *v6_expected);
    }
}

#[test]
fn validate_and_version_match_js() {
    for (s, expected) in VALIDATE {
        assert_eq!(validate(s), expected.is_some(), "{s:?}");
        assert_eq!(version(s).ok(), *expected, "{s:?}");
    }
}

#[test]
fn parse_round_trips() {
    for (_, expected) in V4 {
        let uuid: Uuid = expected.parse().unwrap();
        assert_eq!(uuid.to_string(), *expected);
        assert_eq!(Uuid::from_bytes(uuid.into_bytes()), uuid);
    }
    let upper = "6BA7B810-9DAD-11D1-80B4-00C04FD430C8";
    assert_eq!(Uuid::parse_str(upper).unwrap(), Uuid::NAMESPACE_DNS);
    assert_eq!(Uuid::parse_str("nope"), Err(Error::InvalidUuid));
}

#[test]
fn constants() {
    assert_eq!(
        Uuid::NIL.to_string(),
        "00000000-0000-0000-0000-000000000000"
    );
    assert_eq!(
        Uuid::MAX.to_string(),
        "ffffffff-ffff-ffff-ffff-ffffffffffff"
    );
    assert_eq!(
        Uuid::NAMESPACE_URL.to_string(),
        "6ba7b811-9dad-11d1-80b4-00c04fd430c8"
    );
    assert_eq!(
        Uuid::NAMESPACE_OID.to_string(),
        "6ba7b812-9dad-11d1-80b4-00c04fd430c8"
    );
    assert_eq!(
        Uuid::NAMESPACE_X500.to_string(),
        "6ba7b814-9dad-11d1-80b4-00c04fd430c8"
    );
    assert_eq!(Uuid::NIL.version(), 0);
    assert_eq!(Uuid::MAX.version(), 15);
}
