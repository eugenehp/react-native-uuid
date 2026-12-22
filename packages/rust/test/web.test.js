// Browser entry (WebAssembly loaded by init()), exercised in Node with bytes.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as js from 'react-native-uuid';
import rust from '../lib/web.js';

test('throws a clear error before init()', () => {
  assert.throws(() => rust.v4(), /call `await init\(\)`/);
});

test('works after init() with the wasm bytes', async () => {
  await rust.init(
    readFileSync(new URL('../wasm/web/rnuuid_bg.wasm', import.meta.url)),
  );
  await rust.init(); // second call reuses the first load
  assert.equal(js.version(rust.v4()), 4);
  assert.equal(js.version(rust.v7()), 7);
  assert.equal(rust.v5('example.com', js.DNS), js.v5('example.com', js.DNS));
  assert.equal(rust.v4Batch(10).length, 10);
});
