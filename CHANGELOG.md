# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

### Added

- Releases also publish both npm packages to GitHub Packages, as `@eugenehp/react-native-uuid` and `@eugenehp/react-native-uuid-rust` (GitHub's npm registry requires the owner's scope). `scripts/publish.sh` does the same; skip it with `--skip-github-packages`.

## [4.0.1] - 2026-12-22

All three packages share this version; only `react-native-uuid` (npm) has code changes.

### Performance

- CommonJS build: exports are plain properties instead of getters, so calls like `require('react-native-uuid').v4()` no longer pay for a getter on every access (about 7% for `v4()`, 14% for `validate()`). ES module imports were not affected.

### Changed

- `npm run bench:perf` takes the best of 40 short interleaved runs (alternating which library runs first) instead of 7 long ones, so results no longer swing with load on the machine. Earlier stored results showed `v4()`, `validate()` and `parse()` slightly slower than `uuid` because of this noise; `react-native-uuid` is as fast or faster in every case.

### Documentation

- The README was rewritten: a shorter overview with install, usage, the API, the Rust backend and crate, and links to the [website](https://eugenehp.github.io/react-native-uuid/). Release and benchmark procedures moved to [RELEASING.md](RELEASING.md).

## [4.0.0] - 2026-12-22

All three packages share this version. `react-native-uuid` (npm) has no code changes; the major version is for the Rust crate.

### Breaking (Rust crate)

- The `react-native-uuid` crate is `no_std` by default and never allocates. `v1()`, `v6()` and `v7()`, and `v1_with`/`v6_with` without `msecs`, need the new `std` feature (system clock); without it, `v1_with`/`v6_with` return the new `Error::ClockUnavailable`. Migration: `react-native-uuid = { version = "4", features = ["std"] }`.
- `v1_at`, `v6_at`, `v7_at` and `v1()`/`v6()`/`v7()` need atomic compare-and-swap (all common targets; not e.g. `thumbv6m`). Everything else also builds there.
- `Error` implements `core::error::Error` (instead of `std::error::Error`) and has a new `ClockUnavailable` variant.

### Changed

- `@react-native-uuid/rust`: the native code an app links is about 10x smaller. The C API is built without the Rust standard library (its panic/backtrace printing and formatting made up ~97% of the code), and only what the API uses is pre-linked:
  - Android: ~330 KB → ~20-33 KB per ABI
  - iOS: ~1.2 MB → ~20 KB
  - npm package: 16.5 MB → 1.1 MB (also: LLVM bitcode is removed from the iOS libraries, which some Xcode versions kept)
- The iOS libraries still export only the C API (`rnuuid_*`), so apps can link other Rust static libraries.

### Security

- Dev dependencies: `minimatch` 11.0.21 (GHSA for `minimatch` < 11.0.10) and `semver` 6.3.2. `typedoc` still needs `minimatch` 10, whose affected `escape()` it doesn't use.
- `cargo deny` checks the Rust dependencies (licenses, advisories, sources) in CI, and Dependabot now also watches `packages/rust` and the Rust crates.

## [3.1.2] - 2026-12-22

No code changes from 3.1.1. The `react-native-uuid` Rust crate and `@react-native-uuid/rust` were not published as 3.1.1, so this is their first release with the 3.1.1 `v1()`/`v6()` fix. Version tags now also publish both of them from CI (`.github/workflows/release-rust.yml`).

## [3.1.1] - 2026-12-22

Published to npm as `react-native-uuid@3.1.1` only. The Rust crate and `@react-native-uuid/rust` were not published as 3.1.1; they include this fix from 3.1.2.

### Fixed

- `v1()` could return the same UUID twice: calls with options (for example `v1({msecs})` or `v6({msecs})`) changed the state that `v1()` and `v6()` without options use, so the next call in the same millisecond could repeat the previous UUID. `v1()`/`v6()` now work like `uuid@14`:
  - Calls with options are stateless and don't affect the sequence.
  - Without options, UUIDs never repeat within the process: after 10,000 UUIDs in one millisecond, or when the clock goes back, a new random node ID is picked. `v1()` no longer throws `Can't create more than 10M uuids/sec`.
  - Defaults with options: `nsecs` is 0, and `node` and `clockseq` come from random bytes 10-15 and 8-9 (previously 0-5 and 6-7), so `v1({random, ...})` without `node`/`clockseq` returns different UUIDs than before, matching `uuid@14`.
  - `random` must have at least 16 bytes (`Random bytes length must be >= 16`), as in `uuid@14`.
  - The high timestamp bits are computed exactly instead of in floating point, which changed the result in rare edge cases. Output is identical to `uuid@14` for the same inputs.
- Rust crate: the same fix. `v1_with`/`v6_with` are stateless, `v1()`/`v6()` no longer return `Error::TooManyUuids`, and new `v1_at`/`v6_at` generate from the sequence with your own clock and random bytes.

## [3.1.0] - 2026-12-21

### Added

- Rust crate [`react-native-uuid`](rust/react-native-uuid) on crates.io, with the same output as this package for the same inputs (checked against vectors generated from the JS package).
- Optional npm package [`@react-native-uuid/rust`](packages/rust) with the same API, backed by the Rust crate: a JSI module on React Native (New Architecture) and WebAssembly in browsers and Node.js. `react-native-uuid` itself stays pure JavaScript with no dependencies.

### Fixed

- React Native: the `react-native` export condition now resolves `import` to the ES module build and `require()` to CommonJS, so Metro bundles ES modules while Jest (which uses `require` + `react-native`) keeps loading CommonJS. ([#54](https://github.com/eugenehp/react-native-uuid/issues/54), [#55](https://github.com/eugenehp/react-native-uuid/pull/55))
- The CommonJS build no longer inlines TypeScript interop helpers (`__createBinding`, `__exportStar`, `__importDefault`). ([#54](https://github.com/eugenehp/react-native-uuid/issues/54))
- `v7()` with `random` or `rng` but no `seq` derives the sequence the same way as `uuid@14`, so `v7({msecs, random})` returns the same UUID as the `uuid` package. Output for those calls changes. The default (no options) path now also starts each millisecond from a uniform 31-bit random sequence.

### Performance

- UUID strings are built with a single `String.fromCharCode` call instead of string concatenation. In Node.js this makes `v1()`, `v5()`, `stringify()` and the JS path of `v4()` (used on React Native) about 1.3-1.8x faster, and `v6()`/`v7()` about 1.1x faster.

## [3.0.0] - 2026-11-14

See [Migrating from 2.x](README.md#migrating-from-2x).

### Breaking

- `v3()` and `v5()` now return RFC 9562 compliant UUIDs that match the `uuid` npm package and Python's `uuid` module. Previously the hex text of the hash digest was used as the UUID bytes, so **every v3/v5 value differs from 2.x**. Re-generate any stored v3/v5 UUIDs. ([#52](https://github.com/eugenehp/react-native-uuid/issues/52), [#18](https://github.com/eugenehp/react-native-uuid/issues/18))
- `parse()` throws `TypeError('Invalid UUID')` for invalid input instead of returning zero-filled bytes. `v3()` and `v5()` throw the same error for an invalid namespace string.
- `validate()` and `version()` accept UUID versions 6-8 and the max UUID.
- The package uses an `exports` map. Deep imports such as `react-native-uuid/dist/v4` no longer work; import from `react-native-uuid`. Internal helpers that were only reachable that way (`md5`, `sha1`, `bytesToString`, etc.) were removed or replaced.
- Build output moved to `dist/cjs` (CommonJS) and `dist/esm` (ES modules).
- `v4()` no longer accepts the legacy string `format` argument.
- Minimum Node.js version is now 22 (npm 10). Node.js 18 and 20 are end-of-life; CI tests Node.js 22, 24 and 26 and publishes with 26.
- React Native 0.74 or newer is required (declared as an optional peer dependency). React Native apps need `pod install` and a native rebuild to link the new native random module.

### Added

- `v6()` and `v7()` (RFC 9562), plus `v1ToV6()` and `v6ToV1()`. Output matches the `uuid` package; `v7()` is strictly increasing within a process.
- `MAX` constant, and `v3.DNS` / `v3.URL` / `v5.DNS` / `v5.URL` properties, matching `uuid`.
- `stringify()`, `rng()` and `randomSource()` exported from the package entry point.
- Named exports (`import {v4} from 'react-native-uuid'`) alongside the default `uuid` object, so bundlers can drop unused code.
- ES module build, with type declarations for both CommonJS and ESM consumers.
- Exported types: `V1Options`, `V4Options`, `V6Options`, `V7Options`, `UUIDBuffer`, `GenerateUUID`.
- `v3()` / `v5()` accept a plain number array as the name.
- API docs (`docs/`) regenerated for the public API with descriptions for every function. `npm run docs` works again (config in `typedoc.json`).

### Changed

- Generators return `string` when called without `buf` and the buffer's type when called with one, so `as string` casts are no longer needed.
- `buf` accepts `number[]` or `Uint8Array` for every generator. Writing past the end of a `Uint8Array`, or at a negative offset, throws `RangeError`.
- `v4()` no longer modifies the `options.random` array passed in, and throws if it has fewer than 16 bytes.
- Faster: `v3()`/`v5()` ~3-4x, `parse()` ~3.5x, `v4()` ~1.5x (uses `crypto.randomUUID` when available) compared with 2.x. Random bytes from `crypto.getRandomValues` are fetched in 256-byte batches.
- MD5 and SHA-1 rewritten to operate on bytes (verified against RFC 1321 / FIPS 180 vectors and Node.js `crypto`).

### Security

- `rng()` (used by `v1()`, `v4()`, `v6()` and `v7()`) uses, in order: `crypto.getRandomValues`; a bundled native module on React Native (iOS `SecRandomCopyBytes`, Android `SecureRandom`), so apps are secure **without a polyfill**; `Math.random` only as a last resort.
- npm releases are published from CI with trusted publishing (OIDC) and provenance, without a long-lived npm token.

### Fixed

- `v1()` without options no longer throws "Can't create more than 10M uuids/sec" after ~10,000 calls.
- `v1()` honors `clockseq: 0`, `msecs: 0` and `nsecs: 0` instead of replacing them with defaults.
- `v3()` / `v5()` no longer overflow the stack for names larger than ~100 KB.
- `V1Options` and `V4Options` fields are optional, so partial options type-check.
- `v4()` prefers `options.random` over `options.rng`, matching `uuid`.
- The CI publish job now runs on `v*` tag pushes; previously the workflow never triggered on tags.

### Tooling and maintenance

- ESLint 10 with flat config (`eslint.config.js`) and `typescript-eslint`, replacing the deprecated `@react-native-community/eslint-config`. Scripts are linted too.
- Jest 30, TypeScript 5.9, TypeDoc 0.28, lint-staged 17, Husky 9 hook format.
- Removed unused Babel setup, `metro-react-native-babel-preset` and `react-test-renderer`.
- npm `overrides` for patched `glob` / `minimatch` in dev dependencies.
- Prettier checks all files, including Markdown and YAML.
- `npm run check:package` validates exports and types with `publint` and `arethetypeswrong` (run in CI).
- `npm run size` enforces bundle size limits with `size-limit` (run in CI).
- Jest enforces coverage thresholds (95% statements/lines/functions, 90% branches); CI runs tests with coverage.
- The performance benchmark (`npm run bench:perf`, formerly `bench:rn`) compares against the `uuid` package. The previous version ran the same Node.js code under React Native version labels, which was misleading.
- GitHub Actions updated to `checkout`, `setup-node` and `upload-artifact` v7; removed the deprecated Dependabot `reviewers` option (reviews come from `CODEOWNERS`).
- CI publishes pre-release versions (e.g. `3.1.0-rc.0`) under the `next` dist-tag, and refuses to publish if the tag doesn't match `package.json`.
- Release process documented in `CONTRIBUTING.md`.

#### Added

- Comprehensive test suite with 222 tests covering all UUID functionality
- Jest configuration with ts-jest for TypeScript support
- GitHub Actions CI/CD workflow for automated testing and publishing
- .npmignore file to reduce package size by excluding source, tests, and config files
- .npmrc configuration file
- Pre-commit hooks (Husky) for code quality enforcement
- GitHub issue and pull request templates
- prettier:check script for CI/CD validation
- Enhanced TypeScript compiler options for stricter type checking
- Added `uuid` named export so you can auto-import this library

#### Changed

- Updated Node.js minimum requirement from 10.0.0 to 18.0.0 (LTS)
- Updated npm minimum requirement from 6.0.0 to 9.0.0
- TypeScript target from ES2015 to ES2020
- TypeScript strict mode enforced with explicit compiler options
- Updated all dev dependencies to latest backward-compatible versions:
  - @babel/core: ^7.12.9 → ^7.24.0
  - @babel/runtime: ^7.12.5 → ^7.24.0
  - @react-native-community/eslint-config: ^2.0.0 → ^3.2.0
  - @types/jest: ^26.0.20 → ^29.5.0
  - eslint: ^7.14.0 → ^8.57.0
  - metro-react-native-babel-preset: ^0.64.0 → ^0.77.0
  - react-test-renderer: 17.0.1 → ^17.0.2
  - typedoc: ^0.20.35 → ^0.25.4
  - typescript: ^4.4.0 → ^5.3.0
  - Added prettier: ^3.2.0 as explicit dependency
- Enhanced .gitignore with modern patterns for IDE files, coverage, and build artifacts
- Updated Prettier configuration, removed deprecated jsxBracketSameLine option
- Updated CONTRIBUTING.md with modern development process
- Updated README.md with Node 18+ requirement and new npm scripts

#### Fixed

- Fixed TypeScript 5.3 type compatibility issues with ArrayBufferLike
- Updated bytesToString() to accept ArrayBufferLike for SharedArrayBuffer support
- Improved type inference in stringToBytes() with explicit return type

#### Removed

- Removed deprecated tslint dependency (ESLint is the standard)
- Removed npx calls from prettier scripts in package.json

#### Security

- No vulnerabilities found in dependencies
- All tests passing with strict type checking enabled

## [2.0.4] - Previous Release

See git history for changes prior to this version.
