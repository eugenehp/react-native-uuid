import {byteToHex} from './utils.js';
import {validate} from './validate.js';

// Char codes of each byte's two hex digits. Typed arrays return undefined for
// out-of-range or non-integer indexes, so invalid bytes become '\0' and fail
// validation in stringify()
const HEX_HI = new Uint8Array(256);
const HEX_LO = new Uint8Array(256);
for (let i = 0; i < 256; i++) {
  HEX_HI[i] = byteToHex[i].charCodeAt(0);
  HEX_LO[i] = byteToHex[i].charCodeAt(1);
}

// Position in the UUID string of each byte's first hex digit
const POSITIONS = [0, 2, 4, 6, 9, 11, 14, 16, 19, 21, 24, 26, 28, 30, 32, 34];

// Reused char code buffer, dashes pre-filled. One String.fromCharCode call
// builds a flat string several times faster than concatenating 20 pieces
const chars: number[] = new Array(36).fill(0x2d);

/**
 * Convert 16 bytes to a UUID string without validating it.
 * @internal
 */
export const unsafeStringify = (
  arr: ArrayLike<number>,
  offset: number = 0,
): string => {
  for (let i = 0; i < 16; i++) {
    const byte = arr[offset + i];
    const pos = POSITIONS[i];
    chars[pos] = HEX_HI[byte];
    chars[pos + 1] = HEX_LO[byte];
  }
  return String.fromCharCode.apply(null, chars);
};

/**
 * Convert 16 UUID bytes into a UUID string.
 *
 * @param offset - Index in `arr` to start reading from.
 * @throws TypeError if the bytes don't form a valid UUID (e.g. values outside
 * 0-255, or invalid version/variant bits).
 */
export const stringify = (
  arr: ArrayLike<number>,
  offset: number = 0,
): string => {
  const uuid = unsafeStringify(arr, offset);

  // Consistency check for valid UUID.  If this throws, it's likely due to one
  // of the following:
  // - One or more input array values don't map to a hex octet (leading to
  // "undefined" in the uuid)
  // - Invalid input values for the RFC `version` or `variant` fields
  if (!validate(uuid)) {
    throw TypeError('Stringified UUID is invalid');
  }

  return uuid;
};
