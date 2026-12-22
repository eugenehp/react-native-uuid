#!/usr/bin/env bash
# Generate the API reference into build/api/ (run after `npm run build`):
#   build/api/js/    TypeDoc HTML for react-native-uuid (../src)
#   build/api/rust/  rustdoc for the react-native-uuid crate (../rust)
# Needs the root package's dependencies installed (npm ci in ..) and Rust.
set -euo pipefail
SITE="$(cd "$(dirname "$0")/.." && pwd)"
ROOT="$SITE/.."
OUT="$SITE/build/api"
REV="$(git -C "$ROOT" rev-parse HEAD)"

rm -rf "$OUT"
mkdir -p "$OUT"

# TypeDoc from the root package (its typescript and typedoc), HTML output
(cd "$ROOT" && npx typedoc --options "$SITE/typedoc.json" --out "$OUT/js" --gitRevision "$REV")

# rustdoc, with the std feature so v1()/v6()/v7() are documented too
cargo doc --manifest-path "$ROOT/rust/Cargo.toml" -p react-native-uuid --no-deps --features std
cp -R "$ROOT/rust/target/doc" "$OUT/rust"
