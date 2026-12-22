require "json"

package = JSON.parse(File.read(File.join(__dir__, "package.json")))

Pod::Spec.new do |s|
  s.name         = "react-native-uuid-rust"
  s.version      = package["version"]
  s.summary      = package["description"]
  s.homepage     = "https://github.com/eugenehp/react-native-uuid/tree/master/packages/rust"
  s.license      = package["license"]
  s.authors      = package["author"]
  s.platforms    = { :ios => respond_to?(:min_ios_version_supported) ? min_ios_version_supported : "15.1" }
  s.source       = { :git => "https://github.com/eugenehp/react-native-uuid.git", :tag => "v#{s.version}" }

  s.source_files = "ios/**/*.{h,m,mm}", "cpp/**/*.{h,cpp}"
  s.private_header_files = "cpp/**/*.h"
  # Rust static library (rust/ffi), built by scripts/build-ios.sh
  s.vendored_frameworks = "ios/ReactNativeUuidFFI.xcframework"
  s.pod_target_xcconfig = {
    "CLANG_CXX_LANGUAGE_STANDARD" => "c++20",
    "HEADER_SEARCH_PATHS" => "\"$(PODS_TARGET_SRCROOT)/cpp\""
  }

  # New Architecture only: codegen, TurboModule and JSI dependencies
  install_modules_dependencies(s)
end
