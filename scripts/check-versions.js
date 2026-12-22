// The npm package, the Rust crate (rust/) and @react-native-uuid/rust
// (packages/rust) are released together with the same version.
const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..');
const read = file => fs.readFileSync(path.join(root, file), 'utf8');

const versions = {
  'package.json': JSON.parse(read('package.json')).version,
  'packages/rust/package.json': JSON.parse(read('packages/rust/package.json'))
    .version,
  'rust/Cargo.toml': read('rust/Cargo.toml').match(
    /\[workspace\.package\][^[]*?\nversion = "([^"]+)"/,
  )?.[1],
};

const unique = new Set(Object.values(versions));
if (unique.size !== 1) {
  console.error('Versions differ:');
  for (const [file, version] of Object.entries(versions)) {
    console.error(`  ${file}: ${version}`);
  }
  process.exit(1);
}
console.log(`All versions are ${[...unique][0]}`);
