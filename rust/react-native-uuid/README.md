# react-native-uuid (Rust)

RFC 9562 UUIDs for Rust: versions 1, 3, 4, 5, 6 and 7, plus nil and max.

The output is identical to the [`react-native-uuid`](https://www.npmjs.com/package/react-native-uuid) and [`uuid`](https://www.npmjs.com/package/uuid) npm packages for the same inputs, so a backend in Rust and an app in JavaScript or React Native produce and accept the same IDs. The test suite checks this against vectors generated from the JS package.

The crate is `no_std` and never allocates. Enable the `std` feature for the system clock (`v1()`, `v6()`, `v7()`):

```toml
[dependencies]
react-native-uuid = { version = "4", features = ["std"] }
```

```rust
use react_native_uuid::{Uuid, v4, v5, v7, validate, version};

let id = v4();                                   // random
let named = v5(&Uuid::NAMESPACE_DNS, "example.com"); // deterministic
let sortable = v7();                             // time-ordered, monotonic

assert_eq!(named.to_string(), "cfbff0d1-9375-5685-968c-48ce8b15ae17");
assert!(validate(&id.to_string()));
assert_eq!(version(&sortable.to_string()), Ok(7));

let parsed: Uuid = "cfbff0d1-9375-5685-968c-48ce8b15ae17".parse().unwrap();
assert_eq!(parsed, named);
```

## API

| Function                                                        | Description                                                                                                                             |
| --------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------- |
| `v1()`, `v1_at(msecs, &random)`, `v1_with(&V1Options)`          | Time-based. Random node and clock sequence per process.                                                                                 |
| `v3(&ns, name)`, `v5(&ns, name)`                                | Name-based (MD5 / SHA-1).                                                                                                               |
| `v4()`, `v4_from_random(bytes)`                                 | Random.                                                                                                                                 |
| `v6()`, `v6_at(msecs, &random)`, `v6_with(&V1Options)`          | Time-based, sortable. Random node per UUID.                                                                                             |
| `v7()`, `v7_at(msecs, &random)`, `v7_with(msecs, seq, &random)` | Unix-time-based, sortable. `v7()` and `v7_at` are strictly increasing within the process.                                               |
| `validate(&str)`, `version(&str)`                               | Check a UUID string. Accepts versions 1-8, nil and max, any case.                                                                       |
| `v1_to_v6`, `v6_to_v1`                                          | Convert between v1 and v6 layouts.                                                                                                      |
| `Uuid`                                                          | `parse_str`, `FromStr`, `Display` (lowercase hyphenated), `from_bytes`, `as_bytes`, `version`, `is_valid`, `NIL`, `MAX`, `NAMESPACE_*`. |

`v1()`, `v6()`, `v1_at` and `v6_at` share one process-wide sequence that never repeats: after 10,000 UUIDs in a millisecond, or if the clock goes back, a new random node ID is picked. Calls with options (`v1_with`, `v6_with`) are stateless and don't affect it. This matches the `uuid` npm package.

## Features

| Feature         | Gives                                                                                                                                                            |
| --------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `rng` (default) | OS randomness via [`getrandom`](https://crates.io/crates/getrandom) (no `std` needed): `v4()`, `random_bytes()`, and the random defaults of `v1_with`/`v6_with`. |
| `std`           | The system clock: `v1()`, `v6()`, `v7()`, and `v1_with`/`v6_with` without `msecs` (otherwise they return `Error::ClockUnavailable`).                             |

Everything else works in `no_std` with neither feature: parsing, formatting, `validate`/`version`, `v3`/`v5`, `v4_from_random`, `v7_with`, and `v1_at`/`v6_at`/`v7_at` with your own clock and random bytes (`default-features = false`, for example on `wasm32-unknown-unknown` or bare metal). The `*_at` functions and `v1()`/`v6()`/`v7()` keep a process-wide sequence and need atomic compare-and-swap, which every common target has (not e.g. `thumbv6m`).

### `no_std` without `std`

```rust
use react_native_uuid::{v4_from_random, v7_at};

let random = [0x5a; 16]; // from your RNG
let now_ms = 1_700_000_000_000; // from your clock
let id = v7_at(now_ms, &random);
assert_eq!(id.version(), 7);
assert_eq!(v4_from_random(random).version(), 4);
```

## Migrating from 3.x

4.0 is `no_std` by default. If you call `v1()`, `v6()` or `v7()`, or `v1_with`/`v6_with` without `msecs`, enable the `std` feature:

```toml
react-native-uuid = { version = "4", features = ["std"] }
```

Everything else is unchanged. `Error` has a new `ClockUnavailable` variant (the enum was already `#[non_exhaustive]`) and implements `core::error::Error`.

## License

MIT
