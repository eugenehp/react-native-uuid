// React Native: Rust through a JSI host object (synchronous calls). Needs the
// New Architecture.
import type {Backend} from './api.js';
import {createExports} from './exports.js';
import NativeRNUUIDRust from './NativeRNUUIDRust.js';

declare global {
  var __RNUUIDRust: Backend | undefined;
}

let installed: Backend | undefined;

const backend = (): Backend => {
  if (!installed) {
    if (!globalThis.__RNUUIDRust) {
      if (!NativeRNUUIDRust) {
        throw new Error(
          '@react-native-uuid/rust: native module RNUUIDRust not found. ' +
            'It needs the New Architecture; rebuild the app after installing ' +
            '(pod install on iOS).',
        );
      }
      NativeRNUUIDRust.install();
    }
    installed = globalThis.__RNUUIDRust;
    if (!installed) {
      throw new Error(
        '@react-native-uuid/rust: JSI bindings failed to install',
      );
    }
  }
  return installed;
};

/** Install the JSI bindings now (otherwise done on first use). */
const init = (): Promise<void> => {
  backend();
  return Promise.resolve();
};

const api = createExports(backend, 'jsi', init);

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
