#!/usr/bin/env bash
# Build, test and publish the Rust parts of a release:
#   1. the `react-native-uuid` crate (rust/react-native-uuid) to crates.io
#   2. `@react-native-uuid/rust` (packages/rust) to npm, with its WebAssembly,
#      iOS and Android binaries built from this checkout
#
# Usage: scripts/publish-rust.sh [--dry-run] [--yes] [--skip-crate] [--skip-npm]
#
#   --dry-run     build and test everything, then run the publish commands in
#                 dry-run mode. Allowed with uncommitted changes.
#   --yes         don't ask for confirmation before publishing
#   --skip-crate  don't publish the crate (e.g. it's already out and the npm
#                 publish failed)
#   --skip-npm    don't publish the npm package
#
# Needs macOS (Xcode for iOS), Rust with the iOS, Android and wasm32 targets,
# cargo-ndk, the Android NDK, wasm-bindgen CLI (version pinned in
# rust/wasm/Cargo.toml), and optionally wasm-opt. Log in first with
# `npm login` and `cargo login`.
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
PKG="$ROOT/packages/rust"
RUST="$ROOT/rust"

DRY_RUN=0
YES=0
SKIP_CRATE=0
SKIP_NPM=0
for arg in "$@"; do
  case "$arg" in
    --dry-run) DRY_RUN=1 ;;
    --yes) YES=1 ;;
    --skip-crate) SKIP_CRATE=1 ;;
    --skip-npm) SKIP_NPM=1 ;;
    -h | --help)
      sed -n '2,20p' "$0" | sed 's/^# \{0,1\}//'
      exit 0
      ;;
    *)
      echo "Unknown option: $arg (see --help)" >&2
      exit 2
      ;;
  esac
done

step() { printf '\n\033[1m==> %s\033[0m\n' "$*"; }
fail() {
  printf '\033[31mError: %s\033[0m\n' "$*" >&2
  exit 1
}
warn() { printf '\033[33mWarning: %s\033[0m\n' "$*" >&2; }

cd "$ROOT"

# ---- Checks ----------------------------------------------------------------

step "Checking versions and git state"
node scripts/check-versions.js
VERSION="$(node -p 'require("./package.json").version')"
TAG="v$VERSION"

if [ -n "$(git status --porcelain)" ]; then
  if [ "$DRY_RUN" = 1 ]; then
    warn "uncommitted changes (allowed for --dry-run)"
  else
    fail "uncommitted changes. Commit, tag $TAG, and run again."
  fi
fi
if [ "$(git rev-parse HEAD)" != "$(git rev-parse -q --verify "refs/tags/$TAG^{commit}" || true)" ]; then
  if [ "$DRY_RUN" = 1 ]; then
    warn "HEAD is not tagged $TAG (allowed for --dry-run)"
  else
    fail "HEAD is not tagged $TAG. The podspec downloads source from that tag."
  fi
fi

step "Checking tools"
[ "$(uname)" = Darwin ] || fail "iOS libraries need macOS and Xcode"
for tool in cargo rustup node npm xcodebuild cargo-ndk wasm-bindgen; do
  command -v "$tool" >/dev/null || fail "$tool not found"
done
installed_targets="$(rustup target list --installed)"
for target in wasm32-unknown-unknown aarch64-apple-ios aarch64-apple-ios-sim \
  x86_64-apple-ios aarch64-linux-android armv7-linux-androideabi \
  x86_64-linux-android i686-linux-android; do
  grep -qx "$target" <<<"$installed_targets" ||
    fail "Rust target $target missing: rustup target add $target"
done
wanted_bindgen="$(sed -n 's/^wasm-bindgen = "=\(.*\)"/\1/p' "$RUST/wasm/Cargo.toml")"
have_bindgen="$(wasm-bindgen --version | awk '{print $2}')"
[ "$wanted_bindgen" = "$have_bindgen" ] ||
  fail "wasm-bindgen CLI is $have_bindgen, need $wanted_bindgen: cargo install wasm-bindgen-cli --version $wanted_bindgen"
command -v wasm-opt >/dev/null || warn "wasm-opt not found; WebAssembly won't be size-optimized"

if [ -z "${ANDROID_NDK_HOME:-}" ]; then
  sdk="${ANDROID_HOME:-$HOME/Library/Android/sdk}"
  ANDROID_NDK_HOME="$(ls -d "$sdk"/ndk/* 2>/dev/null | sort -V | tail -1 || true)"
