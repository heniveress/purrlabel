import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import argon2 from 'argon2';
import bcrypt from 'bcrypt';
import {
  detectHashType,
  getPepper,
  hashPassword,
  verifyPassword,
} from './password';

const PEPPER_A = 'a'.repeat(64);
const PEPPER_B = 'b'.repeat(64);

beforeEach(() => {
  vi.stubEnv('PEPPER', PEPPER_A);
});

afterEach(() => {
  vi.unstubAllEnvs();
});

describe('getPepper', () => {
  it('returns 32 bytes for a valid pepper', () => {
    expect(getPepper()).toHaveLength(32);
  });

  it.each(['', 'abc', 'z'.repeat(64), 'a'.repeat(63)])(
    'throws for invalid value %j',
    (value) => {
      vi.stubEnv('PEPPER', value);
      expect(() => getPepper()).toThrow('PEPPER is missing or invalid');
    },
  );

  it('does not put the configured value in the error message', () => {
    expect.assertions(1);
    const badValue = 'g'.repeat(64);
    vi.stubEnv('PEPPER', badValue);
    try {
      getPepper();
    } catch (err) {
      expect((err as Error).message).not.toContain(badValue);
    }
  });
});

describe('detectHashType', () => {
  it('recognises the supported formats', () => {
    expect(detectHashType('$argon2id$v=19$m=65536,t=3,p=1$abc$def')).toBe(
      'argon2id',
    );
    expect(detectHashType('$2a$10$abc')).toBe('bcrypt');
    expect(detectHashType('$2b$10$abc')).toBe('bcrypt');
    expect(detectHashType('$2y$10$abc')).toBe('bcrypt');
    expect(detectHashType('plaintext')).toBe('unknown');
    expect(detectHashType('')).toBe('unknown');
  });
});

describe('argon2id hashing', () => {
  it('produces an argon2id hash with the configured parameters', async () => {
    const hash = await hashPassword('correct horse');
    expect(hash.startsWith('$argon2id$')).toBe(true);
    expect(hash).toContain('m=65536,t=3,p=1');
  });

  it('uses a new salt every time', async () => {
    const first = await hashPassword('same password');
    const second = await hashPassword('same password');
    expect(first).not.toBe(second);
  });

  it('accepts the right password and rejects a wrong one', async () => {
    const hash = await hashPassword('correct horse');
    expect(await verifyPassword('correct horse', hash)).toEqual({
      valid: true,
      needsRehash: false,
    });
    expect(await verifyPassword('wrong horse', hash)).toEqual({
      valid: false,
      needsRehash: false,
    });
  });

  it('rejects the right password when the pepper is different', async () => {
    const hash = await hashPassword('correct horse');
    vi.stubEnv('PEPPER', PEPPER_B);
    expect((await verifyPassword('correct horse', hash)).valid).toBe(false);
  });

  it('asks for a rehash when the hash used weaker parameters', async () => {
    const weak = await argon2.hash('correct horse', {
      type: argon2.argon2id,
      memoryCost: 8192,
      timeCost: 2,
      parallelism: 1,
      secret: getPepper(),
    });
    expect(await verifyPassword('correct horse', weak)).toEqual({
      valid: true,
      needsRehash: true,
    });
  });
});

describe('legacy bcrypt hashes', () => {
  it('accepts the right password and asks for a rehash', async () => {
    const legacy = await bcrypt.hash('old password', 4);
    expect(await verifyPassword('old password', legacy)).toEqual({
      valid: true,
      needsRehash: true,
    });
  });

  it('rejects a wrong password without asking for a rehash', async () => {
    const legacy = await bcrypt.hash('old password', 4);
    expect(await verifyPassword('wrong', legacy)).toEqual({
      valid: false,
      needsRehash: false,
    });
  });
});

describe('malformed hashes', () => {
  it.each(['', 'plaintext', '$argon2id$garbage', '$2b$10$short'])(
    'rejects %j without throwing',
    async (hash) => {
      await expect(verifyPassword('anything', hash)).resolves.toEqual({
        valid: false,
        needsRehash: false,
      });
    },
  );
});
