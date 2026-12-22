// Node.js entry (WebAssembly) against the JS package. Run `npm run build` first.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import * as js from 'react-native-uuid';
import rust, * as named from '../lib/node.js';

const vector = (major, version) =>
  new RegExp(
    `^[0-9a-f]{8}-[0-9a-f]{4}-${version}[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$`,
  );

test('generators return valid UUIDs of the right version', () => {
  assert.equal(rust.rustBackend(), 'wasm');
  for (const [fn, v] of [
    [rust.v1, 1],
    [rust.v4, 4],
    [rust.v6, 6],
    [rust.v7, 7],
  ]) {
    const id = fn();
    assert.match(id, vector(0, v));
    assert.equal(js.version(id), v);
  }
});

test('v3/v5 match the JS package for strings and bytes', () => {
  const names = ['', 'hello', 'example.com', 'ünïcödé ✓ 𝄞', 'x'.repeat(5000)];
  for (const ns of [js.DNS, js.URL, js.OID, js.X500, js.v4()]) {
    for (const name of names) {
      assert.equal(rust.v3(name, ns), js.v3(name, ns));
      assert.equal(rust.v5(name, ns), js.v5(name, ns));
      const bytes = new TextEncoder().encode(name);
      assert.equal(rust.v3(bytes, ns), js.v3(bytes, ns));
      assert.equal(rust.v5([...bytes], ns), js.v5([...bytes], ns));
    }
  }
  assert.equal(rust.v5.DNS, js.DNS);
});

test('errors match the JS package', () => {
  assert.throws(() => rust.v5('x', 'not-a-uuid'), TypeError);
  assert.throws(() => rust.version('nope'), TypeError);
  // Lone surrogate: JS package throws URIError
  assert.throws(() => rust.v5('\ud800', js.DNS), URIError);
});

test('options and buffers fall back to the JS implementation', () => {
  const random = Array.from({length: 16}, (_, i) => i * 7);
  assert.equal(rust.v4({random}), js.v4({random}));
  assert.equal(
    rust.v7({msecs: 1645557742000, random}),
    js.v7({msecs: 1645557742000, random}),
  );
  const buf = new Uint8Array(20);
  assert.equal(rust.v4(undefined, buf, 2), buf);
  assert.equal(js.version(js.unparse(buf, 2)), 4);
  assert.equal(rust.v5('a', js.parse(js.DNS)), js.v5('a', js.DNS));
});

test('validate and version agree with the JS package', () => {
  for (const s of [
    js.NIL,
    js.MAX,
    js.DNS,
    js.DNS.toUpperCase(),
    'nope',
    '',
    js.v7(),
    123,
    null,
  ]) {
    assert.equal(rust.validate(s), js.validate(s), String(s));
    if (js.validate(s)) assert.equal(rust.version(s), js.version(s));
  }
});

test('batches', () => {
  const v7s = rust.v7Batch(1000);
  assert.equal(v7s.length, 1000);
  assert.deepEqual([...v7s].sort(), v7s);
  assert.equal(new Set(v7s).size, 1000);
  assert.equal(new Set(rust.v4Batch(1000)).size, 1000);
  assert.deepEqual(rust.v4Batch(0), []);
  assert.throws(() => rust.v4Batch(-1), RangeError);
  assert.throws(() => rust.v4Batch(1.5), RangeError);
});

test('v1 never repeats, even with calls with options in between', () => {
  const ids = new Set();
  for (let i = 0; i < 20000; i++) {
    ids.add(rust.v1());
    rust.v6({msecs: 1645557742000});
    rust.v1({msecs: 1645557742000});
  }
  assert.equal(ids.size, 20000);
});

test('v7 is strictly increasing across single calls', () => {
  const ids = Array.from({length: 5000}, () => rust.v7());
  assert.deepEqual([...ids].sort(), ids);
});

test('named exports match the default export', () => {
  for (const key of Object.keys(rust)) {
    assert.equal(named[key], rust[key], key);
  }
  assert.equal(named.default, rust);
});
