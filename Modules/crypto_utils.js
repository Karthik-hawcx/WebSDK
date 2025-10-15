// SDK/crypto_utils.js - JS port of src/crypto_utils.rs

// --- Hash helpers ---
export async function sha256Hex(str) {
  const bytes = new TextEncoder().encode(str);
  const buf = await crypto.subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(buf)).map(b => b.toString(16).padStart(2, '0')).join('');
}

export async function sha256Bytes(str) {
  const bytes = new TextEncoder().encode(str);
  const buf = await crypto.subtle.digest('SHA-256', bytes);
  return new Uint8Array(buf);
}

// --- AES-GCM ---
export async function encryptAesGcm(plaintextBytes, keyBytes32, ivBytes12) {
  if (!(plaintextBytes instanceof Uint8Array)) throw new Error('plaintext must be Uint8Array');
  if (!(keyBytes32 instanceof Uint8Array) || keyBytes32.length !== 32) throw new Error('key must be 32-byte Uint8Array');
  if (!(ivBytes12 instanceof Uint8Array) || ivBytes12.length !== 12) throw new Error('iv must be 12-byte Uint8Array');
  const key = await crypto.subtle.importKey('raw', keyBytes32, { name: 'AES-GCM' }, false, ['encrypt']);
  const ct = await crypto.subtle.encrypt({ name: 'AES-GCM', iv: ivBytes12 }, key, plaintextBytes);
  return new Uint8Array(ct);
}

export async function decryptAesGcmB64(b64Ciphertext, keyBytes32) {
  const raw = base64ToBytes(b64Ciphertext);
  const NONCE_LEN = 12;
  const TAG_LEN = 16;
  if (raw.length < (NONCE_LEN + TAG_LEN)) throw new Error('Ciphertext too short; expected nonce + ciphertext + tag');
  if (!(keyBytes32 instanceof Uint8Array) || keyBytes32.length !== 32) throw new Error('Key must be 32 bytes (AES-256)');
  const nonce = raw.slice(0, NONCE_LEN);
  const ctAndTag = raw.slice(NONCE_LEN);
  const key = await crypto.subtle.importKey('raw', keyBytes32, { name: 'AES-GCM' }, false, ['decrypt']);
  const pt = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: nonce }, key, ctAndTag);
  return new Uint8Array(pt);
}

// --- BigInt math helpers (gcd, lcm, mod inverse, pow mod) ---
export function parseBigNumber(s) {
  const t = String(s).trim();
  if (!t) throw new Error('Failed to parse number: empty');
  return BigInt(t);
}

export function gcd(a, b) {
  a = a < 0n ? -a : a;
  b = b < 0n ? -b : b;
  if (a === 0n) return b;
  if (b === 0n) return a;
  // binary GCD
  let shift = 0n;
  while (((a | b) & 1n) === 0n) { a >>= 1n; b >>= 1n; shift++; }
  while ((a & 1n) === 0n) a >>= 1n;
  do {
    while ((b & 1n) === 0n) b >>= 1n;
    if (a > b) { const t = a; a = b; b = t; }
    b = b - a;
  } while (b !== 0n);
  return a << shift;
}

export function lcm(a, b) {
  return (a * b) / gcd(a, b);
}

export function modInverse(a, m) {
  // Extended Euclidean Algorithm
  let old_r = a;
  let r = m;
  let old_s = 1n;
  let s = 0n;
  while (r !== 0n) {
    const q = old_r / r;
    const tmp_r = r;
    r = old_r % r;
    old_r = tmp_r;
    const tmp_s = s;
    s = old_s - q * s;
    old_s = tmp_s;
  }
  if (old_r !== 1n && old_r !== -1n) return null;
  let x = old_s % m;
  if (x < 0n) x += m;
  return x;
}

export function powMod(base, exp, mod) {
  if (mod === 1n) return 0n;
  let result = 1n;
  let b = ((base % mod) + mod) % mod;
  let e = exp;
  while (e > 0n) {
    if (e & 1n) result = (result * b) % mod;
    b = (b * b) % mod;
    e >>= 1n;
  }
  return result;
}

export function lFunction(u, n) {
  return (u - 1n) / n;
}

// Port of decrypt_m2 (Paillier-like step)
export function decryptM2(d, c, p, q) {
  const n = p * q;
  const lambda = lcm(p - 1n, q - 1n);
  const nSquared = n * n;
  const x = powMod(c, lambda, nSquared);
  const l_x = lFunction(x, n);
  const mu = modInverse(l_x, n);
  if (mu === null) throw new Error('Failed to compute modular inverse');
  const x_d = powMod(d, lambda, nSquared);
  const l_x_d = lFunction(x_d, n);
  const m = (l_x_d * mu) % n;
  return m;
}

// --- Ed25519 and X25519 helpers (best-effort using WebCrypto) ---
export async function generateEd25519Keypair(extractable = false) {
  return await crypto.subtle.generateKey({ name: 'Ed25519' }, extractable, ['sign', 'verify']);
}

export async function signChallengeEd25519(privateKey, challengeBytes) {
  if (!(challengeBytes instanceof Uint8Array)) throw new Error('challenge must be Uint8Array');
  const sig = await crypto.subtle.sign('Ed25519', privateKey, challengeBytes);
  return new Uint8Array(sig);
}

export async function ecdhSharedKeyX25519(myPrivateKeyRaw32, theirPublicKeyRaw32) {
  // Attempt WebCrypto ECDH with X25519; not universally supported
  const algo = { name: 'X25519' };
  const privateKey = await crypto.subtle.importKey('raw', myPrivateKeyRaw32, algo, false, ['deriveBits']).catch(() => null);
  const publicKey = await crypto.subtle.importKey('raw', theirPublicKeyRaw32, algo, true, [] ).catch(() => null);
  if (!privateKey || !publicKey) throw new Error('X25519 not supported in this environment');
  const bits = await crypto.subtle.deriveBits({ name: 'X25519', public: publicKey }, privateKey, 256);
  // Hash to derive AES key as in Rust
  const hashed = await crypto.subtle.digest('SHA-256', bits);
  return new Uint8Array(hashed);
}

// --- Base64 helpers ---
export function base64ToBytes(b64) {
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}



