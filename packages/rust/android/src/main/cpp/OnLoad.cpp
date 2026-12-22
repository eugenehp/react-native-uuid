// JNI side of RNUUIDRustModule: returns the installer React Native runs on
// the JS thread with the jsi::Runtime.
#include <fbjni/fbjni.h>
#include <ReactCommon/BindingsInstallerHolder.h>

#include "RNUUIDRustJSI.h"

using namespace facebook;

namespace {

struct RNUUIDRustModule : jni::JavaClass<RNUUIDRustModule> {
  static constexpr auto kJavaDescriptor =
      "Lcom/reactnativeuuid/rust/RNUUIDRustModule;";

  static jni::local_ref<react::BindingsInstallerHolder::javaobject>
  getBindingsInstaller(jni::alias_ref<RNUUIDRustModule>) {
    return react::BindingsInstallerHolder::newObjectCxxArgs(
        [](jsi::Runtime &runtime, const std::shared_ptr<react::CallInvoker> &) {
          rnuuid::install(runtime);
        });
  }

  static void registerNatives() {
    javaClassLocal()->registerNatives({
        makeNativeMethod("getBindingsInstaller",
                         RNUUIDRustModule::getBindingsInstaller),
    });
  }
};

} // namespace

JNIEXPORT jint JNICALL JNI_OnLoad(JavaVM *vm, void *) {
  return jni::initialize(vm, [] { RNUUIDRustModule::registerNatives(); });
}
