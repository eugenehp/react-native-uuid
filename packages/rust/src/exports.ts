// Builds each entry's exports from a backend: Rust generators plus the rest
// of the react-native-uuid API.
import * as js from 'react-native-uuid';
import {createApi, type Backend, type BackendName} from './api.js';

export const createExports = (
  backend: () => Backend,
  name: BackendName,
  init: () => Promise<void>,
) => {
  const api = createApi(backend, name);
  return {
    ...api,
    init,
    parse: js.parse,
    stringify: js.stringify,
    unparse: js.unparse,
    rng: js.rng,
    randomSource: js.randomSource,
    v1ToV6: js.v1ToV6,
    v6ToV1: js.v6ToV1,
    NIL: js.NIL,
    MAX: js.MAX,
    DNS: js.DNS,
    URL: js.URL,
    OID: js.OID,
    X500: js.X500,
  };
};
