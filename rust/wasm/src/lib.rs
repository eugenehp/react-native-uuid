//! WebAssembly bindings for the `react-native-uuid` crate, consumed by the
//! `@react-native-uuid/rust` npm package. Time comes from `Date.now()` and
//! randomness from `crypto.getRandomValues`.

use std::cell::RefCell;

use react_native_uuid::{Error, Uuid, V1Options};
use wasm_bindgen::prelude::*;

// crypto.getRandomValues is a call out to JS; fetching 4 KB at a time
// (256 UUIDs) instead of 16 bytes per UUID is several times faster
const POOL_SIZE: usize = 4096;

struct Pool {
    bytes: [u8; POOL_SIZE],
    pos: usize,
}

thread_local! {
    static POOL: RefCell<Pool> = const {
        RefCell::new(Pool {
            bytes: [0; POOL_SIZE],
            pos: POOL_SIZE,
        })
    };
}

fn js_error(e: Error) -> JsError {
    JsError::new(&e.to_string())
}

fn now() -> u64 {
    js_sys::Date::now() as u64
}

fn random() -> Result<[u8; 16], JsError> {
    POOL.with_borrow_mut(|pool| {
        if pool.pos + 16 > POOL_SIZE {
            getrandom::fill(&mut pool.bytes).map_err(|_| js_error(Error::RandomUnavailable))?;
            pool.pos = 0;
        }
        let range = pool.pos..pool.pos + 16;
        let mut out = [0u8; 16];
        out.copy_from_slice(&pool.bytes[range.clone()]);
        // Don't keep handed-out bytes around
        pool.bytes[range].fill(0);
        pool.pos += 16;
        Ok(out)
    })
}

fn v7_uuid() -> Result<Uuid, JsError> {
    Ok(react_native_uuid::v7_at(now(), &random()?))
}

fn now_options() -> V1Options {
    V1Options {
        msecs: Some(now()),
        ..V1Options::default()
    }
}

/// Time-based (version 1) UUID.
#[wasm_bindgen]
pub fn v1() -> Result<String, JsError> {
    react_native_uuid::v1_with(&now_options())
        .map(|u| u.to_string())
        .map_err(js_error)
}

/// Random (version 4) UUID.
#[wasm_bindgen]
pub fn v4() -> Result<String, JsError> {
    Ok(react_native_uuid::v4_from_random(random()?).to_string())
}

/// Reordered time-based (version 6) UUID.
#[wasm_bindgen]
pub fn v6() -> Result<String, JsError> {
    let options = V1Options {
        random: Some(random()?),
        ..now_options()
    };
    react_native_uuid::v6_with(&options)
        .map(|u| u.to_string())
        .map_err(js_error)
}

/// Unix-time-based (version 7) UUID, monotonic within this module instance.
#[wasm_bindgen]
pub fn v7() -> Result<String, JsError> {
    v7_uuid().map(|u| u.to_string())
}

fn namespace(ns: &str) -> Result<Uuid, JsError> {
    Uuid::parse_str(ns).map_err(js_error)
}

/// Name-based (version 3, MD5) UUID from a string name (UTF-8).
#[wasm_bindgen]
pub fn v3(name: &str, ns: &str) -> Result<String, JsError> {
    Ok(react_native_uuid::v3(&namespace(ns)?, name).to_string())
}

/// Name-based (version 3, MD5) UUID from name bytes.
#[wasm_bindgen(js_name = v3Bytes)]
pub fn v3_bytes(name: &[u8], ns: &str) -> Result<String, JsError> {
    Ok(react_native_uuid::v3(&namespace(ns)?, name).to_string())
}

/// Name-based (version 5, SHA-1) UUID from a string name (UTF-8).
#[wasm_bindgen]
pub fn v5(name: &str, ns: &str) -> Result<String, JsError> {
    Ok(react_native_uuid::v5(&namespace(ns)?, name).to_string())
}

/// Name-based (version 5, SHA-1) UUID from name bytes.
#[wasm_bindgen(js_name = v5Bytes)]
pub fn v5_bytes(name: &[u8], ns: &str) -> Result<String, JsError> {
    Ok(react_native_uuid::v5(&namespace(ns)?, name).to_string())
}

/// `count` UUIDs concatenated into one string (36 chars each); one string
/// crosses into JS instead of `count`.
fn batch(count: u32, mut next: impl FnMut() -> Result<Uuid, JsError>) -> Result<String, JsError> {
    let mut out = String::with_capacity(count as usize * 36);
    let mut buf = [0u8; 36];
    for _ in 0..count {
        out.push_str(next()?.encode_lower(&mut buf));
    }
    Ok(out)
}

/// `count` random UUIDs, concatenated.
#[wasm_bindgen(js_name = v4Batch)]
pub fn v4_batch(count: u32) -> Result<String, JsError> {
    batch(count, || Ok(react_native_uuid::v4_from_random(random()?)))
}

/// `count` strictly increasing v7 UUIDs, concatenated.
#[wasm_bindgen(js_name = v7Batch)]
pub fn v7_batch(count: u32) -> Result<String, JsError> {
    batch(count, v7_uuid)
}

/// Whether `s` is a valid UUID string.
#[wasm_bindgen]
pub fn validate(s: &str) -> bool {
    react_native_uuid::validate(s)
}

/// Version of a UUID string (1-8, 0 for nil, 15 for max). Throws if invalid.
#[wasm_bindgen]
pub fn version(s: &str) -> Result<u8, JsError> {
    react_native_uuid::version(s).map_err(js_error)
}
