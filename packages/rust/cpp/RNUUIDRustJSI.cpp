#include "RNUUIDRustJSI.h"

#include <string>

#include "react_native_uuid.h"

using namespace facebook;

namespace rnuuid {
namespace {

const char *message(int32_t code) {
  switch (code) {
  case RNUUID_ERR_INVALID_UUID:
    return "Invalid UUID";
  case RNUUID_ERR_TOO_MANY_UUIDS:
    return "uuid.v1(): Can't create more than 10M uuids/sec";
  case RNUUID_ERR_RANDOM_UNAVAILABLE:
    return "No random source available";
  default:
    return "react-native-uuid: native error";
  }
}

void check(jsi::Runtime &rt, int32_t code) {
  if (code != RNUUID_OK) {
    throw jsi::JSError(rt, message(code));
  }
}

jsi::String uuidString(jsi::Runtime &rt, const char *chars) {
  return jsi::String::createFromAscii(rt, chars, RNUUID_STRING_LEN);
}

std::string stringArg(jsi::Runtime &rt, const jsi::Value *args, size_t count,
                      size_t index, const char *name) {
  if (index >= count || !args[index].isString()) {
    throw jsi::JSError(rt, std::string(name) + " must be a string");
  }
  return args[index].getString(rt).utf8(rt);
}

size_t countArg(jsi::Runtime &rt, const jsi::Value *args, size_t count) {
  if (count < 1 || !args[0].isNumber()) {
    throw jsi::JSError(rt, "count must be a number");
  }
  double n = args[0].getNumber();
  if (n < 0 || n > 4294967295.0 || n != static_cast<double>(static_cast<size_t>(n))) {
    throw jsi::JSError(rt, "count must be an integer from 0 to 2^32 - 1");
  }
  return static_cast<size_t>(n);
}

template <int32_t (*Generate)(char *)>
jsi::Value single(jsi::Runtime &rt, const jsi::Value &, const jsi::Value *,
                  size_t) {
  char buf[RNUUID_STRING_LEN];
  check(rt, Generate(buf));
  return uuidString(rt, buf);
}

template <int32_t (*Generate)(char *, size_t)>
jsi::Value batch(jsi::Runtime &rt, const jsi::Value &, const jsi::Value *args,
                 size_t count) {
  size_t n = countArg(rt, args, count);
  std::string buf(n * RNUUID_STRING_LEN, '\0');
  check(rt, Generate(buf.data(), n));
  // One concatenated string; the JS wrapper slices it. Much cheaper than
  // filling a jsi::Array element by element
  return jsi::String::createFromAscii(rt, buf.data(), buf.size());
}

using NameBased = int32_t (*)(const uint8_t *, size_t, const char *, size_t,
                              char *);

template <NameBased Generate>
jsi::Value fromString(jsi::Runtime &rt, const jsi::Value &,
                      const jsi::Value *args, size_t count) {
  std::string name = stringArg(rt, args, count, 0, "name");
  std::string ns = stringArg(rt, args, count, 1, "namespace");
  char buf[RNUUID_STRING_LEN];
  check(rt, Generate(reinterpret_cast<const uint8_t *>(name.data()),
                     name.size(), ns.data(), ns.size(), buf));
  return uuidString(rt, buf);
}

// name is a Uint8Array (or ArrayBuffer)
template <NameBased Generate>
jsi::Value fromBytes(jsi::Runtime &rt, const jsi::Value &,
                     const jsi::Value *args, size_t count) {
  if (count < 1 || !args[0].isObject()) {
    throw jsi::JSError(rt, "name must be a Uint8Array");
  }
  jsi::Object obj = args[0].getObject(rt);
  const uint8_t *data;
  size_t length;
  if (obj.isArrayBuffer(rt)) {
    jsi::ArrayBuffer buffer = obj.getArrayBuffer(rt);
    data = buffer.data(rt);
    length = buffer.size(rt);
  } else {
    jsi::Value bufferValue = obj.getProperty(rt, "buffer");
    if (!bufferValue.isObject() ||
        !bufferValue.getObject(rt).isArrayBuffer(rt)) {
      throw jsi::JSError(rt, "name must be a Uint8Array");
    }
    jsi::ArrayBuffer buffer = bufferValue.getObject(rt).getArrayBuffer(rt);
    size_t offset =
        static_cast<size_t>(obj.getProperty(rt, "byteOffset").asNumber());
    length = static_cast<size_t>(obj.getProperty(rt, "byteLength").asNumber());
    if (offset + length > buffer.size(rt)) {
      throw jsi::JSError(rt, "name is out of bounds");
    }
    data = buffer.data(rt) + offset;
  }
  std::string ns = stringArg(rt, args, count, 1, "namespace");
  char buf[RNUUID_STRING_LEN];
  check(rt, Generate(data, length, ns.data(), ns.size(), buf));
  return uuidString(rt, buf);
}

jsi::Value validate(jsi::Runtime &rt, const jsi::Value &,
                    const jsi::Value *args, size_t count) {
  if (count < 1 || !args[0].isString()) {
    return false;
  }
  std::string s = args[0].getString(rt).utf8(rt);
  return rnuuid_validate(s.data(), s.size()) == 1;
}

jsi::Value version(jsi::Runtime &rt, const jsi::Value &,
                   const jsi::Value *args, size_t count) {
  std::string s = stringArg(rt, args, count, 0, "uuid");
  int32_t v = rnuuid_version(s.data(), s.size());
  if (v < 0) {
    throw jsi::JSError(rt, "Invalid UUID");
  }
  return v;
}

} // namespace

void install(jsi::Runtime &rt) {
  jsi::Object api(rt);
  auto add = [&](const char *name, unsigned int params,
                 jsi::HostFunctionType fn) {
    api.setProperty(rt, name,
                    jsi::Function::createFromHostFunction(
                        rt, jsi::PropNameID::forAscii(rt, name), params,
                        std::move(fn)));
  };

  add("v1", 0, single<rnuuid_v1>);
  add("v4", 0, single<rnuuid_v4>);
  add("v6", 0, single<rnuuid_v6>);
  add("v7", 0, single<rnuuid_v7>);
  add("v3", 2, fromString<rnuuid_v3>);
  add("v5", 2, fromString<rnuuid_v5>);
  add("v3Bytes", 2, fromBytes<rnuuid_v3>);
  add("v5Bytes", 2, fromBytes<rnuuid_v5>);
  add("v4Batch", 1, batch<rnuuid_v4_batch>);
  add("v7Batch", 1, batch<rnuuid_v7_batch>);
  add("validate", 1, validate);
  add("version", 1, version);

  rt.global().setProperty(rt, "__RNUUIDRust", std::move(api));
}

} // namespace rnuuid
