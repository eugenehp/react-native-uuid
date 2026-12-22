// Checks the build output (run after `npm run build`):
// - no TypeScript helpers (__exportStar, __importDefault, ...) are inlined;
//   they come from `export *` or default imports, see src/index.native.ts
// - each export condition resolves to the expected file. Jest's React Native
//   environment uses `require` + `react-native` and must get CommonJS.
const {execFileSync} = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..');
const dist = path.join(root, 'dist');
const errors = [];

const HELPER =
  /\b__(createBinding|exportStar|importDefault|importStar|setModuleDefault)\b|\btslib\b/;

for (const dir of ['cjs', 'esm']) {
  for (const file of fs.readdirSync(path.join(dist, dir))) {
    if (!file.endsWith('.js')) {
      continue;
    }
    const code = fs.readFileSync(path.join(dist, dir, file), 'utf8');
    const match = code.match(HELPER);
    if (match) {
      errors.push(`dist/${dir}/${file} contains TypeScript helper ${match[0]}`);
    }
  }
}

// CommonJS entries must export plain properties, not getters (scripts/build.js)
for (const file of ['index.js', 'index.native.js']) {
  const code = fs.readFileSync(path.join(dist, 'cjs', file), 'utf8');
  if (/get: function \(\) \{ return/.test(code)) {
    errors.push(`dist/cjs/${file} still has getter exports`);
  }
}

// Resolve the package by its own name (self-reference through `exports`)
const resolve = (conditions, mode) => {
  const args = conditions.map(c => `--conditions=${c}`);
  const code =
    mode === 'import'
      ? "const {fileURLToPath} = await import('node:url');" +
        "console.log(fileURLToPath(import.meta.resolve('react-native-uuid')))"
      : "console.log(require.resolve('react-native-uuid'))";
  if (mode === 'import') {
    args.push('--input-type=module');
  }
  const out = execFileSync(process.execPath, [...args, '-e', code], {
    cwd: root,
    encoding: 'utf8',
  });
  return path.relative(root, out.trim()).split(path.sep).join('/');
};

for (const [conditions, mode, expected] of [
  [[], 'require', 'dist/cjs/index.js'],
  [[], 'import', 'dist/esm/index.js'],
  [['react-native'], 'require', 'dist/cjs/index.native.js'],
  [['react-native'], 'import', 'dist/esm/index.native.js'],
]) {
  const actual = resolve(conditions, mode);
  if (actual !== expected) {
    errors.push(
      `${mode} with [${conditions}] resolved to ${actual}, expected ${expected}`,
    );
  }
}

if (errors.length) {
  console.error(errors.join('\n'));
  process.exit(1);
}
console.log('dist checks passed');
