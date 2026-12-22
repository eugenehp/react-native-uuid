#import "RNUUIDRust.h"

#include "RNUUIDRustJSI.h"

using namespace facebook;

@implementation RNUUIDRust

RCT_EXPORT_MODULE()

// Bindings are already installed by installJSIBindingsWithRuntime:
- (NSNumber *)install
{
  return @YES;
}

- (void)installJSIBindingsWithRuntime:(jsi::Runtime &)runtime
                          callInvoker:(const std::shared_ptr<react::CallInvoker> &)callInvoker
{
  rnuuid::install(runtime);
}

- (std::shared_ptr<react::TurboModule>)getTurboModule:(const react::ObjCTurboModule::InitParams &)params
{
  return std::make_shared<react::NativeRNUUIDRustSpecJSI>(params);
}

@end
