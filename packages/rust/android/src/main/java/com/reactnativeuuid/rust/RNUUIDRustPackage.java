package com.reactnativeuuid.rust;

import androidx.annotation.NonNull;
import androidx.annotation.Nullable;

import com.facebook.react.BaseReactPackage;
import com.facebook.react.bridge.NativeModule;
import com.facebook.react.bridge.ReactApplicationContext;
import com.facebook.react.module.model.ReactModuleInfo;
import com.facebook.react.module.model.ReactModuleInfoProvider;

import java.util.Collections;

public class RNUUIDRustPackage extends BaseReactPackage {
  @Nullable
  @Override
  public NativeModule getModule(
      @NonNull String name, @NonNull ReactApplicationContext reactContext) {
    if (RNUUIDRustModule.NAME.equals(name)) {
      return new RNUUIDRustModule(reactContext);
    }
    return null;
  }

  @NonNull
  @Override
  public ReactModuleInfoProvider getReactModuleInfoProvider() {
    return () ->
        Collections.singletonMap(
            RNUUIDRustModule.NAME,
            new ReactModuleInfo(
                RNUUIDRustModule.NAME,
                RNUUIDRustModule.class.getName(),
                false, // canOverrideExistingModule
                false, // needsEagerInit
                false, // isCxxModule
                true)); // isTurboModule
  }
}
