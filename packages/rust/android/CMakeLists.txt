cmake_minimum_required(VERSION 3.13)
project(rnuuidrust)

set(CMAKE_CXX_STANDARD 20)
set(CMAKE_CXX_STANDARD_REQUIRED ON)

# React Native headers (BindingsInstallerHolder.h) include folly, which needs
# the same flags React Native was built with
include(${REACT_NATIVE_DIR}/ReactAndroid/cmake-utils/folly-flags.cmake)

find_package(ReactAndroid REQUIRED CONFIG)
find_package(fbjni REQUIRED CONFIG)

# Rust C API (rust/ffi), built per ABI by scripts/build-android.sh
add_library(react_native_uuid_ffi STATIC IMPORTED)
set_target_properties(react_native_uuid_ffi PROPERTIES
  IMPORTED_LOCATION ${CMAKE_CURRENT_SOURCE_DIR}/libs/${ANDROID_ABI}/libreact_native_uuid_ffi.a)

add_library(rnuuidrust SHARED
  src/main/cpp/OnLoad.cpp
  ../cpp/RNUUIDRustJSI.cpp)

target_include_directories(rnuuidrust PRIVATE ../cpp)
target_compile_options(rnuuidrust PRIVATE ${folly_FLAGS})

target_link_libraries(rnuuidrust
  ReactAndroid::reactnative
  ReactAndroid::jsi
  fbjni::fbjni
  react_native_uuid_ffi
  android
  log)

# Keep the Rust standard library inside the static library private to this
# .so, so it can't clash with other native libraries in the app
target_link_options(rnuuidrust PRIVATE "-Wl,--exclude-libs,ALL" "-Wl,--gc-sections")
