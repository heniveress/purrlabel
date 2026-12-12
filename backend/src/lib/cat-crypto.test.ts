import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { encrypt } from './crypto';
import {
  CatFieldDecryptError,
  decryptCatFields,
  encryptCatFields,
} from './cat-crypto';

const TEST_KEY = 'a'.repeat(64);
const OTHER_KEY = 'b'.repeat(64);

function flipByte(payload: string, index: number): string {
  const data = Buffer.from(payload.slice(3), 'base64');
  data[index] ^= 0x01;
  return 'v1:' + data.toString('base64');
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

  describe('encryptCatFields', () => {
    it('encrypts both string fields', () => {
      const out = encryptCatFields({
        allergies: 'chicken',
        health_notes: 'kidney issues',
      });
      expect(out.allergies).toMatch(/^v1:/);
      expect(out.health_notes).toMatch(/^v1:/);
      expect(out.allergies).not.toContain('chicken');
    });

    it('leaves null untouched', () => {
      const out = encryptCatFields({ allergies: null, health_notes: null });
      expect(out).toEqual({ allergies: null, health_notes: null });
    });

    it('leaves undefined untouched and does not add keys', () => {
      const out = encryptCatFields({ name: 'Mia' } as {
        name: string;
        allergies?: string;
      });
      expect('allergies' in out).toBe(false);
      expect('health_notes' in out).toBe(false);
    });

    it('stores an empty string as null', () => {
      const out = encryptCatFields({ allergies: '', health_notes: '' });
      expect(out).toEqual({ allergies: null, health_notes: null });
    });

    it('stores whitespace-only strings as null', () => {
      const out = encryptCatFields({ allergies: '   ', health_notes: '\t\n' });
      expect(out).toEqual({ allergies: null, health_notes: null });
    });

    it('does not mutate the input when converting to null', () => {
      const input = { allergies: '', health_notes: '  ' };
      encryptCatFields(input);
      expect(input).toEqual({ allergies: '', health_notes: '  ' });
    });

    it('encrypts surrounding whitespace without trimming', () => {
      const enc = encryptCatFields({ id: 1, allergies: '  fish  ' });
      expect(enc.allergies).toMatch(/^v1:/);
      expect(decryptCatFields(enc).allergies).toBe('  fish  ');
    });

    it('does not touch other fields or mutate the input', () => {
      const input = { name: 'Mia', allergies: 'fish' };
      const out = encryptCatFields(input);
      expect(out.name).toBe('Mia');
      expect(input.allergies).toBe('fish');
    });

    it('encrypts input that already looks encrypted', () => {
      const once = encryptCatFields({ allergies: 'fish' });
      const twice = encryptCatFields(once);
      expect(twice.allergies).not.toBe(once.allergies);
      expect(decryptCatFields(decryptCatFields(twice)).allergies).toBe('fish');
    });
  });

  describe('decryptCatFields', () => {
    it('round trips both fields', () => {
      const enc = encryptCatFields({
        id: 1,
        allergies: 'chicken',
        health_notes: 'Sensitive stomach',
      });
      expect(decryptCatFields(enc)).toEqual({
        id: 1,
        allergies: 'chicken',
        health_notes: 'Sensitive stomach',
      });
    });

    it('decrypts a legacy encrypted empty string', () => {
      const enc = { id: 1, allergies: encrypt('') };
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
      const enc = encryptCatFields({ id: 7, health_notes: 'secret note' });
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

    it('fails closed on legacy plaintext without the version prefix', () => {
      vi.spyOn(console, 'warn').mockImplementation(() => {});
      expect(() => decryptCatFields({ id: 2, allergies: 'chicken' })).toThrow(
        CatFieldDecryptError,
      );
    });

    it('fails closed with the wrong key', () => {
      vi.spyOn(console, 'warn').mockImplementation(() => {});
      const enc = encryptCatFields({ id: 3, allergies: 'fish' });
      process.env.ENCRYPTION_KEY = OTHER_KEY;
      expect(() => decryptCatFields(enc)).toThrow(CatFieldDecryptError);
    });

    it('uses a generic error message without data', () => {
      vi.spyOn(console, 'warn').mockImplementation(() => {});
      try {
        decryptCatFields({ id: 4, allergies: 'v1:AAAA' });
        expect.unreachable();
      } catch (err) {
        expect((err as Error).message).toBe('Failed to decrypt cat data');
      }
    });
  });
});
