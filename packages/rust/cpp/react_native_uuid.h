// C API of the react-native-uuid Rust crate, implemented in rust/ffi.
//
// UUID strings are written as 36 lowercase ASCII characters, without a
// terminating NUL. Functions return RNUUID_OK (0) or an RNUUID_ERR_* code.
#ifndef REACT_NATIVE_UUID_H
#define REACT_NATIVE_UUID_H

#include <stddef.h>
#include <stdint.h>

#ifdef __cplusplus
extern "C" {
#endif

#define RNUUID_STRING_LEN 36

#define RNUUID_OK 0
#define RNUUID_ERR_INVALID_UUID 1
#define RNUUID_ERR_TOO_MANY_UUIDS 2
#define RNUUID_ERR_RANDOM_UNAVAILABLE 3
#define RNUUID_ERR_NULL_POINTER 4

int32_t rnuuid_v1(char *out);
int32_t rnuuid_v4(char *out);
int32_t rnuuid_v6(char *out);
int32_t rnuuid_v7(char *out);

// `name` is hashed as bytes (UTF-8 for strings). `ns` is a UUID string.
int32_t rnuuid_v3(const uint8_t *name, size_t name_len, const char *ns,
                  size_t ns_len, char *out);
int32_t rnuuid_v5(const uint8_t *name, size_t name_len, const char *ns,
                  size_t ns_len, char *out);

// Write `count` UUIDs back to back: `out` must hold count * 36 bytes.
int32_t rnuuid_v4_batch(char *out, size_t count);
int32_t rnuuid_v7_batch(char *out, size_t count);

// 1 if valid, 0 if not.
int32_t rnuuid_validate(const char *s, size_t len);

// Version 0-15, or -1 if `s` is not a valid UUID.
int32_t rnuuid_version(const char *s, size_t len);

#ifdef __cplusplus
}
#endif

#endif // REACT_NATIVE_UUID_H
