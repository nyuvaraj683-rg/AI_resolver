// Web Crypto utilities for local-first authentication
// Note: Client-side cryptography improves local hygiene but cannot match server-side verification.

const DEFAULT_PBKDF2_ITERATIONS = 600_000;
const SALT_BYTES = 16;
const DERIVED_BITS = 256;

function bytesToBase64(bytes) {
  let binary = '';
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

function base64ToBytes(base64) {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

export function isWebCryptoAvailable() {
  return Boolean(
    typeof window !== 'undefined' &&
      window.crypto &&
      window.crypto.subtle &&
      typeof window.crypto.getRandomValues === 'function'
  );
}

export function generateRandomId(byteLength = 24) {
  if (typeof window !== 'undefined' && window.crypto?.getRandomValues) {
    const buf = new Uint8Array(byteLength);
    window.crypto.getRandomValues(buf);
    return Array.from(buf, (b) => b.toString(16).padStart(2, '0')).join('');
  }
  throw new Error('Secure random generator is unavailable in this browser.');
}

export function generateSalt() {
  const salt = new Uint8Array(SALT_BYTES);
  window.crypto.getRandomValues(salt);
  return bytesToBase64(salt);
}

export async function derivePasswordVerifier(
  password,
  saltBase64,
  iterations = DEFAULT_PBKDF2_ITERATIONS
) {
  if (!isWebCryptoAvailable()) {
    throw new Error('Web Crypto API is required for secure local password verification.');
  }
  const encoder = new TextEncoder();
  const keyMaterial = await window.crypto.subtle.importKey(
    'raw',
    encoder.encode(password),
    { name: 'PBKDF2' },
    false,
    ['deriveBits']
  );

  const saltBytes = base64ToBytes(saltBase64);
  const derivedBits = await window.crypto.subtle.deriveBits(
    {
      name: 'PBKDF2',
      salt: saltBytes,
      iterations,
      hash: 'SHA-256'
    },
    keyMaterial,
    DERIVED_BITS
  );

  return {
    verifier: bytesToBase64(new Uint8Array(derivedBits)),
    algorithm: 'PBKDF2-SHA-256',
    iterations
  };
}

export async function hashNewPassword(password) {
  const salt = generateSalt();
  const derived = await derivePasswordVerifier(password, salt, DEFAULT_PBKDF2_ITERATIONS);
  return {
    passwordSalt: salt,
    passwordVerifier: derived.verifier,
    passwordAlgorithm: derived.algorithm,
    passwordIterations: derived.iterations
  };
}

// Constant-time string/byte comparison for equal-length verifiers
export function constantTimeEqual(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string') return false;
  const bytesA = new TextEncoder().encode(a);
  const bytesB = new TextEncoder().encode(b);
  const maxLen = Math.max(bytesA.length, bytesB.length);
  let diff = bytesA.length ^ bytesB.length;
  for (let i = 0; i < maxLen; i += 1) {
    const va = i < bytesA.length ? bytesA[i] : 0;
    const vb = i < bytesB.length ? bytesB[i] : 0;
    diff |= va ^ vb;
  }
  return diff === 0;
}
