#!/usr/bin/env bash
# Build the Rust C API (rust/ffi) for iOS devices and simulators into
# ios/ReactNativeUuidFFI.xcframework. Needs Xcode and the Rust targets
# aarch64-apple-ios, aarch64-apple-ios-sim and x86_64-apple-ios.
set -euo pipefail
cd "$(dirname "$0")/.."
PKG="$PWD"
RUST="$PKG/../../rust"
TARGET_DIR="$RUST/target"
export IPHONEOS_DEPLOYMENT_TARGET="${IPHONEOS_DEPLOYMENT_TARGET:-15.1}"

for target in aarch64-apple-ios aarch64-apple-ios-sim x86_64-apple-ios; do
  cargo build --manifest-path "$RUST/Cargo.toml" -p react-native-uuid-ffi \
    --release --target "$target"
done

lib=libreact_native_uuid_ffi.a
stage="$TARGET_DIR/ios-xcframework"
rm -rf "$stage"
mkdir -p "$stage/device" "$stage/sim"
printf '_rnuuid_*\n' > "$stage/exports.txt"

# Pre-link each Rust static library into one object where only the C API
# (rnuuid_*) stays global. The Rust standard library inside becomes local,
# so the app can also link other Rust static libraries without
# "duplicate symbol" errors. Debug info is dropped too (~19 MB -> ~2 MB).
prelink() { # <rust target> <arch> <platform> <output .a>
  local obj="$stage/$1.o"
  xcrun ld -r -arch "$2" -platform_version "$3" "$IPHONEOS_DEPLOYMENT_TARGET" "$IPHONEOS_DEPLOYMENT_TARGET" \
    -all_load -exported_symbols_list "$stage/exports.txt" \
    "$TARGET_DIR/$1/release/$lib" -o "$obj"
  xcrun strip -S "$obj"
  xcrun libtool -static -o "$4" "$obj"
}
prelink aarch64-apple-ios arm64 ios "$stage/device/$lib"
prelink aarch64-apple-ios-sim arm64 ios-simulator "$stage/sim-arm64.a"
prelink x86_64-apple-ios x86_64 ios-simulator "$stage/sim-x86_64.a"
lipo -create "$stage/sim-arm64.a" "$stage/sim-x86_64.a" -output "$stage/sim/$lib"

out=ios/ReactNativeUuidFFI.xcframework
rm -rf "$out"
xcodebuild -create-xcframework \
  -library "$stage/device/$lib" \
  -library "$stage/sim/$lib" \
  -output "$out"
du -sh "$out"
