# @react-native-uuid/rust

Rust backend for [`react-native-uuid`](https://www.npmjs.com/package/react-native-uuid). Same API and the same output, with UUID generation done by the [`react-native-uuid` Rust crate](https://github.com/eugenehp/react-native-uuid/tree/master/rust/react-native-uuid):

| Platform                    | How Rust is called                                                            |
| --------------------------- | ----------------------------------------------------------------------------- |
| React Native (iOS, Android) | JSI host object, synchronous. **New Architecture only** (React Native 0.76+). |
| Browsers and bundlers       | WebAssembly (36 KB), loaded by `await init()`                                 |
| Node.js                     | WebAssembly, loaded synchronously                                             |

Hermes has no WebAssembly support, so React Native always uses the native JSI module.

The main `react-native-uuid` package stays pure JavaScript and dependency-free. Install this package only if you want the Rust backend.

The native code is built without the Rust standard library and adds about 20-35 KB to an app (per Android ABI; about 20 KB on iOS).

## Install

```sh
npm install react-native-uuid @react-native-uuid/rust
cd ios && pod install
```

## Use

```js
import uuid from '@react-native-uuid/rust';

await uuid.init(); // required in browsers; optional on Node.js and React Native

uuid.v4(); // '4f2c...'
uuid.v7(); // time-ordered, strictly increasing
uuid.v5('example.com', uuid.DNS);
uuid.v7Batch(1000); // 1000 v7 UUIDs from one call into Rust
uuid.rustBackend(); // 'wasm' or 'jsi'
```

Every export of `react-native-uuid` is available. Generators called without options (`v1()`, `v4()`, `v6()`, `v7()`) and `v3`/`v5` with a namespace string run in Rust. Calls with options or an output buffer, and helpers such as `parse` and `stringify`, use the JS implementation, so results and errors are the same as with `react-native-uuid`.

Extra exports:

- `v4Batch(count)`, `v7Batch(count)`: many UUIDs per call. Faster than single calls with WebAssembly; on React Native single calls are already faster.
- `init()`: loads the WebAssembly module (browsers), or installs the JSI bindings early (React Native).
- `rustBackend()`: `'wasm'` or `'jsi'`.

## Performance

Measured on an Apple Silicon Mac with operations per second.

On Hermes (the React Native engine, run through JSI on macOS):

|                 | `react-native-uuid` (JS) | `@react-native-uuid/rust` |
| --------------- | -----------------------: | ------------------------: |
| `v4()`          |                     210K |                     11.1M |
| `v7()`          |                     193K |                      8.0M |
| `v6()`          |                     119K |                      6.7M |
| `v5(name, DNS)` |                      16K |                     1.56M |

The JS numbers use `Math.random` (no crypto in that test setup) and source evaluation; apps ship Hermes bytecode, so JS on a device is somewhat faster, but the gap stays large.

On Node.js (V8, WebAssembly):

|                          | `react-native-uuid` (JS) | `@react-native-uuid/rust` |
| ------------------------ | -----------------------: | ------------------------: |
| `v4()`                   |                     3.2M |                      3.2M |
| `v7()`                   |                     2.7M |                      3.2M |
| `v4Batch(100)`, per UUID |                      n/a |                     12.7M |
| `v5(name, DNS)`          |                    0.64M |                     1.07M |

On V8, plain JS is already fast; the Rust backend mostly pays off for `v3`/`v5` and batches.

## Differences from `react-native-uuid`

- `v1()`/`v6()` and `v7()` keep their own state in Rust (node ID, clock sequence, monotonic counter), separate from the JS package's state.
- Random bytes come from the OS (iOS `CCRandomGenerateBytes`, Android the `getrandom` syscall with a `/dev/urandom` fallback) or `crypto.getRandomValues` (WebAssembly), read 4 KB at a time; handed-out bytes are zeroed in the buffer.

## Building from source

The prebuilt libraries are not in git. From `packages/rust`:

```sh
npm run build:wasm     # wasm32-unknown-unknown target, wasm-bindgen CLI 0.2.130, wasm-opt
npm run build:ts
npm run build:ios      # Xcode; Rust targets aarch64-apple-ios, aarch64-apple-ios-sim, x86_64-apple-ios
npm run build:android  # Android NDK (ANDROID_NDK_HOME) and cargo-ndk
npm test
```

## License

MIT
