#import <RNUUIDRustSpec/RNUUIDRustSpec.h>
#import <ReactCommon/RCTTurboModuleWithJSIBindings.h>

// Installs the Rust-backed JSI functions (globalThis.__RNUUIDRust) when the
// module is created. Requires the New Architecture.
@interface RNUUIDRust : NSObject <NativeRNUUIDRustSpec, RCTTurboModuleWithJSIBindings>
@end
