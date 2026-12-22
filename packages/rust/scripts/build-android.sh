#!/usr/bin/env bash
# Build the Rust C API (rust/ffi) for each Android ABI into
# android/libs/<abi>/. Needs the Android NDK (ANDROID_NDK_HOME), cargo-ndk,
# and the Rust targets aarch64-linux-android, armv7-linux-androideabi,
# x86_64-linux-android and i686-linux-android.
set -euo pipefail
cd "$(dirname "$0")/.."
PKG="$PWD"
RUST="$PKG/../../rust"

rm -rf android/libs
# cargo-ndk reads Cargo.toml from the current directory
(cd "$RUST" && cargo ndk \
  -t arm64-v8a -t armeabi-v7a -t x86_64 -t x86 \
  --platform 24 \
  build -p react-native-uuid-ffi --release)

for pair in arm64-v8a:aarch64-linux-android armeabi-v7a:armv7-linux-androideabi \
  x86_64:x86_64-linux-android x86:i686-linux-android; do
  abi="${pair%%:*}"
  target="${pair##*:}"
  mkdir -p "android/libs/$abi"
  cp "$RUST/target/$target/release/libreact_native_uuid_ffi.a" "android/libs/$abi/"
done

# Drop debug info and the LLVM bitcode embedded in Rust std (.llvmbc,
# ~90% of the size); neither is needed to link the app
bin=$(ls -d "$ANDROID_NDK_HOME"/toolchains/llvm/prebuilt/*/bin | head -1)
for a in android/libs/*/libreact_native_uuid_ffi.a; do
  "$bin/llvm-objcopy" --strip-debug --remove-section=.llvmbc --remove-section=.llvmcmd "$a"
done
du -sh android/libs/*
