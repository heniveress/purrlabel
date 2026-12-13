import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createCipheriv, randomBytes } from 'node:crypto';
import { encrypt } from './crypto';
import {
  CatFieldDecryptError,
  catFieldAad,
  decryptCatFields,
  encryptCatFields,
} from './cat-crypto';

const TEST_KEY = 'a'.repeat(64);
const OTHER_KEY = 'b'.repeat(64);

function flipByte(payload: string, index: number): string {
  const data = Buffer.from(payload.slice(3), 'base64');
  data[index] ^= 0x01;
  return payload.slice(0, 3) + data.toString('base64');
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

describe('cat-crypto', () => {
  const originalKey = process.env.ENCRYPTION_KEY;

  beforeEach(() => {
    process.env.ENCRYPTION_KEY = TEST_KEY;
  });

  afterEach(() => {
    process.env.ENCRYPTION_KEY = originalKey;
    vi.restoreAllMocks();
  });

  describe('catFieldAad', () => {
    it('builds cat:<id>:<field>', () => {
      expect(catFieldAad(42, 'allergies')).toBe('cat:42:allergies');
      expect(catFieldAad(7, 'health_notes')).toBe('cat:7:health_notes');
    });

    it('rejects ids that are not positive integers', () => {
      expect(() => catFieldAad(NaN, 'allergies')).toThrow();
      expect(() => catFieldAad(0, 'allergies')).toThrow();
      expect(() => catFieldAad(-1, 'allergies')).toThrow();
      expect(() => catFieldAad(1.5, 'allergies')).toThrow();
    });
  });

  describe('encryptCatFields', () => {
    it('encrypts both string fields as v2', () => {
      const out = encryptCatFields(
        { allergies: 'chicken', health_notes: 'kidney issues' },
        1,
      );
      expect(out.allergies).toMatch(/^v2:/);
      expect(out.health_notes).toMatch(/^v2:/);
      expect(out.allergies).not.toContain('chicken');
    });

    it('leaves null untouched', () => {
      const out = encryptCatFields({ allergies: null, health_notes: null }, 1);
      expect(out).toEqual({ allergies: null, health_notes: null });
    });

    it('leaves undefined untouched and does not add keys', () => {
      const out = encryptCatFields(
        { name: 'Mia' } as { name: string; allergies?: string },
        1,
      );
      expect('allergies' in out).toBe(false);
      expect('health_notes' in out).toBe(false);
    });

    it('stores an empty string as null', () => {
      const out = encryptCatFields({ allergies: '', health_notes: '' }, 1);
      expect(out).toEqual({ allergies: null, health_notes: null });
    });

    it('stores whitespace-only strings as null', () => {
      const out = encryptCatFields(
        { allergies: '   ', health_notes: '\t\n' },
        1,
      );
      expect(out).toEqual({ allergies: null, health_notes: null });
    });

    it('does not mutate the input when converting to null', () => {
      const input = { allergies: '', health_notes: '  ' };
      encryptCatFields(input, 1);
      expect(input).toEqual({ allergies: '', health_notes: '  ' });
    });

    it('encrypts surrounding whitespace without trimming', () => {
      const enc = encryptCatFields({ id: 1, allergies: '  fish  ' }, 1);
      expect(enc.allergies).toMatch(/^v2:/);
      expect(decryptCatFields(enc).allergies).toBe('  fish  ');
    });

    it('does not touch other fields or mutate the input', () => {
      const input = { name: 'Mia', allergies: 'fish' };
      const out = encryptCatFields(input, 1);
      expect(out.name).toBe('Mia');
      expect(input.allergies).toBe('fish');
    });

    it('encrypts input that already looks encrypted', () => {
      const once = encryptCatFields({ id: 1, allergies: 'fish' }, 1);
      const twice = encryptCatFields(once, 1);
      expect(twice.allergies).not.toBe(once.allergies);
      expect(decryptCatFields(decryptCatFields(twice)).allergies).toBe('fish');
    });

    it('throws on an invalid cat id', () => {
      expect(() => encryptCatFields({ allergies: 'fish' }, NaN)).toThrow();
    });
  });

  describe('decryptCatFields', () => {
    it('round trips both fields', () => {
      const enc = encryptCatFields(
        { id: 1, allergies: 'chicken', health_notes: 'Sensitive stomach' },
        1,
      );
      expect(decryptCatFields(enc)).toEqual({
        id: 1,
        allergies: 'chicken',
        health_notes: 'Sensitive stomach',
      });
    });

    it('decrypts an encrypted empty string', () => {
      const enc = {
        id: 1,
        allergies: encrypt('', catFieldAad(1, 'allergies')),
      };
      expect(decryptCatFields(enc).allergies).toBe('');
    });

    it('leaves null and undefined untouched', () => {
      expect(
        decryptCatFields({ id: 1, allergies: null, health_notes: null }),
      ).toEqual({ id: 1, allergies: null, health_notes: null });
      const out = decryptCatFields({ id: 1 } as {
        id: number;
        allergies?: string;
      });
      expect('allergies' in out).toBe(false);
    });

    it('fails closed on tampered ciphertext and logs only tag, id and field', () => {
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
      const enc = encryptCatFields({ id: 7, health_notes: 'secret note' }, 7);
      const tampered = flipByte(enc.health_notes as string, 14);

      expect(() => decryptCatFields({ id: 7, health_notes: tampered })).toThrow(
        CatFieldDecryptError,
      );

      expect(warn).toHaveBeenCalledTimes(1);
      expect(warn).toHaveBeenCalledWith('cat_field_decrypt_failed', {
        catId: 7,
        field: 'health_notes',
      });
      const logged = JSON.stringify(warn.mock.calls);
      expect(logged).not.toContain(tampered);
      expect(logged).not.toContain('secret note');
    });

    it('fails closed when a value is moved to another cat', () => {
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
      const fromCat42 = encryptCatFields({ allergies: 'fish' }, 42);

      expect(() =>
        decryptCatFields({ id: 7, allergies: fromCat42.allergies }),
      ).toThrow(CatFieldDecryptError);
      expect(warn).toHaveBeenCalledWith('cat_field_decrypt_failed', {
        catId: 7,
        field: 'allergies',
      });
    });

    it('fails closed when a value is moved to another field', () => {
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
      const enc = encryptCatFields({ allergies: 'fish' }, 42);

      expect(() =>
        decryptCatFields({ id: 42, health_notes: enc.allergies }),
      ).toThrow(CatFieldDecryptError);
      expect(warn).toHaveBeenCalledWith('cat_field_decrypt_failed', {
        catId: 42,
        field: 'health_notes',
      });
    });

    it('fails closed on a legacy v1 value', () => {
      vi.spyOn(console, 'warn').mockImplementation(() => {});
      expect(() =>
        decryptCatFields({ id: 5, allergies: legacyV1('fish') }),
      ).toThrow(CatFieldDecryptError);
    });

    it('fails closed on legacy plaintext without the version prefix', () => {
      vi.spyOn(console, 'warn').mockImplementation(() => {});
      expect(() => decryptCatFields({ id: 2, allergies: 'chicken' })).toThrow(
        CatFieldDecryptError,
      );
    });

    it('fails closed with the wrong key', () => {
      vi.spyOn(console, 'warn').mockImplementation(() => {});
      const enc = encryptCatFields({ id: 3, allergies: 'fish' }, 3);
      process.env.ENCRYPTION_KEY = OTHER_KEY;
      expect(() => decryptCatFields(enc)).toThrow(CatFieldDecryptError);
    });

    it('uses a generic error message without data', () => {
      vi.spyOn(console, 'warn').mockImplementation(() => {});
      try {
        decryptCatFields({ id: 4, allergies: 'v2:AAAA' });
        expect.unreachable();
      } catch (err) {
        expect((err as Error).message).toBe('Failed to decrypt cat data');
      }
    });
  });
});
