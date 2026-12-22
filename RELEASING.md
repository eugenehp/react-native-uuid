# Releasing

Three packages are released together, always with the same version:

| Package                          | Registry  | Source                                             |
| -------------------------------- | --------- | -------------------------------------------------- |
| `react-native-uuid`              | npm       | repository root                                    |
| `react-native-uuid` (Rust crate) | crates.io | [`rust/react-native-uuid`](rust/react-native-uuid) |
| `@react-native-uuid/rust`        | npm       | [`packages/rust`](packages/rust)                   |

`node scripts/check-versions.js` fails if the three versions differ; CI runs it on every push.

## Release checklist

1. **Changelog.** Move the notes under `## [Unreleased]` in `CHANGELOG.md` to a new `## [X.Y.Z] - YYYY-MM-DD` section. Its text becomes the GitHub release notes.
2. **Versions.**

   ```bash
   npm version X.Y.Z --no-git-tag-version
   (cd packages/rust && npm version X.Y.Z --no-git-tag-version)
   # edit `version = "X.Y.Z"` under [workspace.package] in rust/Cargo.toml
   node scripts/check-versions.js
   ```

3. **API docs.** Run `npm run docs` and commit the changes in `docs/`.
4. **Native code.** For releases that touch `ios/`, `android/`, `packages/rust` or behavior, test on iOS and Android first (see [Testing native code](CONTRIBUTING.md#testing-native-code)).
5. **Dry run** (optional, needs the toolchains below): `scripts/publish.sh --dry-run` builds and tests everything and runs every publish step in dry-run mode.
6. **Commit, tag, push.** The tag must be `v` + the version:

   ```bash
   git commit -am "X.Y.Z"
   git tag vX.Y.Z
   git push && git push --tags
   ```

## What CI does with the tag

Two workflows publish with [trusted publishing](https://docs.npmjs.com/trusted-publishers) (OIDC, no stored tokens) and npm provenance:

| Workflow                                                 | Publishes                                                                                                                                        |
| -------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------ |
| [`ci.yml`](.github/workflows/ci.yml)                     | `react-native-uuid` to npm, after the full test matrix passes                                                                                    |
| [`release-rust.yml`](.github/workflows/release-rust.yml) | the Rust crate to crates.io, `@react-native-uuid/rust` to npm, then the [GitHub release](https://github.com/eugenehp/react-native-uuid/releases) |

- Versions containing `-` (e.g. `4.1.0-rc.0`) go to the npm `next` dist-tag and are marked as pre-releases on GitHub; `npm install react-native-uuid` keeps installing the latest stable release.
- Versions that are already published are skipped, so a failed run can be re-run: `gh run rerun <run-id> --failed`.
- A re-run uses the workflow file as it was at the tag. After fixing a release workflow, run the fixed version for the existing tag with `gh workflow run release-rust.yml -f tag=vX.Y.Z`.
- Both workflows also publish copies of the npm packages to [GitHub Packages](https://github.com/eugenehp?tab=packages&repo_name=react-native-uuid) (with [`scripts/publish-github-packages.sh`](scripts/publish-github-packages.sh), using the workflow's own token). GitHub's npm registry only accepts names scoped to the repository owner, so they are `@eugenehp/react-native-uuid` and `@eugenehp/react-native-uuid-rust`; only the name differs. The Rust crate isn't there: GitHub Packages has no Cargo registry.
- The GitHub release (made by [`scripts/github-release.sh`](scripts/github-release.sh)) carries the changelog section and these downloads: both npm tarballs, the `.crate`, the C API for iOS (xcframework) and Android (static libraries) with its header, and the WebAssembly builds.

**One-time setup** (already done for this repository): register each workflow as the trusted publisher of its packages, with no environment:

- npmjs.com, `react-native-uuid`: `ci.yml`
- npmjs.com, `@react-native-uuid/rust`: `release-rust.yml`
- crates.io, `react-native-uuid`: `release-rust.yml`

## Publishing from a machine

If CI can't publish, run this on the tagged commit:

```bash
scripts/publish.sh --dry-run   # build, test and check everything; publish nothing
scripts/publish.sh             # publish what isn't published yet, then the GitHub release (asks first)
```

It needs `npm login`, `cargo login` and `gh auth login` (with `gh auth refresh -s write:packages` for GitHub Packages, or `--skip-github-packages`), plus macOS with Xcode, the Android NDK, `cargo-ndk`, the `wasm-bindgen` CLI pinned in `rust/wasm/Cargo.toml`, the Rust `llvm-tools` component and the iOS, Android and wasm32 targets. See `scripts/publish.sh --help`.

## Benchmarks and stored results

The website and `benchmarks/results/` show stored results. Refresh them on an otherwise idle machine:

```bash
npm run build
npm run bench:perf       # Node.js, react-native-uuid vs uuid (best of 40 interleaved runs)
npm run bench:security   # randomness and misuse checks with pass/fail thresholds
npm test -- --runInBand --json --outputFile benchmarks/results/test-results.json
npm run bench:figures    # regenerate figures/*.svg
```

The security benchmark also runs in CI ([`security-benchmark.yml`](.github/workflows/security-benchmark.yml)) and fails if a threshold is exceeded: no v4 collisions or cross-batch overlap, monobit and runs z-scores ≤ 4, RNG chi-square (256 bins) ≤ 420, and no crashes on malformed input.
