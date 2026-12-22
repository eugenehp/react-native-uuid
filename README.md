# react-native-uuid

<p align="center">
  <img src="./.github/social-preview.png" alt="react-native-uuid: RFC 9562 UUIDs with one output across JavaScript and Rust, for React Native, Web, Node.js and Rust" width="100%">
</p>

[![npm version](https://img.shields.io/npm/v/react-native-uuid.svg)](https://www.npmjs.com/package/react-native-uuid)
[![npm downloads](https://img.shields.io/npm/dm/react-native-uuid.svg)](https://www.npmjs.com/package/react-native-uuid)
[![crates.io](https://img.shields.io/crates/v/react-native-uuid.svg)](https://crates.io/crates/react-native-uuid)
[![docs.rs](https://img.shields.io/docsrs/react-native-uuid)](https://docs.rs/react-native-uuid)
[![CI](https://github.com/eugenehp/react-native-uuid/actions/workflows/ci.yml/badge.svg)](https://github.com/eugenehp/react-native-uuid/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](./LICENSE)

Fast, dependency-free [RFC 9562](https://www.rfc-editor.org/rfc/rfc9562) UUIDs for React Native, browsers and Node.js, with an API compatible with the [`uuid`](https://github.com/uuidjs/uuid) package. An optional Rust backend makes generation 15–45× faster on React Native, and the same implementation is available as a Rust crate.

**[Website](https://eugenehp.github.io/react-native-uuid/)** · **[Playground](https://eugenehp.github.io/react-native-uuid/playground/)** · **[API reference](https://eugenehp.github.io/react-native-uuid/api/js/)** · **[Benchmarks](https://eugenehp.github.io/react-native-uuid/benchmarks/)** · **[Changelog](./CHANGELOG.md)**

## Features

- **Every UUID version in RFC 9562**: v1, v3, v4, v5, v6 and v7, plus the nil and max UUIDs.
- **Drop-in for `uuid`**: same functions, options and output for the same inputs.
- **Zero dependencies**, written in TypeScript, with ES module and CommonJS builds.
- **Secure randomness everywhere**, including React Native without polyfills, through a small bundled native module.
- **Fast**: as fast as or faster than `uuid` in every benchmark.
- **One output across languages**: the JavaScript package, the Rust backend and the Rust crate produce identical UUIDs, checked in CI against shared test vectors.

## Packages

| Package                                                                            | Use it for                                                                                                                           |
| ---------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------ |
| [`react-native-uuid`](https://www.npmjs.com/package/react-native-uuid)             | UUIDs in React Native, browsers and Node.js. Pure JavaScript, no dependencies. **Start here.**                                       |
| [`@react-native-uuid/rust`](https://www.npmjs.com/package/@react-native-uuid/rust) | The same API backed by Rust: JSI on React Native (New Architecture), WebAssembly in browsers and Node.js. [Details](./packages/rust) |
| [`react-native-uuid`](https://crates.io/crates/react-native-uuid) (crate)          | UUIDs in Rust with the same output. `no_std`, no allocation. [Details](./rust/react-native-uuid)                                     |

All three are released together with the same version. The npm packages are also on [GitHub Packages](https://github.com/eugenehp?tab=packages&repo_name=react-native-uuid) as `@eugenehp/react-native-uuid` and `@eugenehp/react-native-uuid-rust`; installing from there needs a [GitHub token](https://docs.github.com/en/packages/working-with-a-github-packages-registry/working-with-the-npm-registry#installing-a-package), so npmjs.com is the simpler choice.

## Installation

```sh
npm install react-native-uuid
```

On React Native, install the iOS pods and rebuild the app so the bundled native module is linked:

```sh
cd ios && pod install
```

| Requirement  | Version                                                                       |
| ------------ | ----------------------------------------------------------------------------- |
| Node.js      | 22 or later                                                                   |
| React Native | 0.74 or later (0.76+ with the New Architecture for `@react-native-uuid/rust`) |
| TypeScript   | 5.0 or later (types are included)                                             |

## Usage

```js
import uuid from 'react-native-uuid';
// or import only what you need:
import {v4, v7, validate} from 'react-native-uuid';

uuid.v4(); // ⇨ '11edc52b-2918-4d71-9058-f7285e29d894' (random)
uuid.v7(); // ⇨ '01a1dcb5-96f0-76d7-b0f0-515332ecb719' (time-ordered, ideal for database keys)
uuid.v5('www.example.com', uuid.DNS); // ⇨ '2ed6657d-e927-568b-95e1-2665a8aea6a2' (deterministic)

uuid.validate('2ed6657d-e927-568b-95e1-2665a8aea6a2'); // ⇨ true
uuid.version('2ed6657d-e927-568b-95e1-2665a8aea6a2'); // ⇨ 5
```

### API

| Function                                  | Returns                                                               |
| ----------------------------------------- | --------------------------------------------------------------------- |
| `v1()`                                    | Time-based UUID                                                       |
| `v3(name, namespace)`                     | Name-based UUID (MD5)                                                 |
| `v4()`                                    | Random UUID                                                           |
| `v5(name, namespace)`                     | Name-based UUID (SHA-1)                                               |
| `v6()`                                    | Time-based UUID, reordered so it sorts by creation time               |
| `v7()`                                    | Unix-time-based UUID that sorts by creation time; strictly increasing |
| `v1ToV6(uuid)`, `v6ToV1(uuid)`            | The same UUID converted between v1 and v6                             |
| `parse(uuid)`, `stringify(bytes)`         | Bytes from a string and back, validating                              |
| `unparse(bytes)`                          | A string from bytes, without validating                               |
| `validate(uuid)`, `version(uuid)`         | Whether a string is a valid UUID, and its version                     |
| `NIL`, `MAX`, `DNS`, `URL`, `OID`, `X500` | The nil and max UUIDs and the standard namespaces                     |
| `randomSource()`                          | The random source in use: `'crypto'`, `'native'` or `'Math.random'`   |

Generators take the same options as `uuid` (for example `msecs`, `random` or `node`) and an optional `buf` and `offset` to write the 16 bytes into an array instead of returning a string. See the [API reference](https://eugenehp.github.io/react-native-uuid/api/js/) for every option.

### Random values

`v1`, `v4`, `v6` and `v7` need random bytes. The first available source is used:

1. **`crypto.getRandomValues`**: browsers, Node.js, and React Native with a polyfill such as [`react-native-get-random-values`](https://github.com/LinusU/react-native-get-random-values).
2. **The bundled native module** on React Native: `SecRandomCopyBytes` on iOS, `SecureRandom` on Android.
3. **`Math.random`**, which is **not** cryptographically secure. This only happens when neither of the above is available, for example in Expo Go without a polyfill.

Call `uuid.randomSource()` to see which one your app uses.

## Rust backend

[`@react-native-uuid/rust`](./packages/rust) has the same API, with generation done in Rust. On React Native it runs native code through JSI, which is 15–45× faster than JavaScript on Hermes; in browsers and Node.js it uses a 16 KB (gzipped) WebAssembly module.

```sh
npm install react-native-uuid @react-native-uuid/rust
```

```js
import uuid from '@react-native-uuid/rust';

uuid.v7();
uuid.v7Batch(1000); // many UUIDs in one call
```

It needs React Native 0.76 or later with the New Architecture, and adds about 20–35 KB of native code to an app. `react-native-uuid` itself does not depend on it. See the [package README](./packages/rust) for details.

## Rust crate

The [`react-native-uuid` crate](./rust/react-native-uuid) brings the same implementation to Rust. It is `no_std` and never allocates; enable the `std` feature for the system clock.

```sh
cargo add react-native-uuid --features std
```

```rust
use react_native_uuid::{v4, v5, v7, Uuid};

let id = v4();
let sortable = v7();
let named = v5(&Uuid::NAMESPACE_DNS, "example.com");
```

See [docs.rs](https://docs.rs/react-native-uuid) for the API.

## Performance

`react-native-uuid` is as fast as or faster than `uuid` for every operation in Node.js, and several times faster for time-based and option-based generation. The Rust backend is another 15–45× faster on React Native. Charts and full numbers are on the [benchmarks page](https://eugenehp.github.io/react-native-uuid/benchmarks/); a randomness and misuse test suite runs in CI.

## Migrating from 2.x

- **`v3()` and `v5()` return different values.** 2.x produced non-standard UUIDs ([#52](https://github.com/eugenehp/react-native-uuid/issues/52)); 3.x and later match RFC 9562, the `uuid` package and Python. Re-generate stored v3/v5 UUIDs, or keep 2.x for reading old ones.
- **`parse()` throws `TypeError('Invalid UUID')`** for invalid input instead of returning zero-filled bytes. Call `validate()` first if input may be invalid. `v3()` and `v5()` also throw for an invalid namespace string.
- **Deep imports are not supported** (for example `react-native-uuid/dist/v4`). Import from `react-native-uuid`.
- **`validate()` accepts versions 6–8 and the max UUID** (`ffffffff-ffff-ffff-ffff-ffffffffffff`).
- **Node.js 22 or later** is required.
- **React Native:** run `pod install` and rebuild the app to link the native random module.

Version 4.0 has no breaking changes for the JavaScript package; it is a major version for the Rust crate ([changelog](./CHANGELOG.md)).

## Troubleshooting

- **`uuid.randomSource()` returns `'Math.random'` on React Native.** Rebuild the app after installing (`cd ios && pod install`) so the native module is linked. Expo Go can't load custom native modules; use a [development build](https://docs.expo.dev/develop/development-builds/introduction/) or install `react-native-get-random-values`.
- **Something else?** [Open an issue](https://github.com/eugenehp/react-native-uuid/issues).

## Contributing

Contributions are welcome. See [CONTRIBUTING.md](./CONTRIBUTING.md) for the development setup and pull request process, and [RELEASING.md](./RELEASING.md) for how releases are published.

```sh
npm install
npm test        # unit tests
npm run lint    # type-check and lint
npm run build   # CommonJS (dist/cjs) and ES modules (dist/esm)
```

## Acknowledgements

Inspired by [uuid](https://github.com/uuidjs/uuid), [pure-uuid](https://github.com/rse/pure-uuid) and [nanoid](https://github.com/ai/nanoid). Thanks to [Randy Coulman](https://github.com/randycoulman) for an early version of the code, and to [everyone who has contributed](https://eugenehp.github.io/react-native-uuid/contributors/).

## Sponsors

[<img width="300" src="https://user-images.githubusercontent.com/1857263/114124204-c4e1eb80-98a8-11eb-80ab-64683c24bbc5.png" alt="Reactive Lions™">](https://www.reactivelions.com)

## License

[MIT](./LICENSE) © 2016–2026 Eugene Hauptmann
