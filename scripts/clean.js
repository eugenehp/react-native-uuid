// Removes build outputs: the JS build, test coverage, the Rust build directory
// (same as `cargo clean`), and the generated parts of packages/rust. Leaves
// node_modules and anything tracked by git alone. Run: npm run clean
const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..');

const targets = [
  'dist',
  'coverage',
  'rust/target',
  'packages/rust/lib',
  'packages/rust/wasm',
  'packages/rust/ios/ReactNativeUuidFFI.xcframework',
  'packages/rust/android/libs',
  'packages/rust/android/build',
  'packages/rust/android/.cxx',
];

for (const target of targets) {
  const full = path.join(root, target);
  if (fs.existsSync(full)) {
    fs.rmSync(full, {recursive: true, force: true});
    console.log(`removed ${target}`);
  }
}
