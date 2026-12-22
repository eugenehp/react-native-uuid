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

# The C API functions (from the header): the roots of the pre-link below
roots=()
for fn in $(grep -oE 'rnuuid_[a-z0-9_]+\(' cpp/react_native_uuid.h | tr -d '(' | sort -u); do
  roots+=(-u "_$fn")
done

# Pre-link each Rust static library into one object where only the C API
# (rnuuid_*) stays global. Everything else (core, compiler_builtins) becomes
# local, so the app can also link other Rust static libraries without
# "duplicate symbol" errors. Debug info is dropped too.
#
# Only the archive members needed by the C API are pulled in (-u roots, not
# -all_load). Some unused members (assembly helpers) can't be split by the
# linker; merging them in would stop apps from dead-stripping the object,
# which costs ~250 KB per app instead of ~20 KB.
#
# The LLVM bitcode that Rust's standard library embeds (__LLVM,__bitcode,
# ~10 MB per slice) is removed with Rust's own llvm-objcopy: some Xcode
# versions keep it through `ld -r`, and nothing needs it.
OBJCOPY="$(find "$(rustc --print sysroot)/lib/rustlib" -path "*/bin/llvm-objcopy" 2>/dev/null | head -1)"
[ -x "$OBJCOPY" ] || {
  echo "llvm-objcopy not found: rustup component add llvm-tools" >&2
  exit 1
}
prelink() { # <rust target> <arch> <platform> <output .a>
  local obj="$stage/$1.o"
  xcrun ld -r -arch "$2" -platform_version "$3" "$IPHONEOS_DEPLOYMENT_TARGET" "$IPHONEOS_DEPLOYMENT_TARGET" \
    "${roots[@]}" -exported_symbols_list "$stage/exports.txt" \
    "$TARGET_DIR/$1/release/$lib" -o "$obj"
  xcrun strip -S "$obj"
  "$OBJCOPY" --remove-section=__LLVM,__bitcode --remove-section=__LLVM,__cmdline "$obj"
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
