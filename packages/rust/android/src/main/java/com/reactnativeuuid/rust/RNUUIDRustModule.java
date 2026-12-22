package com.reactnativeuuid.rust;

import androidx.annotation.NonNull;

import com.facebook.proguard.annotations.DoNotStrip;
import com.facebook.react.bridge.ReactApplicationContext;
import com.facebook.react.module.annotations.ReactModule;
import com.facebook.react.turbomodule.core.interfaces.BindingsInstallerHolder;
import com.facebook.react.turbomodule.core.interfaces.TurboModuleWithJSIBindings;
import com.facebook.soloader.SoLoader;

/**
 * Installs the Rust-backed JSI functions (globalThis.__RNUUIDRust). React
 * Native calls getBindingsInstaller() when the module is created; the
 * installer is implemented in C++ (src/main/cpp/OnLoad.cpp).
 */
@ReactModule(name = RNUUIDRustModule.NAME)
public class RNUUIDRustModule extends NativeRNUUIDRustSpec
    implements TurboModuleWithJSIBindings {
  public static final String NAME = "RNUUIDRust";

  static {
    SoLoader.loadLibrary("rnuuidrust");
  }

  public RNUUIDRustModule(ReactApplicationContext reactContext) {
    super(reactContext);
  }

  @NonNull
  @Override
  public String getName() {
    return NAME;
  }

  // Bindings are already installed through getBindingsInstaller()
  @Override
  public boolean install() {
    return true;
  }

  @DoNotStrip
  @NonNull
  @Override
  public native BindingsInstallerHolder getBindingsInstaller();
}
