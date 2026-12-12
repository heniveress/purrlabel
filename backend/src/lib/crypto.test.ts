import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { encrypt, decrypt, getEncryptionKey } from './crypto';

const TEST_KEY = 'a'.repeat(64);
const OTHER_KEY = 'b'.repeat(64);

function flipByte(payload: string, index: number): string {
  const data = Buffer.from(payload.slice(3), 'base64');
  const i = index < 0 ? data.length + index : index;
  data[i] ^= 0x01;
  return 'v1:' + data.toString('base64');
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
      expect(decrypt(encrypt('chicken allergy'))).toBe('chicken allergy');
    });

    it('round trips unicode and empty strings', () => {
      expect(decrypt(encrypt('árvíztűrő tükörfúrógép'))).toBe(
        'árvíztűrő tükörfúrógép',
      );
      expect(decrypt(encrypt(''))).toBe('');
    });

    it('adds the version prefix', () => {
      expect(encrypt('x').startsWith('v1:')).toBe(true);
    });

    it('produces different ciphertext for the same plaintext', () => {
      expect(encrypt('same')).not.toBe(encrypt('same'));
    });

    it('does not contain the plaintext', () => {
      expect(encrypt('kidney disease')).not.toContain('kidney');
    });
  });

  describe('decrypt failures', () => {
    it('rejects a modified ciphertext', () => {
      expect(() => decrypt(flipByte(encrypt('secret'), 12))).toThrow();
    });

    it('rejects a modified tag', () => {
      expect(() => decrypt(flipByte(encrypt('secret'), -1))).toThrow();
    });

    it('rejects a modified nonce', () => {
      expect(() => decrypt(flipByte(encrypt('secret'), 0))).toThrow();
    });

    it('rejects decryption with a different key', () => {
      const payload = encrypt('secret');
      process.env.ENCRYPTION_KEY = OTHER_KEY;
      expect(() => decrypt(payload)).toThrow();
    });

    it('rejects a missing version prefix', () => {
      expect(() => decrypt(encrypt('secret').slice(3))).toThrow(
        'Unsupported ciphertext version',
      );
    });

    it('rejects a too short payload', () => {
      expect(() => decrypt('v1:AAAA')).toThrow('Ciphertext too short');
    });
  });
});
