// Writes react-native-uuid/tests/js_vectors.rs: outputs of the JS package
// (dist/cjs, run `npm run build` first) for deterministic inputs, so the
// Rust crate can be checked against it. Run: node rust/scripts/gen-js-vectors.js
const {execFileSync} = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const js = require('../../dist/cjs/index.js');
// Every vector is also checked against the uuid package (uuid@14+)
const uuid = require('uuid');

const same = (label, ours, theirs) => {
  const a = String(ours);
  const b = typeof theirs === 'string' ? theirs : String(theirs);
  if (a !== b) {
    throw new Error(`${label}: react-native-uuid ${a} != uuid ${b}`);
  }
  return a;
};

// Deterministic pseudo-random bytes (seeded SHA-256 chain)
let seed = Buffer.from('react-native-uuid vectors');
const bytes = n => {
  seed = crypto.createHash('sha256').update(seed).digest();
  return [...seed.subarray(0, n)];
};
const u48 = () => Number(BigInt('0x' + Buffer.from(bytes(6)).toString('hex')));
const arr = b => `[${b.join(', ')}]`;
const str = s => JSON.stringify(s);

// v4 from random bytes
const v4 = [];
for (let i = 0; i < 50; i++) {
  const r = bytes(16);
  const id = same(
    'v4',
    js.v4({random: r}),
    uuid.v4({random: Uint8Array.from(r)}),
  );
  v4.push(`(${arr(r)}, ${str(id)})`);
}

// v3 / v5: strings (UTF-8) and namespaces
const names = [
  '',
  'hello',
  'example.com',
  'http://example.com/a?b=c',
  'ünïcödé ✓ 𝄞',
  'x'.repeat(1000),
];
for (let i = 0; i < 20; i++)
  names.push(Buffer.from(bytes(1 + (i % 32))).toString('hex'));
const namespaces = [
  js.DNS,
  js.URL,
  js.OID,
  js.X500,
  js.v4({random: bytes(16)}),
];
const v35 = [];
for (const ns of namespaces) {
  for (const name of names) {
    const a = same('v3', js.v3(name, ns), uuid.v3(name, ns));
    const b = same('v5', js.v5(name, ns), uuid.v5(name, ns));
    v35.push(`(${str(ns)}, ${str(name)}, ${str(a)}, ${str(b)})`);
  }
}

// v7 from explicit parts
const v7 = [];
const v7msecs = [0, 1, 1645557742000, 2 ** 48 - 1];
for (let i = 0; i < 40; i++) v7msecs.push(u48());
for (const msecs of v7msecs) {
  for (const seq of [
    undefined,
    0,
    0xffffffff,
    Number(BigInt('0x' + Buffer.from(bytes(4)).toString('hex'))),
  ]) {
    const r = bytes(16);
    const id = same(
      'v7',
      js.v7({msecs, seq, random: r}),
      uuid.v7({msecs, seq, random: Uint8Array.from(r)}),
    );
    v7.push(
      `(${msecs}, ${seq === undefined ? 'None' : `Some(${seq})`}, ${arr(r)}, ${str(id)})`,
    );
  }
}

// v1 / v6 with every option set (deterministic). Many timestamps to cover the
// carry into time_mid/time_high
const v16 = [];
const v1msecs = [0, 1, 1645557742000, 2 ** 48 - 1];
for (let i = 0; i < 300; i++)
  v1msecs.push(
    Number(
      BigInt('0x' + Buffer.from(bytes(6)).toString('hex')) % 4102444800000n,
    ),
  );
for (const msecs of v1msecs) {
  const node = bytes(6);
  const clockseq = (bytes(1)[0] * 256 + bytes(1)[0]) % 0x4000;
  const nsecs = (bytes(2)[0] * 39) % 10000;
  const opts = {node, clockseq, msecs, nsecs};
  const a = same(
    'v1',
    js.v1(opts),
    uuid.v1({...opts, node: Uint8Array.from(node)}),
  );
  const b = same(
    'v6',
    js.v6(opts),
    uuid.v6({...opts, node: Uint8Array.from(node)}),
  );
  v16.push(
    `(${arr(node)}, ${clockseq}, ${msecs}, ${nsecs}, ${str(a)}, ${str(b)})`,
  );
}

