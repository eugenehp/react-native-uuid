import {v1} from '../v1';
import {v6} from '../v6';
import {validate} from '../validate';
import {version} from '../version';

describe('v1', () => {
  describe('Basic generation', () => {
    it('should generate a valid v1 UUID', () => {
      const uuid = v1();
      expect(typeof uuid).toBe('string');
      expect(validate(uuid)).toBe(true);
      expect(version(uuid)).toBe(1);
    });

    it('should generate different UUIDs on subsequent calls', () => {
      const uuid1 = v1();
      // Add small delay to ensure different timestamp
      const uuid2 = v1();
      expect(uuid1).not.toBe(uuid2);
    });

    it('should generate multiple valid v1 UUIDs', () => {
      for (let i = 0; i < 10; i++) {
        const uuid = v1();
        expect(validate(uuid)).toBe(true);
        expect(version(uuid)).toBe(1);
        expect(typeof uuid).toBe('string');
      }
    });
  });

  describe('With options', () => {
    it('should use provided node ID', () => {
      const node = [0x01, 0x02, 0x03, 0x04, 0x05, 0x06];
      const uuid1 = v1({node});
      const uuid2 = v1({node});
      // Both should be valid
      expect(validate(uuid1)).toBe(true);
      expect(validate(uuid2)).toBe(true);
      // Node ID is in the last 12 characters (3 segments)
      expect(uuid1.slice(-12)).toBe(uuid2.slice(-12));
    });

    it('should use provided clockseq', () => {
      const node = [0x01, 0x02, 0x03, 0x04, 0x05, 0x06];
      const clockseq = 0x1234;
      const uuid = v1({node, clockseq});
      expect(validate(uuid)).toBe(true);
      expect(version(uuid)).toBe(1);
    });

    it('should use provided random bytes', () => {
      const node = [0x01, 0x02, 0x03, 0x04, 0x05, 0x06];
      const random = [
        0x01, 0x02, 0x03, 0x04, 0x05, 0x06, 0x07, 0x08, 0x09, 0x0a, 0x0b, 0x0c,
        0x0d, 0x0e, 0x0f, 0x10,
      ];
      const uuid = v1({node, random});
      expect(validate(uuid)).toBe(true);
    });

    it('should take clockseq and node from random bytes 8-15', () => {
      const random = Array.from({length: 16}, (_, i) => i * 16);
      // clockseq = 0x8090 & 0x3fff, node = a0 (| multicast bit) b0 c0 d0 e0 f0
      expect(v1({msecs: 0, random})).toBe(
        '13814000-1dd2-11b2-8090-a1b0c0d0e0f0',
      );
    });

    it('should throw if fewer than 16 random bytes are given', () => {
      expect(() => v1({random: [1, 2, 3]})).toThrow(
        'Random bytes length must be >= 16',
      );
    });

    it('should use provided timestamp values', () => {
      const node = [0x01, 0x02, 0x03, 0x04, 0x05, 0x06];
      const msecs = Date.now();
      const nsecs = 0;
      const uuid = v1({node, msecs, nsecs});
      expect(validate(uuid)).toBe(true);
      expect(version(uuid)).toBe(1);
    });
  });

  describe('With buffer', () => {
    it('should write v1 UUID to provided buffer', () => {
      const buf = new Uint8Array(16);
      const result = v1({}, buf);
      expect(result).toEqual(buf);
      expect(buf.some(b => b !== 0)).toBe(true); // Should have non-zero bytes
    });

    it('should write v1 UUID to buffer with offset', () => {
      const buf = new Uint8Array(32);
      const offset = 8;
      v1({}, buf, offset);
      // First 8 bytes should be 0
      expect(buf.slice(0, 8).every(b => b === 0)).toBe(true);
      // Bytes at offset should have data
      expect(buf.slice(offset, offset + 16).some(b => b !== 0)).toBe(true);
    });

    it('should return the buffer', () => {
      const buf = new Uint8Array(16);
      const result = v1({}, buf);
      expect(result).toBe(buf);
    });

    it('should allow reading buffer content as valid UUID', () => {
      const {stringify} = require('../stringify');
      const buf = new Uint8Array(16);
      v1({}, buf);
      const uuid = stringify(buf);
      expect(validate(uuid)).toBe(true);
      expect(version(uuid)).toBe(1);
    });
  });

  describe('Node ID format', () => {
    it('should accept custom node ID array', () => {
      const nodeIds = [
        [0x00, 0x00, 0x00, 0x00, 0x00, 0x00],
        [0xff, 0xff, 0xff, 0xff, 0xff, 0xff],
        [0x01, 0x23, 0x45, 0x67, 0x89, 0xab],
      ];

      for (const node of nodeIds) {
        const uuid = v1({node});
        expect(validate(uuid)).toBe(true);
        expect(version(uuid)).toBe(1);
      }
    });
  });

  describe('Format validation', () => {
    it('should follow UUID format specification', () => {
      const uuidRegex =
        /^[0-9a-f]{8}-[0-9a-f]{4}-1[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
      for (let i = 0; i < 10; i++) {
        const uuid = v1();
        expect(uuid).toMatch(uuidRegex);
      }
    });

    it('should have version 1 in correct position', () => {
      const uuid = v1();
      // Version is 3rd character of 3rd segment (position 14)
      expect(uuid.charAt(14)).toBe('1');
    });

    it('should have correct variant bits', () => {
      const uuid = v1();
      // Variant is first character of 4th segment (position 19)
      const variantChar = uuid.charAt(19).toLowerCase();
      expect(['8', '9', 'a', 'b']).toContain(variantChar);
    });
  });

  describe('Deterministic with same options', () => {
    it('should generate valid v1 UUIDs with identical fixed options', () => {
      const options = {
        node: [0x01, 0x02, 0x03, 0x04, 0x05, 0x06],
        msecs: 1000000000000,
        nsecs: 0,
        clockseq: 0x1234,
      };

      const uuid1 = v1(options);
      const uuid2 = v1(options);

      // Both should be valid v1 UUIDs with the same node ID
      expect(validate(uuid1)).toBe(true);
      expect(validate(uuid2)).toBe(true);
      expect(version(uuid1)).toBe(1);
      expect(version(uuid2)).toBe(1);
      // Node ID should be the same (last 12 characters)
      expect(uuid1.slice(-12)).toBe(uuid2.slice(-12));
    });
  });

  // Reference values from the uuid npm package
  describe('Option handling (parity with uuid)', () => {
    const options = {
      node: [0x01, 0x23, 0x45, 0x67, 0x89, 0xab],
      clockseq: 0x1234,
      msecs: new Date('2011-11-01').getTime(),
      nsecs: 5678,
    };

    it('should produce the reference UUID for fixed options', () => {
      expect(v1(options)).toBe('710b962e-041c-11e1-9234-0123456789ab');
    });

    it('should honor clockseq: 0', () => {
      expect(v1({...options, clockseq: 0})).toBe(
        '710b962e-041c-11e1-8000-0123456789ab',
      );
    });

    it('should honor nsecs: 0', () => {
      expect(v1({...options, nsecs: 0})).toBe(
        '710b8000-041c-11e1-9234-0123456789ab',
      );
    });

    it('should honor msecs: 0', () => {
      expect(v1({...options, msecs: 0, nsecs: 0})).toBe(
        '13814000-1dd2-11b2-9234-0123456789ab',
      );
    });

    it('should not throw after many calls without options', () => {
      expect(() => {
        for (let i = 0; i < 20000; i++) {
          v1();
        }
      }).not.toThrow();
    });
  });

  describe('Sequence without options', () => {
    afterEach(() => {
      jest.restoreAllMocks();
    });

    it('should not be changed by calls with options', () => {
      // Calls with options in the past used to reset the shared state, so the
      // next v1() in the same millisecond repeated the previous UUID
      const now = jest.spyOn(Date, 'now').mockReturnValue(1700000000000);
      const a = v1();
      v1({msecs: 1645557742000});
      v6({msecs: 1645557742000});
      const b = v1();
      expect(b).not.toBe(a);
      now.mockRestore();
    });

    it('should stay unique past 10,000 UUIDs in one millisecond', () => {
      jest.spyOn(Date, 'now').mockReturnValue(1700000000001);
      const ids = Array.from({length: 25000}, () => v1());
      expect(new Set(ids).size).toBe(25000);
      // A new node ID is picked after each 10,000
      expect(new Set(ids.map(id => id.slice(24))).size).toBeGreaterThan(1);
    });

    it('should pick a new node ID when the clock goes back', () => {
      const now = jest.spyOn(Date, 'now').mockReturnValue(1700000000010);
      const a = v1();
      now.mockReturnValue(1700000000005);
      const b = v1();
      expect(b.slice(24)).not.toBe(a.slice(24));
    });

    it('should keep the node ID within the sequence', () => {
      const a = v1();
      const b = v1();
      expect(b.slice(24)).toBe(a.slice(24));
      expect(b).not.toBe(a);
    });
  });

  it('should not limit nsecs given in options', () => {
    expect(validate(v1({msecs: 1, nsecs: 10000}))).toBe(true);
  });
});
