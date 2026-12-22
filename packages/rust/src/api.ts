// Shared wrapper: the react-native-uuid API with generation done in Rust.
// Calls the Rust backend can't express (options, output buffers, byte
// namespaces) and all other helpers use the JS package, so behaviour matches.
import * as js from 'react-native-uuid';
import type {GenerateUUID} from 'react-native-uuid';

/** Functions provided by the WebAssembly module or the JSI host object. */
export interface Backend {
  v1(): string;
  v4(): string;
  v6(): string;
  v7(): string;
  v3(name: string, namespace: string): string;
  v5(name: string, namespace: string): string;
  v3Bytes(name: Uint8Array, namespace: string): string;
  v5Bytes(name: Uint8Array, namespace: string): string;
  /** `count` UUIDs concatenated (36 chars each). */
  v4Batch(count: number): string;
  v7Batch(count: number): string;
  validate(uuid: string): boolean;
  version(uuid: string): number;
}

export type BackendName = 'wasm' | 'jsi';

// Errors from Rust are plain Errors; the JS package throws TypeError
const call = <T>(fn: () => T): T => {
  try {
    return fn();
  } catch (e) {
    if (e instanceof Error && e.message === 'Invalid UUID') {
      throw new TypeError('Invalid UUID', {cause: e});
    }
    throw e;
  }
};

// Lone surrogates: the JS package throws URIError, but passing them to Rust
// would silently encode U+FFFD
const wellFormed = (s: string): boolean =>
  typeof (s as {isWellFormed?: () => boolean}).isWellFormed !== 'function' ||
  (s as unknown as {isWellFormed: () => boolean}).isWellFormed();

const checkCount = (count: number) => {
  if (!Number.isInteger(count) || count < 0 || count > 0xffffffff) {
    throw new RangeError('count must be an integer from 0 to 2^32 - 1');
  }
};

// Split concatenated UUIDs (36 chars each)
const split = (joined: string): string[] => {
  const out = new Array<string>(joined.length / 36);
  for (let i = 0; i < out.length; i++) {
    out[i] = joined.slice(i * 36, i * 36 + 36);
  }
  return out;
};

export const createApi = (backend: () => Backend, name: BackendName) => {
  const v35 = (version: 3 | 5, fallback: GenerateUUID): GenerateUUID => {
    function generate<T extends js.UUIDBuffer>(
      value: string | ArrayLike<number>,
      namespace: string | ArrayLike<number>,
      buf?: T,
      offset?: number,
    ): string | T {
      if (buf === undefined && typeof namespace === 'string') {
        const b = backend();
        if (typeof value === 'string') {
          if (wellFormed(value)) {
            return call(() =>
              version === 3 ? b.v3(value, namespace) : b.v5(value, namespace),
            );
          }
        } else {
          const bytes = Uint8Array.from(value);
          return call(() =>
            version === 3
              ? b.v3Bytes(bytes, namespace)
              : b.v5Bytes(bytes, namespace),
          );
        }
      }
      return fallback(value, namespace, buf as T, offset);
    }
    return Object.assign(generate as GenerateUUID, {DNS: js.DNS, URL: js.URL});
  };

  const v1 = ((options?: js.V1Options, buf?: js.UUIDBuffer, offset?: number) =>
    options || buf
      ? js.v1(options, buf as js.UUIDBuffer, offset)
      : call(() => backend().v1())) as typeof js.v1;
  const v4 = ((options?: js.V4Options, buf?: js.UUIDBuffer, offset?: number) =>
    options || buf
      ? js.v4(options, buf as js.UUIDBuffer, offset)
      : backend().v4()) as typeof js.v4;
  const v6 = ((options?: js.V6Options, buf?: js.UUIDBuffer, offset?: number) =>
    options || buf
      ? js.v6(options, buf as js.UUIDBuffer, offset)
      : call(() => backend().v6())) as typeof js.v6;
  const v7 = ((options?: js.V7Options, buf?: js.UUIDBuffer, offset?: number) =>
    options || buf
      ? js.v7(options, buf as js.UUIDBuffer, offset)
      : backend().v7()) as typeof js.v7;
  const v3 = v35(3, js.v3);
  const v5 = v35(5, js.v5);

  /** `count` random UUIDs from one call into Rust. */
  const v4Batch = (count: number): string[] => {
    checkCount(count);
    return split(backend().v4Batch(count));
  };
  /** `count` strictly increasing v7 UUIDs from one call into Rust. */
  const v7Batch = (count: number): string[] => {
    checkCount(count);
    return split(backend().v7Batch(count));
  };

  const validate = (uuid: unknown): uuid is string =>
    typeof uuid === 'string' && backend().validate(uuid);
  const version = (uuid: string): number => call(() => backend().version(uuid));

  /** Which Rust backend this entry uses. */
  const rustBackend = (): BackendName => name;

  return {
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
  };
};

export type RustApi = ReturnType<typeof createApi>;
