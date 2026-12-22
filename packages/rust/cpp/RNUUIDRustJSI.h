#pragma once

#include <jsi/jsi.h>

namespace rnuuid {

// Install the Rust-backed functions as globalThis.__RNUUIDRust. Must run on
// the JS thread. Shared by the iOS and Android modules.
void install(facebook::jsi::Runtime &runtime);

} // namespace rnuuid
