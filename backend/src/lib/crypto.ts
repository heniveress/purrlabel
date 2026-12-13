import { createCipheriv, createDecipheriv, randomBytes } from 'node:crypto';

const ALGORITHM = 'aes-256-gcm';
const KEY_HEX_PATTERN = /^[0-9a-f]{64}$/i;
const LEGACY_PREFIX = 'v1:';
const VERSION_PREFIX = 'v2:';
const NONCE_LENGTH = 12;
const TAG_LENGTH = 16;

export function getEncryptionKey(): Buffer {
  const key = process.env.ENCRYPTION_KEY;
  if (!key || !KEY_HEX_PATTERN.test(key)) {
    throw new Error('ENCRYPTION_KEY must be 64 hex characters (32 bytes)');
  }
  return Buffer.from(key, 'hex');
}

export function encrypt(plaintext: string, aad: string): string {
  assertAad(aad);
  const key = getEncryptionKey();
  const nonce = randomBytes(NONCE_LENGTH);
  const cipher = createCipheriv(ALGORITHM, key, nonce, {
    authTagLength: TAG_LENGTH,
  });
  cipher.setAAD(Buffer.from(aad, 'utf8'));
  const ciphertext = Buffer.concat([
    cipher.update(plaintext, 'utf8'),
    cipher.final(),
  ]);
  const tag = cipher.getAuthTag();
  return (
    VERSION_PREFIX + Buffer.concat([nonce, ciphertext, tag]).toString('base64')
  );
}

export function decrypt(payload: string, aad: string): string {
  assertAad(aad);
  if (!payload.startsWith(VERSION_PREFIX)) {
    throw new Error('Unsupported ciphertext version');
  }
  return open(payload.slice(VERSION_PREFIX.length), aad);
}

export function decryptLegacyV1(payload: string): string {
  if (!payload.startsWith(LEGACY_PREFIX)) {
    throw new Error('Unsupported ciphertext version');
  }
  return open(payload.slice(LEGACY_PREFIX.length));
}

function open(encoded: string, aad?: string): string {
  const data = Buffer.from(encoded, 'base64');
  if (data.length < NONCE_LENGTH + TAG_LENGTH) {
    throw new Error('Ciphertext too short');
  }
  const key = getEncryptionKey();
  const nonce = data.subarray(0, NONCE_LENGTH);
  const tag = data.subarray(data.length - TAG_LENGTH);
  const ciphertext = data.subarray(NONCE_LENGTH, data.length - TAG_LENGTH);
  const decipher = createDecipheriv(ALGORITHM, key, nonce, {
    authTagLength: TAG_LENGTH,
  });
  if (aad !== undefined) {
    decipher.setAAD(Buffer.from(aad, 'utf8'));
  }
  decipher.setAuthTag(tag);
  return Buffer.concat([
    decipher.update(ciphertext),
    decipher.final(),
  ]).toString('utf8');
}

function assertAad(aad: string): void {
  if (!aad) {
    throw new Error('AAD must not be empty');
  }
}
