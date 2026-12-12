import { createCipheriv, createDecipheriv, randomBytes } from 'node:crypto';

const ALGORITHM = 'aes-256-gcm';
const KEY_HEX_PATTERN = /^[0-9a-f]{64}$/i;
const VERSION_PREFIX = 'v1:';
const NONCE_LENGTH = 12;
const TAG_LENGTH = 16;

export function getEncryptionKey(): Buffer {
  const key = process.env.ENCRYPTION_KEY;
  if (!key || !KEY_HEX_PATTERN.test(key)) {
    throw new Error('ENCRYPTION_KEY must be 64 hex characters (32 bytes)');
  }
  return Buffer.from(key, 'hex');
}

export function encrypt(plaintext: string): string {
  const key = getEncryptionKey();
  const nonce = randomBytes(NONCE_LENGTH);
  const cipher = createCipheriv(ALGORITHM, key, nonce, {
    authTagLength: TAG_LENGTH,
  });
  const ciphertext = Buffer.concat([
    cipher.update(plaintext, 'utf8'),
    cipher.final(),
  ]);
  const tag = cipher.getAuthTag();
  return (
    VERSION_PREFIX + Buffer.concat([nonce, ciphertext, tag]).toString('base64')
  );
}

export function decrypt(payload: string): string {
  if (!payload.startsWith(VERSION_PREFIX)) {
    throw new Error('Unsupported ciphertext version');
  }
  const data = Buffer.from(payload.slice(VERSION_PREFIX.length), 'base64');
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
  decipher.setAuthTag(tag);
  return Buffer.concat([
    decipher.update(ciphertext),
    decipher.final(),
  ]).toString('utf8');
}