fi
[ -d "${ANDROID_NDK_HOME:-}" ] || fail "Android NDK not found; set ANDROID_NDK_HOME"
export ANDROID_NDK_HOME
echo "Android NDK: $ANDROID_NDK_HOME"

step "Checking registries for $VERSION"
if [ "$SKIP_NPM" = 0 ]; then
  npm whoami >/dev/null 2>&1 || fail "not logged in to npm: npm login"
  if npm view "@react-native-uuid/rust@$VERSION" version >/dev/null 2>&1; then
    fail "@react-native-uuid/rust@$VERSION is already on npm (use --skip-npm)"
  fi
  npm view "react-native-uuid@$VERSION" version >/dev/null 2>&1 ||
    warn "react-native-uuid@$VERSION is not on npm yet; publish it first (peer dependency)"
fi
if [ "$SKIP_CRATE" = 0 ]; then
  status="$(curl -s -o /dev/null -w '%{http_code}' -A 'react-native-uuid publish script' \
    "https://crates.io/api/v1/crates/react-native-uuid/$VERSION")"
  [ "$status" != 200 ] || fail "crate react-native-uuid $VERSION is already on crates.io (use --skip-crate)"
fi

# ---- Build and test ----------------------------------------------------------

step "Building react-native-uuid (peer dependency of the npm package)"
npm ci
npm run build

step "Testing the Rust crates"
cargo fmt --manifest-path "$RUST/Cargo.toml" --all --check
cargo clippy --manifest-path "$RUST/Cargo.toml" --workspace --all-targets -- -D warnings
cargo test --manifest-path "$RUST/Cargo.toml" --workspace

step "Checking the Rust crate matches the JS package"
node rust/scripts/gen-js-vectors.js
git diff --exit-code rust/react-native-uuid/tests/js_vectors.rs ||
  fail "test vectors are out of date; commit the regenerated rust/react-native-uuid/tests/js_vectors.rs"

step "Building @react-native-uuid/rust"
cd "$PKG"
npm ci
npm run build:wasm
npm run build:ts
npm run build:ios
npm run build:android
npm test

step "Checking build outputs"
for f in wasm/web/rnuuid_bg.wasm wasm/node/rnuuid_bg.wasm lib/native.js lib/web.js lib/node.js \
  ios/ReactNativeUuidFFI.xcframework/Info.plist \
  android/libs/arm64-v8a/libreact_native_uuid_ffi.a \
  android/libs/armeabi-v7a/libreact_native_uuid_ffi.a \
  android/libs/x86_64/libreact_native_uuid_ffi.a \
  android/libs/x86/libreact_native_uuid_ffi.a; do
  [ -s "$f" ] || fail "missing $f"
done
npm publish --dry-run >/dev/null

# ---- Publish -----------------------------------------------------------------

if [ "$DRY_RUN" = 1 ]; then
  step "Dry run: publish commands"
  cd "$RUST"
  [ "$SKIP_CRATE" = 1 ] || cargo publish -p react-native-uuid --dry-run --allow-dirty
  cd "$PKG"
  [ "$SKIP_NPM" = 1 ] || npm publish --dry-run
  step "Dry run finished. Nothing was published."
  exit 0
fi

if [ "$YES" = 0 ]; then
  echo
  [ "$SKIP_CRATE" = 1 ] || echo "  crates.io: react-native-uuid $VERSION"
  [ "$SKIP_NPM" = 1 ] || echo "  npm:       @react-native-uuid/rust@$VERSION (public)"
  read -r -p "Publish these? Published versions can't be replaced. [y/N] " answer
  [ "$answer" = y ] || [ "$answer" = Y ] || fail "cancelled"
fi

# The crate first: it has no dependency on the npm package
if [ "$SKIP_CRATE" = 0 ]; then
  step "Publishing react-native-uuid $VERSION to crates.io"
  cd "$RUST"
  cargo publish -p react-native-uuid
fi

if [ "$SKIP_NPM" = 0 ]; then
  step "Publishing @react-native-uuid/rust@$VERSION to npm"
  cd "$PKG"
  # Pass NPM_OTP=123456 if your account needs a 2FA code
  npm publish ${NPM_OTP:+--otp="$NPM_OTP"}
fi

step "Published $VERSION"
