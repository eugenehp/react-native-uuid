#!/usr/bin/env bash
# Build the WebAssembly backend into wasm/web (browsers, bundlers) and
# wasm/node (Node.js). Needs the wasm32-unknown-unknown target, the
# wasm-bindgen CLI matching rust/wasm/Cargo.toml, and optionally wasm-opt.
set -euo pipefail
cd "$(dirname "$0")/.."
PKG="$PWD"
RUST="$PKG/../../rust"

cargo build --manifest-path "$RUST/Cargo.toml" -p react-native-uuid-wasm \
  --target wasm32-unknown-unknown --profile wasm-release
WASM="$RUST/target/wasm32-unknown-unknown/wasm-release/react_native_uuid_wasm.wasm"

rm -rf wasm
for target in web nodejs; do
  out="wasm/${target/nodejs/node}"
  wasm-bindgen --target "$target" --out-dir "$out" --out-name rnuuid "$WASM"
  if command -v wasm-opt >/dev/null; then
    wasm-opt -Oz --enable-bulk-memory --enable-nontrapping-float-to-int \
      -o "$out/rnuuid_bg.wasm" "$out/rnuuid_bg.wasm"
  fi
done
# wasm-bindgen's node output is CommonJS
echo '{"type":"commonjs"}' > wasm/node/package.json
ls -l wasm/*/rnuuid_bg.wasm
