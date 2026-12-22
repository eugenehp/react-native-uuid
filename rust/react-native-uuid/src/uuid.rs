use core::fmt;
use core::str::FromStr;

use crate::Error;

const HEX: &[u8; 16] = b"0123456789abcdef";

// Index in the 36-char string of each byte's first hex digit
const POSITIONS: [usize; 16] = [0, 2, 4, 6, 9, 11, 14, 16, 19, 21, 24, 26, 28, 30, 32, 34];

/// A UUID: 16 bytes, displayed as lowercase hyphenated hex
/// (`xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx`).
#[derive(Clone, Copy, PartialEq, Eq, PartialOrd, Ord, Hash, Default)]
pub struct Uuid([u8; 16]);

impl Uuid {
    /// The nil UUID, all zeros.
    pub const NIL: Uuid = Uuid([0; 16]);
    /// The max UUID, all ones.
    pub const MAX: Uuid = Uuid([0xff; 16]);
    /// `6ba7b810-9dad-11d1-80b4-00c04fd430c8`, namespace for DNS names.
    pub const NAMESPACE_DNS: Uuid = Uuid::namespace(0x10);
    /// `6ba7b811-9dad-11d1-80b4-00c04fd430c8`, namespace for URLs.
    pub const NAMESPACE_URL: Uuid = Uuid::namespace(0x11);
    /// `6ba7b812-9dad-11d1-80b4-00c04fd430c8`, namespace for ISO OIDs.
    pub const NAMESPACE_OID: Uuid = Uuid::namespace(0x12);
    /// `6ba7b814-9dad-11d1-80b4-00c04fd430c8`, namespace for X.500 DNs.
    pub const NAMESPACE_X500: Uuid = Uuid::namespace(0x14);

    const fn namespace(b3: u8) -> Uuid {
        Uuid([
            0x6b, 0xa7, 0xb8, b3, 0x9d, 0xad, 0x11, 0xd1, 0x80, 0xb4, 0x00, 0xc0, 0x4f, 0xd4, 0x30,
            0xc8,
        ])
    }

    /// Wrap 16 bytes. Any bytes are accepted; see [`Uuid::is_valid`].
    pub const fn from_bytes(bytes: [u8; 16]) -> Uuid {
        Uuid(bytes)
    }

    /// The 16 bytes.
    pub const fn as_bytes(&self) -> &[u8; 16] {
        &self.0
    }

    /// The 16 bytes, by value.
    pub const fn into_bytes(self) -> [u8; 16] {
        self.0
    }

    /// Parse a hyphenated UUID string (case-insensitive).
    ///
    /// Only accepts UUIDs that [`validate`](crate::validate) accepts: versions
    /// 1-8 with the RFC variant, the nil UUID, or the max UUID.
    pub fn parse_str(s: &str) -> Result<Uuid, Error> {
        let s = s.as_bytes();
        if s.len() != 36 {
            return Err(Error::InvalidUuid);
        }
        let mut bytes = [0u8; 16];
        for (i, &pos) in POSITIONS.iter().enumerate() {
            let hi = hex_value(s[pos]).ok_or(Error::InvalidUuid)?;
            let lo = hex_value(s[pos + 1]).ok_or(Error::InvalidUuid)?;
            bytes[i] = (hi << 4) | lo;
        }
        if s[8] != b'-' || s[13] != b'-' || s[18] != b'-' || s[23] != b'-' {
            return Err(Error::InvalidUuid);
        }
        let uuid = Uuid(bytes);
        if uuid.is_valid() {
            Ok(uuid)
        } else {
            Err(Error::InvalidUuid)
        }
    }

    /// Whether this is an RFC 9562 UUID: versions 1-8 with the RFC variant
    /// (`10xx`), the nil UUID, or the max UUID.
    pub const fn is_valid(&self) -> bool {
        let version = self.0[6] >> 4;
        let variant_ok = self.0[8] & 0xc0 == 0x80;
        (version >= 1 && version <= 8 && variant_ok) || self.is_nil() || self.is_max()
    }

    /// Whether this is the nil UUID.
    pub const fn is_nil(&self) -> bool {
        let mut i = 0;
        while i < 16 {
            if self.0[i] != 0 {
                return false;
            }
            i += 1;
        }
        true
    }

