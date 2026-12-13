import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { createCipheriv, randomBytes } from 'node:crypto';
import { encrypt, decrypt, decryptLegacyV1, getEncryptionKey } from './crypto';

const TEST_KEY = 'a'.repeat(64);
const OTHER_KEY = 'b'.repeat(64);
const AAD = 'cat:42:allergies';

function flipByte(payload: string, index: number): string {
  const prefix = payload.slice(0, 3);
  const data = Buffer.from(payload.slice(3), 'base64');
  const i = index < 0 ? data.length + index : index;
  data[i] ^= 0x01;
  return prefix + data.toString('base64');
}

function legacyV1(plaintext: string): string {
  const nonce = randomBytes(12);
  const cipher = createCipheriv(
    'aes-256-gcm',
    Buffer.from(TEST_KEY, 'hex'),
    nonce,
    { authTagLength: 16 },
  );
  const ciphertext = Buffer.concat([
    cipher.update(plaintext, 'utf8'),
    cipher.final(),
  ]);
  return (
    'v1:' +
    Buffer.concat([nonce, ciphertext, cipher.getAuthTag()]).toString('base64')
  );
}

describe('crypto', () => {
  const originalKey = process.env.ENCRYPTION_KEY;

  beforeEach(() => {
    process.env.ENCRYPTION_KEY = TEST_KEY;
  });

  afterEach(() => {
    process.env.ENCRYPTION_KEY = originalKey;
  });

  describe('getEncryptionKey', () => {
    it('returns a 32 byte buffer', () => {
      expect(getEncryptionKey().length).toBe(32);
    });

    it('throws when the key is missing', () => {
      delete process.env.ENCRYPTION_KEY;
      expect(() => getEncryptionKey()).toThrow();
    });

    it('throws when the key is not 64 hex characters', () => {
      process.env.ENCRYPTION_KEY = 'xyz';
      expect(() => getEncryptionKey()).toThrow();
    });
  });

  describe('encrypt and decrypt', () => {
    it('round trips plaintext', () => {
      expect(decrypt(encrypt('chicken allergy', AAD), AAD)).toBe(
        'chicken allergy',
      );
    });

    it('round trips unicode and empty strings', () => {
      expect(decrypt(encrypt('árvíztűrő tükörfúrógép', AAD), AAD)).toBe(
        'árvíztűrő tükörfúrógép',
      );
      expect(decrypt(encrypt('', AAD), AAD)).toBe('');
    });

    it('adds the v2 prefix', () => {
      expect(encrypt('x', AAD).startsWith('v2:')).toBe(true);
    });

    it('produces different ciphertext for the same plaintext', () => {
      expect(encrypt('same', AAD)).not.toBe(encrypt('same', AAD));
    });

    it('does not contain the plaintext or the aad', () => {
      const payload = encrypt('kidney disease', AAD);
      expect(payload).not.toContain('kidney');
      expect(payload).not.toContain('cat:42');
    });
  });

  describe('decrypt failures', () => {
    it('rejects a modified ciphertext', () => {
      expect(() =>
        decrypt(flipByte(encrypt('secret', AAD), 12), AAD),
      ).toThrow();
    });

    it('rejects a modified tag', () => {
      expect(() =>
        decrypt(flipByte(encrypt('secret', AAD), -1), AAD),
      ).toThrow();
    });

    it('rejects a modified nonce', () => {
      expect(() => decrypt(flipByte(encrypt('secret', AAD), 0), AAD)).toThrow();
    });

    it('rejects decryption with a different key', () => {
      const payload = encrypt('secret', AAD);
      process.env.ENCRYPTION_KEY = OTHER_KEY;
      expect(() => decrypt(payload, AAD)).toThrow();
    });

    it('rejects a value moved to another cat', () => {
      expect(() =>
        decrypt(encrypt('secret', 'cat:42:allergies'), 'cat:7:allergies'),
      ).toThrow();
    });

    it('rejects a value moved to another field', () => {
      expect(() =>
        decrypt(encrypt('secret', 'cat:42:allergies'), 'cat:42:health_notes'),
      ).toThrow();
    });

    it('rejects an empty aad', () => {
      expect(() => encrypt('secret', '')).toThrow('AAD must not be empty');
      expect(() => decrypt(encrypt('secret', AAD), '')).toThrow(
        'AAD must not be empty',
      );
    });

    it('rejects a missing version prefix', () => {
      expect(() => decrypt(encrypt('secret', AAD).slice(3), AAD)).toThrow(
        'Unsupported ciphertext version',
      );
    });

    it('rejects a legacy v1 value', () => {
      expect(() => decrypt(legacyV1('secret'), AAD)).toThrow(
        'Unsupported ciphertext version',
      );
    });

    it('rejects a too short payload', () => {
      expect(() => decrypt('v2:AAAA', AAD)).toThrow('Ciphertext too short');
    });
  });

  describe('decryptLegacyV1', () => {
    it('decrypts a v1 value', () => {
      expect(decryptLegacyV1(legacyV1('old value'))).toBe('old value');
    });

    it('rejects a v2 value', () => {
      expect(() => decryptLegacyV1(encrypt('secret', AAD))).toThrow(
        'Unsupported ciphertext version',
      );
    });

    it('rejects a modified v1 value', () => {
      expect(() => decryptLegacyV1(flipByte(legacyV1('secret'), 12))).toThrow();
    });
  });
});
