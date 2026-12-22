// Browsers and bundlers: WebAssembly, loaded asynchronously by init().
import initWasm, * as wasm from '../wasm/web/rnuuid.js';
import type {Backend} from './api.js';
import {createExports} from './exports.js';

let ready: Promise<void> | undefined;
let loaded = false;

/**
 * Load the WebAssembly module. Call (and await) once before generating
 * UUIDs. By default `rnuuid_bg.wasm` is fetched next to this file; pass a
 * URL, the bytes, or a compiled module to load it from elsewhere.
 */
const init = (
  wasmSource?: string | URL | BufferSource | WebAssembly.Module,
): Promise<void> =>
  (ready ??= initWasm(
    wasmSource ? {module_or_path: wasmSource} : undefined,
  ).then(() => {
    loaded = true;
  }));

const backend = (): Backend => {
  if (!loaded) {
    throw new Error(
      '@react-native-uuid/rust: call `await init()` before generating UUIDs',
    );
  }
  return wasm;
};

const api = createExports(backend, 'wasm', init);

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