    /// Whether this is the max UUID.
    pub const fn is_max(&self) -> bool {
        let mut i = 0;
        while i < 16 {
            if self.0[i] != 0xff {
                return false;
            }
            i += 1;
        }
        true
    }

    /// The version nibble: 1-8, `0` for the nil UUID, `15` for the max UUID.
    pub const fn version(&self) -> u8 {
        self.0[6] >> 4
    }

    /// Write the lowercase hyphenated form into `buf` and return it as a `&str`.
    pub fn encode_lower<'a>(&self, buf: &'a mut [u8; 36]) -> &'a str {
        buf.fill(b'-');
        for (i, &pos) in POSITIONS.iter().enumerate() {
            buf[pos] = HEX[(self.0[i] >> 4) as usize];
            buf[pos + 1] = HEX[(self.0[i] & 0x0f) as usize];
        }
        // Only ASCII hex digits and '-' were written
        core::str::from_utf8(buf).expect("ASCII")
    }

    /// Reorder a v1 UUID's fields into v6 layout (same timestamp, clock
    /// sequence and node). Other bytes are not checked, like `v1ToV6()` in JS.
    pub const fn to_v6(&self) -> Uuid {
        let b = &self.0;
        Uuid([
            ((b[6] & 0x0f) << 4) | ((b[7] >> 4) & 0x0f),
            ((b[7] & 0x0f) << 4) | ((b[4] & 0xf0) >> 4),
            ((b[4] & 0x0f) << 4) | ((b[5] & 0xf0) >> 4),
            ((b[5] & 0x0f) << 4) | ((b[0] & 0xf0) >> 4),
            ((b[0] & 0x0f) << 4) | ((b[1] & 0xf0) >> 4),
            ((b[1] & 0x0f) << 4) | ((b[2] & 0xf0) >> 4),
            0x60 | (b[2] & 0x0f),
            b[3],
            b[8],
            b[9],
            b[10],
            b[11],
            b[12],
            b[13],
            b[14],
            b[15],
        ])
    }

    /// Reorder a v6 UUID's fields into v1 layout. The inverse of [`Uuid::to_v6`].
    pub const fn to_v1(&self) -> Uuid {
        let b = &self.0;
        Uuid([
            ((b[3] & 0x0f) << 4) | ((b[4] >> 4) & 0x0f),
            ((b[4] & 0x0f) << 4) | ((b[5] & 0xf0) >> 4),
            ((b[5] & 0x0f) << 4) | (b[6] & 0x0f),
            b[7],
            ((b[1] & 0x0f) << 4) | ((b[2] & 0xf0) >> 4),
            ((b[2] & 0x0f) << 4) | ((b[3] & 0xf0) >> 4),
            0x10 | ((b[0] & 0xf0) >> 4),
            ((b[0] & 0x0f) << 4) | ((b[1] & 0xf0) >> 4),
            b[8],
            b[9],
            b[10],
            b[11],
            b[12],
            b[13],
            b[14],
            b[15],
        ])
    }
}

const fn hex_value(c: u8) -> Option<u8> {
    match c {
        b'0'..=b'9' => Some(c - b'0'),
        b'a'..=b'f' => Some(c - b'a' + 10),
        b'A'..=b'F' => Some(c - b'A' + 10),
        _ => None,
    }
}

impl fmt::Display for Uuid {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        let mut buf = [0u8; 36];
        f.write_str(self.encode_lower(&mut buf))
    }
}

impl fmt::Debug for Uuid {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        fmt::Display::fmt(self, f)
    }
}

impl FromStr for Uuid {
    type Err = Error;

    fn from_str(s: &str) -> Result<Uuid, Error> {
        Uuid::parse_str(s)
    }
}

impl From<[u8; 16]> for Uuid {
    fn from(bytes: [u8; 16]) -> Uuid {
        Uuid(bytes)
    }
}

impl From<Uuid> for [u8; 16] {
    fn from(uuid: Uuid) -> [u8; 16] {
        uuid.0
    }
}

impl AsRef<[u8]> for Uuid {
    fn as_ref(&self) -> &[u8] {
        &self.0
    }
}
