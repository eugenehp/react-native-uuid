#!/usr/bin/env bash
# Format, lint and test the Rust workspace in every supported configuration
# of the react-native-uuid crate:
#   default (no_std + rng), std, no features, and no_std targets without
#   atomic compare-and-swap (thumbv6m) or without an OS (thumbv7em).
# Used by .github/workflows/rust.yml, release-rust.yml and scripts/publish.sh.
set -euo pipefail
cd "$(dirname "$0")/.."

run() {
  printf '\n\033[1m$ %s\033[0m\n' "$*"
  "$@"
}

run cargo fmt --all --check

# Workspace (the FFI crate builds the core crate without std)
run cargo clippy --workspace --all-targets -- -D warnings
run cargo test --workspace

# The core crate in each feature configuration
run cargo clippy -p react-native-uuid --all-targets --features std -- -D warnings
run cargo test -p react-native-uuid --features std
run cargo clippy -p react-native-uuid --all-targets --no-default-features -- -D warnings
run cargo test -p react-native-uuid --no-default-features

# Bare-metal builds prove the crate needs neither std nor an allocator
installed="$(rustup target list --installed 2>/dev/null || true)"
for target in thumbv7em-none-eabihf thumbv6m-none-eabi; do
  if grep -qx "$target" <<<"$installed"; then
    run cargo clippy -p react-native-uuid --no-default-features --target "$target" -- -D warnings
  elif [ -n "${CI:-}" ]; then
    echo "Rust target $target is missing: rustup target add $target" >&2
    exit 1
  else
    echo "skipping $target (rustup target add $target to check it)"
  fi
done
