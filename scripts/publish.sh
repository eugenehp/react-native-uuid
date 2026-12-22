#!/usr/bin/env bash
# Publish a release of everything in this repo, at the version in package.json:
#   1. npm       react-native-uuid          (repo root)
#   2. crates.io react-native-uuid          (rust/react-native-uuid)
#   3. npm       @react-native-uuid/rust    (packages/rust, with WebAssembly,
#                                            iOS and Android binaries)
#   4. GitHub Packages: copies of both npm packages as
#      @eugenehp/react-native-uuid and @eugenehp/react-native-uuid-rust
#   5. the GitHub release
#
# Pushing a vX.Y.Z tag does the same in CI: ci.yml publishes react-native-uuid
# and .github/workflows/release-rust.yml the other two. Use this script when
# CI can't, or to finish a release by hand.
#
# All three share one version (scripts/check-versions.js). Anything already
# published at that version is skipped, so the script can be re-run to finish
# a partly published release.
#
# Usage: scripts/publish.sh [options]
#
#   --dry-run          build and test everything, run the publish commands in
#                      dry-run mode. Allowed with uncommitted changes/no tag.
#   --yes              don't ask for confirmation before publishing
#   --skip-npm-main    don't publish react-native-uuid to npm
#   --skip-crate       don't publish the Rust crate
#   --skip-npm-rust    don't publish @react-native-uuid/rust
#   --skip-github-packages don't publish the copies to GitHub Packages
#   --skip-github-release  don't create/update the GitHub release
#
# Release steps: bump the version in package.json, packages/rust/package.json
# and rust/Cargo.toml, update CHANGELOG.md, commit, tag vX.Y.Z, push, then run
# this script on that commit.
#
# Needs: `npm login` and `cargo login`. For @react-native-uuid/rust also macOS
# with Xcode, Rust targets for iOS, Android and wasm32, cargo-ndk, the Android
# NDK (ANDROID_NDK_HOME, or found under ~/Library/Android/sdk/ndk), the
# wasm-bindgen CLI pinned in rust/wasm/Cargo.toml, and optionally wasm-opt.
#
# npm 2FA: npm asks for a code when needed (or set NPM_OTP=123456). If npm
# stages a publish (npm 12 staged publishing), the script approves it with
# `npm stage approve`, which asks for your 2FA code.
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
PKG="$ROOT/packages/rust"
RUST="$ROOT/rust"

DRY_RUN=0
YES=0
DO_NPM_MAIN=1
DO_CRATE=1
DO_NPM_RUST=1
DO_GH_PACKAGES=1
DO_GH_RELEASE=1
for arg in "$@"; do
  case "$arg" in
    --dry-run) DRY_RUN=1 ;;
    --yes) YES=1 ;;
    --skip-npm-main) DO_NPM_MAIN=0 ;;
    --skip-crate) DO_CRATE=0 ;;
    --skip-npm-rust) DO_NPM_RUST=0 ;;
    --skip-github-packages) DO_GH_PACKAGES=0 ;;
    --skip-github-release) DO_GH_RELEASE=0 ;;
    -h | --help)
      awk 'NR > 1 && !/^#/ { exit } NR > 1 { sub(/^# ?/, ""); print }' "$0"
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

