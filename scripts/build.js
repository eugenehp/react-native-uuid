// Builds CommonJS (dist/cjs) and ES module (dist/esm) outputs, each with its
// own type declarations and a package.json marking its module format.
const {execFileSync} = require('child_process');
const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..');
const dist = path.join(root, 'dist');
const tsc = require.resolve('typescript/bin/tsc');

fs.rmSync(dist, {recursive: true, force: true});

for (const [dir, module, type] of [
  ['cjs', 'commonjs', 'commonjs'],
  ['esm', 'es2020', 'module'],
]) {
  const outDir = path.join(dist, dir);
  execFileSync(
    process.execPath,
    [tsc, '-p', 'tsconfig.build.json', '--module', module, '--outDir', outDir],
    {cwd: root, stdio: 'inherit'},
  );
  fs.writeFileSync(
    path.join(outDir, 'package.json'),
    JSON.stringify({type}, null, 2) + '\n',
  );
}

// tsc compiles CommonJS re-exports (`export {v4} from ...`) into getters, so
// every `require('react-native-uuid').v4` access runs a function first
// (~7-14% slower calls). The re-exported modules are fully loaded by then and
// their bindings never change, so plain properties are equivalent.
const GETTER =
  /Object\.defineProperty\(exports, "(\w+)", \{ enumerable: true, get: function \(\) \{ return (\w+)\.(\w+); \} \}\);/g;
for (const file of ['index.js', 'index.native.js']) {
  const full = path.join(dist, 'cjs', file);
  let count = 0;
  const code = fs
    .readFileSync(full, 'utf8')
    .replace(GETTER, (_, name, mod, prop) => {
      count += 1;
      return `exports.${name} = ${mod}.${prop};`;
    });
  if (count === 0) {
    throw new Error(`build: no getter re-exports found in dist/cjs/${file}`);
  }
  fs.writeFileSync(full, code);
}
