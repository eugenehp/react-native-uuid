/* eslint-disable no-bitwise */
import {unsafeStringify} from './stringify.js';
import {rng} from './rng.js';
import {UUIDBuffer, writeBytes} from './utils.js';

/**
 * Options for {@link v1} and {@link v6}. Every field is optional. Calls with
 * options are stateless: they don't use or change the sequence that `v1()`
 * and `v6()` without options keep, like the `uuid` package.
 */
export type V1Options = {
  /** 6-byte node ID. Defaults to random bytes (with the multicast bit set). */
  node?: ArrayLike<number>;
  /** 14-bit clock sequence. Defaults to a random value. */
  clockseq?: number;
  /** Time in milliseconds since the Unix epoch. Defaults to `Date.now()`. */
  msecs?: number;
  /** Extra time in 100-nanosecond units added to `msecs`. Defaults to 0. */
  nsecs?: number;
  /** 16 random bytes for a default `node` and `clockseq`. */
  random?: ArrayLike<number>;
  /** Function returning 16 random bytes, used instead of `random`. */
  rng?: () => ArrayLike<number>;
};

// Sequence for v1() and v6() without options (same algorithm as the `uuid`
// package): within one millisecond nsecs counts up; after 10,000 UUIDs in a
// millisecond, or if the clock goes back, a new random node ID is picked so
// UUIDs stay unique.
type V1State = {
  msecs: number;
  nsecs: number;
  node?: number[];
  clockseq?: number;
};

const state: V1State = {msecs: -Infinity, nsecs: 0};

/** @internal Advance `s` to time `now`; `rnds` seeds a new node if needed. */
export const updateV1State = (
  s: V1State,
  now: number,
  rnds: ArrayLike<number>,
): V1State => {
  if (now === s.msecs) {
    s.nsecs++;
    if (s.nsecs >= 10000) {
      s.node = undefined;
      s.nsecs = 0;
    }
  } else if (now > s.msecs) {
    s.nsecs = 0;
  } else {
    // Clock went back
    s.node = undefined;
  }

  if (!s.node) {
    s.node = [
      rnds[10] | 0x01,
      rnds[11],
      rnds[12],
      rnds[13],
      rnds[14],
      rnds[15],
    ];
    s.clockseq = ((rnds[8] << 8) | rnds[9]) & 0x3fff;
  }
  s.msecs = now;
  return s;
};

/**
 * v1 UUID bytes. Unset fields default to `Date.now()`, 0, and values from
 * `rnds` (bytes 8-9 for clockseq, 10-15 for node).
 */
const v1Bytes = (
  rnds: ArrayLike<number>,
  msecs: number | undefined,
  nsecs: number | undefined,
  clockseq: number | undefined,
  node: ArrayLike<number> | undefined,
): Uint8Array => {
  if (rnds.length < 16) {
    throw new Error('Random bytes length must be >= 16');
  }
  if (msecs === undefined) {
    msecs = Date.now();
  }
  if (nsecs === undefined) {
    nsecs = 0;
  }
  if (clockseq === undefined) {
    clockseq = ((rnds[8] << 8) | rnds[9]) & 0x3fff;
  }
  if (node === undefined) {
    node = [rnds[10] | 0x01, rnds[11], rnds[12], rnds[13], rnds[14], rnds[15]];
  }

  // UUID timestamps count 100ns intervals since the Gregorian epoch
  // (1582-10-15). JS numbers can't hold that exactly, so it is split into the
  // low 32 bits (t) and the high 28 bits (tmh), with the carry from t.
  msecs += 12219292800000;
  const t = (msecs & 0xfffffff) * 10000 + nsecs;
  const tl = t >>> 0;
  const tmh =
    (((msecs / 0x10000000) | 0) * 625 + ((t / 0x100000000) | 0)) & 0xfffffff;

  const b = new Uint8Array(16);
  // time_low
  b[0] = (tl >>> 24) & 0xff;
  b[1] = (tl >>> 16) & 0xff;
  b[2] = (tl >>> 8) & 0xff;
  b[3] = tl & 0xff;
  // time_mid
  b[4] = (tmh >>> 8) & 0xff;
  b[5] = tmh & 0xff;
  // time_high_and_version
  b[6] = ((tmh >>> 24) & 0xf) | 0x10;
  b[7] = (tmh >>> 16) & 0xff;
  // clock_seq_hi_and_reserved (with the RFC variant) and clock_seq_low
  b[8] = (clockseq >>> 8) | 0x80;
  b[9] = clockseq & 0xff;
  // node
  for (let n = 0; n < 6; ++n) {
    b[10 + n] = node[n];
  }
  return b;
};

const hasOptions = (options: V1Options | undefined): options is V1Options =>
  !!options && Object.keys(options).length > 0;

/**
 * v1 UUID bytes for {@link v1} and {@link v6}. With options: stateless.
 * Without: the shared sequence; `forV6` gives each UUID a random node and
 * clock sequence.
 * @internal
 */
export const v1Generate = (
  options: V1Options | undefined,
  forV6: boolean,
): Uint8Array => {
  if (hasOptions(options)) {
    return v1Bytes(
      options.random || (options.rng || rng)(),
      options.msecs,
      options.nsecs,
      options.clockseq,
      options.node,
    );
  }
  const rnds = rng();
  updateV1State(state, Date.now(), rnds);
  return v1Bytes(
    rnds,
    state.msecs,
    state.nsecs,
    forV6 ? undefined : state.clockseq,
    forV6 ? undefined : state.node,
  );
};

/**
 * Generate a time-based (version 1) UUID.
 *
 * Without options, UUIDs from this process are unique: node ID and clock
 * sequence are random per process, and a new random node ID is picked after
 * 10,000 UUIDs in one millisecond or when the clock goes back. Calls with
 * options don't affect that sequence.
 *
 * @param options - Override `node`, `clockseq`, `msecs`, `nsecs`, or the random source.
 * @param buf - If given, the 16 UUID bytes are written here and `buf` is returned.
 * @param offset - Index in `buf` to start writing at.
 * @returns The UUID string, or `buf` when one is passed.
 * @see https://github.com/uuidjs/uuid for API details
 */
export function v1(
  options?: V1Options,
  buf?: undefined,
  offset?: number,
): string;
export function v1<T extends UUIDBuffer>(
  options: V1Options | undefined,
  buf: T,
  offset?: number,
): T;
export function v1<T extends UUIDBuffer>(
  options?: V1Options,
  buf?: T,
  offset?: number,
): string | T {
  const bytes = v1Generate(options, false);
  return buf ? writeBytes(bytes, buf, offset) : unsafeStringify(bytes);
}