npm_has() { [ "$(npm view "$1@$2" version 2>/dev/null)" = "$2" ]; }
crate_has() {
  [ "$(curl -s -o /dev/null -w '%{http_code}' -A 'react-native-uuid publish script' \
    "https://crates.io/api/v1/crates/$1/$2")" = 200 ]
}

# Publish the npm package in the current directory and make sure the version
# ends up live. npm 12 may stage the publish instead; approve it then.
npm_publish() { # <name> <version>
  local name="$1" version="$2" logs status
  # Run on the terminal (not captured): npm only offers its interactive 2FA
  # flow (browser link or code prompt) when attached to one. Errors are read
  # from npm's debug log instead.
  logs="$(mktemp -d)"
  set +e
  npm publish --logs-dir "$logs" ${NPM_OTP:+--otp="$NPM_OTP"}
  status=$?
  set -e
  if [ $status -ne 0 ]; then
    if cat "$logs"/*.log 2>/dev/null | grep -q "previously staged version"; then
      fail "npm won't accept $name@$version: that version was staged before and can't be reused.
       Approve it on npmjs.com if it's still pending, or release the next patch version."
    fi
    fail "npm publish of $name@$version failed"
  fi

  # npm can take a few minutes to make a new version visible ("Your package is
  # being processed"). Poll for up to 5 minutes; if npm staged the publish
  # instead (npm 12 staged publishing), approve it.
  local i stage_id
  for i in $(seq 1 30); do
    if npm_has "$name" "$version"; then
      echo "$name@$version is live"
      return
    fi
    if [ $((i % 6)) = 3 ]; then
      stage_id="$(npm stage list "$name" --json 2>/dev/null | node -e '
        const [name, version] = process.argv.slice(1);
        let list = [];
        try { list = JSON.parse(require("fs").readFileSync(0, "utf8")); } catch {}
        if (!Array.isArray(list)) list = list.objects || list.stages || [];
        const s = list.find(s => (s.name || s.package || s.packageName) === name && s.version === version);
        if (s) console.log(s.id || s.stageId || s.stage_id || "");
      ' "$name" "$version")"
      if [ -n "$stage_id" ]; then
        echo "$name@$version was staged ($stage_id); approving (npm will ask for 2FA)"
        npm stage approve "$stage_id"
      fi
    fi
    echo "Waiting for $name@$version to become available..."
    sleep 10
  done
  fail "$name@$version is not visible after 5 minutes. npm may still be processing it:
       check npm view $name versions, then re-run this script (it skips what's published)."
}

cd "$ROOT"

# ---- What to publish -----------------------------------------------------------

step "Checking versions"
node scripts/check-versions.js
VERSION="$(node -p 'require("./package.json").version')"
TAG="v$VERSION"

step "Checking what's already published for $VERSION"
if [ "$DO_NPM_MAIN" = 1 ] && npm_has react-native-uuid "$VERSION"; then
  echo "npm react-native-uuid@$VERSION: already published, skipping"
  DO_NPM_MAIN=0
fi
if [ "$DO_CRATE" = 1 ] && crate_has react-native-uuid "$VERSION"; then
  echo "crates.io react-native-uuid $VERSION: already published, skipping"
  DO_CRATE=0
fi
if [ "$DO_NPM_RUST" = 1 ] && npm_has @react-native-uuid/rust "$VERSION"; then
  echo "npm @react-native-uuid/rust@$VERSION: already published, skipping"
  DO_NPM_RUST=0
fi
if [ "$DO_NPM_MAIN$DO_CRATE$DO_NPM_RUST" = 000 ]; then
  step "Everything for $VERSION is already published"
  echo "To create or update only the GitHub release: build (npm run build, and"
  echo "npm run build in packages/rust), then run scripts/github-release.sh"
  exit 0
fi

# ---- Checks ----------------------------------------------------------------

step "Checking git state"
if [ -n "$(git status --porcelain)" ]; then
  [ "$DRY_RUN" = 1 ] || fail "uncommitted changes. Commit, tag $TAG, and run again."
  warn "uncommitted changes (allowed for --dry-run)"
fi
if [ "$(git rev-parse HEAD)" != "$(git rev-parse -q --verify "refs/tags/$TAG^{commit}" || true)" ]; then
  [ "$DRY_RUN" = 1 ] || fail "HEAD is not tagged $TAG. Tag the release commit and push the tag first."
  warn "HEAD is not tagged $TAG (allowed for --dry-run)"
fi

step "Checking tools and logins"
for tool in node npm git curl; do
  command -v "$tool" >/dev/null || fail "$tool not found"
done
if [ "$DO_GH_RELEASE" = 1 ] && [ "$DRY_RUN" = 0 ]; then
  command -v gh >/dev/null || fail "gh (GitHub CLI) not found; install it or use --skip-github-release"
  gh auth status >/dev/null 2>&1 || fail "not logged in to GitHub: gh auth login (or use --skip-github-release)"
fi
if [ "$DO_GH_PACKAGES" = 1 ] && [ "$DRY_RUN" = 0 ] && [ -z "${GITHUB_TOKEN:-}" ]; then
  gh auth status 2>&1 | grep -q "write:packages" ||
    fail "GitHub Packages needs a token with write:packages: gh auth refresh -s write:packages (or use --skip-github-packages)"
fi
if [ "$DO_NPM_MAIN$DO_NPM_RUST" != 00 ]; then
  npm whoami >/dev/null 2>&1 || fail "not logged in to npm: npm login"
fi
if [ "$DO_CRATE$DO_NPM_RUST" != 00 ]; then
  command -v cargo >/dev/null || fail "cargo not found"
fi
if [ "$DO_CRATE" = 1 ] && [ "$DRY_RUN" = 0 ]; then
  creds="${CARGO_HOME:-$HOME/.cargo}/credentials.toml"
  [ -n "${CARGO_REGISTRY_TOKEN:-}" ] || [ -s "$creds" ] ||
    fail "no crates.io token: cargo login (or set CARGO_REGISTRY_TOKEN)"
fi
if [ "$DO_NPM_RUST" = 1 ]; then
  [ "$(uname)" = Darwin ] || fail "@react-native-uuid/rust needs macOS and Xcode (iOS libraries)"
  for tool in rustup xcodebuild cargo-ndk wasm-bindgen; do
    command -v "$tool" >/dev/null || fail "$tool not found"
  done
  installed_targets="$(rustup target list --installed)"
  for target in wasm32-unknown-unknown aarch64-apple-ios aarch64-apple-ios-sim \
    x86_64-apple-ios aarch64-linux-android armv7-linux-androideabi \
    x86_64-linux-android i686-linux-android; do
    grep -qx "$target" <<<"$installed_targets" ||
      fail "Rust target $target missing: rustup target add $target"
  done
  [ -n "$(find "$(rustc --print sysroot)/lib/rustlib" -path "*/bin/llvm-objcopy" 2>/dev/null)" ] ||
    fail "llvm-objcopy missing (used for the iOS libraries): rustup component add llvm-tools"
  wanted_bindgen="$(sed -n 's/^wasm-bindgen = "=\(.*\)"/\1/p' "$RUST/wasm/Cargo.toml")"
  have_bindgen="$(wasm-bindgen --version | awk '{print $2}')"
  [ "$wanted_bindgen" = "$have_bindgen" ] ||
    fail "wasm-bindgen CLI is $have_bindgen, need $wanted_bindgen: cargo install wasm-bindgen-cli --version $wanted_bindgen"
  command -v wasm-opt >/dev/null || warn "wasm-opt not found; WebAssembly won't be size-optimized"

  if [ -z "${ANDROID_NDK_HOME:-}" ]; then
    sdk="${ANDROID_HOME:-$HOME/Library/Android/sdk}"
    ANDROID_NDK_HOME="$(find "$sdk/ndk" -mindepth 1 -maxdepth 1 -type d 2>/dev/null | sort -V | tail -1)"
  fi
  [ -d "${ANDROID_NDK_HOME:-}" ] || fail "Android NDK not found; set ANDROID_NDK_HOME"
  export ANDROID_NDK_HOME
  echo "Android NDK: $ANDROID_NDK_HOME"

  if [ "$DO_NPM_MAIN" = 0 ] && ! npm_has react-native-uuid "$VERSION"; then
    warn "react-native-uuid@$VERSION is not on npm; @react-native-uuid/rust needs it (peer dependency)"
  fi
fi

# ---- Build and test ----------------------------------------------------------

step "Building and testing react-native-uuid"
npm ci
npm run build
npm test
npm run check:package

if [ "$DO_CRATE$DO_NPM_RUST" != 00 ]; then
  step "Testing the Rust crates"
  rust/scripts/check.sh

  if command -v cargo-deny >/dev/null; then
    (cd "$RUST" && cargo deny check)
  else
    warn "cargo-deny not installed; skipping cargo deny check (cargo install cargo-deny)"
  fi

  step "Checking the Rust crate matches the JS package"
  fresh="$(mktemp)"
  node rust/scripts/gen-js-vectors.js "$fresh"
  cmp -s "$fresh" rust/react-native-uuid/tests/js_vectors.rs ||
    fail "test vectors are out of date: run node rust/scripts/gen-js-vectors.js and commit the result"
  rm -f "$fresh"
fi

if [ "$DO_NPM_RUST" = 1 ]; then
  step "Building and testing @react-native-uuid/rust"
  cd "$PKG"
  npm ci
  npm run build:wasm
  npm run build:ts
  npm run build:ios
  npm run build:android
  npm test
  for f in wasm/web/rnuuid_bg.wasm wasm/node/rnuuid_bg.wasm lib/native.js lib/web.js lib/node.js \
    ios/ReactNativeUuidFFI.xcframework/Info.plist \
    android/libs/arm64-v8a/libreact_native_uuid_ffi.a \
    android/libs/armeabi-v7a/libreact_native_uuid_ffi.a \
    android/libs/x86_64/libreact_native_uuid_ffi.a \
    android/libs/x86/libreact_native_uuid_ffi.a; do
    [ -s "$f" ] || fail "missing build output packages/rust/$f"
  done
  cd "$ROOT"
fi

# ---- Publish -----------------------------------------------------------------

if [ "$DRY_RUN" = 1 ]; then
  step "Dry run: publish commands"
  [ "$DO_NPM_MAIN" = 0 ] || npm publish --dry-run
  [ "$DO_CRATE" = 0 ] || (cd "$RUST" && cargo publish -p react-native-uuid --dry-run --allow-dirty)
  [ "$DO_NPM_RUST" = 0 ] || (cd "$PKG" && npm publish --dry-run)
  if [ "$DO_GH_PACKAGES" = 1 ]; then
    step "Dry run: GitHub Packages"
    [ "$DO_NPM_MAIN" = 0 ] || scripts/publish-github-packages.sh . @eugenehp/react-native-uuid --dry-run
    [ "$DO_NPM_RUST" = 0 ] || scripts/publish-github-packages.sh packages/rust @eugenehp/react-native-uuid-rust --dry-run
  fi
  if [ "$DO_GH_RELEASE" = 1 ]; then
    step "Dry run: GitHub release"
    scripts/github-release.sh --dry-run
  fi
  step "Dry run finished. Nothing was published."
  exit 0
fi

echo
echo "About to publish $VERSION:"
[ "$DO_NPM_MAIN" = 0 ] || echo "  npm        react-native-uuid@$VERSION"
[ "$DO_CRATE" = 0 ] || echo "  crates.io  react-native-uuid $VERSION"
[ "$DO_NPM_RUST" = 0 ] || echo "  npm        @react-native-uuid/rust@$VERSION"
if [ "$DO_GH_PACKAGES" = 1 ]; then
  [ "$DO_NPM_MAIN" = 0 ] || echo "  GitHub     @eugenehp/react-native-uuid@$VERSION (GitHub Packages)"
  [ "$DO_NPM_RUST" = 0 ] || echo "  GitHub     @eugenehp/react-native-uuid-rust@$VERSION (GitHub Packages)"
fi
[ "$DO_GH_RELEASE" = 0 ] || echo "  GitHub     release $TAG"
if [ "$YES" = 0 ]; then
  read -r -p "Publish? Published versions can't be replaced. [y/N] " answer
  [ "$answer" = y ] || [ "$answer" = Y ] || fail "cancelled"
fi

# Main package first: @react-native-uuid/rust has it as a peer dependency
if [ "$DO_NPM_MAIN" = 1 ]; then
  step "Publishing react-native-uuid@$VERSION to npm"
  npm_publish react-native-uuid "$VERSION"
fi

if [ "$DO_CRATE" = 1 ]; then
  step "Publishing react-native-uuid $VERSION to crates.io"
  (cd "$RUST" && cargo publish -p react-native-uuid)
fi

if [ "$DO_NPM_RUST" = 1 ]; then
  step "Publishing @react-native-uuid/rust@$VERSION to npm"
  cd "$PKG"
  npm_publish @react-native-uuid/rust "$VERSION"
  cd "$ROOT"
fi

if [ "$DO_GH_PACKAGES" = 1 ]; then
  step "Publishing to GitHub Packages"
  [ "$DO_NPM_MAIN" = 0 ] || scripts/publish-github-packages.sh . @eugenehp/react-native-uuid
  [ "$DO_NPM_RUST" = 0 ] || scripts/publish-github-packages.sh packages/rust @eugenehp/react-native-uuid-rust
fi

if [ "$DO_GH_RELEASE" = 1 ]; then
  step "Creating the GitHub release $TAG"
  scripts/github-release.sh
fi

step "Published $VERSION"