// v1 / v6 with only some options: node and clockseq default to random bytes
// 10-15 and 8-9, nsecs to 0
const v16r = [];
for (let i = 0; i < 80; i++) {
  const random = bytes(16);
  const msecs = Number(
    BigInt('0x' + Buffer.from(bytes(6)).toString('hex')) % 4102444800000n,
  );
  const nsecs = i % 3 === 0 ? undefined : (bytes(2)[0] * 39) % 10000;
  const clockseq =
    i % 4 === 0 ? (bytes(1)[0] * 256 + bytes(1)[0]) % 0x4000 : undefined;
  const opts = {random, msecs, nsecs, clockseq};
  const theirs = {...opts, random: Uint8Array.from(random)};
  const a = same('v1 partial', js.v1(opts), uuid.v1(theirs));
  const b = same('v6 partial', js.v6(opts), uuid.v6(theirs));
  const opt = v => (v === undefined ? 'None' : `Some(${v})`);
  v16r.push(
    `(${arr(random)}, ${msecs}, ${opt(nsecs)}, ${opt(clockseq)}, ${str(a)}, ${str(b)})`,
  );
}

// validate / version
const samples = [
  js.NIL,
  js.MAX,
  js.DNS,
  '6BA7B810-9DAD-11D1-80B4-00C04FD430C8',
  'not a uuid',
  '',
  '6ba7b810-9dad-11d1-80b4-00c04fd430c',
  '6ba7b810-9dad-11d1-80b4-00c04fd430c88',
  '6ba7b8109dad-11d1-80b4-00c04fd430c8-',
  '6ba7b810-9dad-01d1-80b4-00c04fd430c8',
  '6ba7b810-9dad-91d1-80b4-00c04fd430c8',
  '6ba7b810-9dad-11d1-c0b4-00c04fd430c8',
  '6ba7b810-9dad-11d1-70b4-00c04fd430c8',
  'g ba7b810-9dad-11d1-80b4-00c04fd430c8',
  '017f22e2-79b0-7cc3-98c4-dc0c0c07398f',
  '1ec9414c-232a-6b00-b3c8-9e6bdeced846',
  '00000000-0000-0000-0000-000000000001',
  'ffffffff-ffff-ffff-ffff-fffffffffffe',
];
const validate = samples.map(
  s => `(${str(s)}, ${js.validate(s) ? `Some(${js.version(s)})` : 'None'})`,
);

const out = `// Generated by rust/scripts/gen-js-vectors.js from the JS package. Do not edit.
#![allow(clippy::all)]

pub const V4: &[([u8; 16], &str)] = &[\n    ${v4.join(',\n    ')},\n];

pub const V35: &[(&str, &str, &str, &str)] = &[\n    ${v35.join(',\n    ')},\n];

pub const V7: &[(u64, Option<u32>, [u8; 16], &str)] = &[\n    ${v7.join(',\n    ')},\n];

pub const V1_V6: &[([u8; 6], u16, u64, u32, &str, &str)] = &[\n    ${v16.join(',\n    ')},\n];

pub const V1_V6_RANDOM: &[([u8; 16], u64, Option<u32>, Option<u16>, &str, &str)] = &[\n    ${v16r.join(',\n    ')},\n];

pub const VALIDATE: &[(&str, Option<u8>)] = &[\n    ${validate.join(',\n    ')},\n];
`;
// Optional output path (scripts/publish.sh compares a fresh copy)
const file =
  process.argv[2] ||
  path.join(__dirname, '../react-native-uuid/tests/js_vectors.rs');
fs.writeFileSync(file, out);
execFileSync('rustfmt', ['--edition', '2024', file]);
console.log(
  `v4 ${v4.length}, v3/v5 ${v35.length}, v7 ${v7.length}, v1/v6 ${v16.length}, v1/v6 partial ${v16r.length}, validate ${validate.length}`,
);
