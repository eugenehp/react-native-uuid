// Node.js: WebAssembly, loaded synchronously. init() is optional.
import {createRequire} from 'node:module';
import type {Backend} from './api.js';
import {createExports} from './exports.js';

const require = createRequire(import.meta.url);
const wasm = require('../wasm/node/rnuuid.js') as Backend;

/** No-op on Node.js (the module loads synchronously); kept for parity. */
const init = (): Promise<void> => Promise.resolve();

const api = createExports(() => wasm, 'wasm', init);

export const {
  v1,
  v3,
  v4,
  v5,
  v6,
  v7,
  v4Batch,
  v7Batch,
  validate,
  version,
  rustBackend,
  parse,
  stringify,
  unparse,
  rng,
  randomSource,
  v1ToV6,
  v6ToV1,
  NIL,
  MAX,
  DNS,
  URL,
  OID,
  X500,
} = api;
export {init};
export default api;
