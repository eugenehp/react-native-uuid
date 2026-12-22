// React Native entry point: registers the bundled native random source
// (iOS SecRandomCopyBytes, Android SecureRandom) before exporting the API.
import './nativeRandom.js';

// Named re-exports only: `export *` and `export {default}` make tsc inline
// interop helpers into the CommonJS build. Keep in sync with ./index.ts.
export type {
  GenerateUUID,
  V1Options,
  V4Options,
  V6Options,
  V7Options,
  UUIDBuffer,
} from './index.js';

export {
  parse,
  stringify,
  unparse,
  validate,
  version,
  rng,
  randomSource,
  v1,
  v3,
  v4,
  v5,
  v6,
  v7,
  v1ToV6,
  v6ToV1,
  NIL,
  MAX,
  DNS,
  URL,
  OID,
  X500,
  uuid,
  uuid as default,
} from './index.js';
