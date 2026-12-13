import argon2 from 'argon2';
import bcrypt from 'bcrypt';

export const ARGON2_OPTIONS = {
  type: argon2.argon2id,
  memoryCost: 65536,
  timeCost: 3,
  parallelism: 1,
} as const;

const PEPPER_PATTERN = /^[0-9a-f]{64}$/i;

export function getPepper(): Buffer {
  const value = process.env.PEPPER;
  if (!value || !PEPPER_PATTERN.test(value)) {
    throw new Error('PEPPER is missing or invalid');
  }
  return Buffer.from(value, 'hex');
}

export type HashType = 'argon2id' | 'bcrypt' | 'unknown';

// decides which hashing algorithm was used based on the hash format
export function detectHashType(hash: string): HashType {
  if (hash.startsWith('$argon2id$')) return 'argon2id';
  if (/^\$2[aby]\$/.test(hash)) return 'bcrypt';
  return 'unknown';
}

export async function hashPassword(password: string): Promise<string> {
  return argon2.hash(password, { ...ARGON2_OPTIONS, secret: getPepper() });
}

export interface VerifyResult {
  valid: boolean;
  needsRehash: boolean;
}

export async function verifyPassword(
  password: string,
  storedHash: string,
): Promise<VerifyResult> {
  try {
    switch (detectHashType(storedHash)) {
      case 'argon2id': {
        const valid = await argon2.verify(storedHash, password, {
          secret: getPepper(),
        });
        if (!valid) return { valid: false, needsRehash: false };
        return {
          valid: true,
          needsRehash: argon2.needsRehash(storedHash, ARGON2_OPTIONS),
        };
      }
      case 'bcrypt': {
        const valid = await bcrypt.compare(password, storedHash);
        return { valid, needsRehash: valid };
      }
      default:
        return { valid: false, needsRehash: false };
    }
  } catch {
    return { valid: false, needsRehash: false };
  }
}
