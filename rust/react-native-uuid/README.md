# react-native-uuid (Rust)

RFC 9562 UUIDs for Rust: versions 1, 3, 4, 5, 6 and 7, plus nil and max.

The output is identical to the [`react-native-uuid`](https://www.npmjs.com/package/react-native-uuid) and [`uuid`](https://www.npmjs.com/package/uuid) npm packages for the same inputs, so a backend in Rust and an app in JavaScript or React Native produce and accept the same IDs. The test suite checks this against vectors generated from the JS package.

```toml
[dependencies]
react-native-uuid = "3"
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

- `rng` (default): OS randomness via [`getrandom`](https://crates.io/crates/getrandom) for `v1()`, `v4()`, `v6()` and `v7()`. Disable it (`default-features = false`) to supply your own bytes through `v4_from_random`, `v7_at` and `V1Options::random`, for example on `wasm32-unknown-unknown`.

## License

MIT
