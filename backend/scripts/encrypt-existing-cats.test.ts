import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../src/lib/prisma', () => ({ default: {} }));

import { decrypt, encrypt } from '../src/lib/crypto';
import {
  ExistingValueDecryptError,
  planCatEncryption,
} from './encrypt-existing-cats';

function tamper(payload: string): string {
  const data = Buffer.from(payload.slice(3), 'base64');
  data[data.length - 1] ^= 0x01;
  return 'v1:' + data.toString('base64');
}

describe('planCatEncryption', () => {
  const originalKey = process.env.ENCRYPTION_KEY;

  beforeEach(() => {
    process.env.ENCRYPTION_KEY = 'a'.repeat(64);
  });

  afterEach(() => {
    process.env.ENCRYPTION_KEY = originalKey;
  });

  it('encrypts plaintext and skips values with real encrypted content', () => {
    const plan = planCatEncryption(
      [{ id: 1, allergies: 'chicken', health_notes: encrypt('kidney') }],
      decrypt,
    );
    expect(plan.updates).toEqual([
      { id: 1, encrypt: ['allergies'], nullify: [] },
    ]);
    expect(plan.fieldsToEncrypt).toBe(1);
  });

  it('skips null values and rows with nothing to change', () => {
    const plan = planCatEncryption(
      [
        { id: 1, allergies: null, health_notes: null },
        { id: 2, allergies: encrypt('a'), health_notes: encrypt('b') },
      ],
      decrypt,
    );
    expect(plan.updates).toEqual([]);
  });

  it('nullifies plaintext empty and whitespace-only values', () => {
    const plan = planCatEncryption(
      [{ id: 3, allergies: '', health_notes: ' \t' }],
      decrypt,
    );
    expect(plan.updates).toEqual([
      { id: 3, encrypt: [], nullify: ['allergies', 'health_notes'] },
    ]);
    expect(plan.plaintextEmptyToNull).toBe(2);
    expect(plan.encryptedEmptyToNull).toBe(0);
  });

  it('nullifies encrypted empty and whitespace-only values with their own count', () => {
    const plan = planCatEncryption(
      [{ id: 4, allergies: encrypt(''), health_notes: encrypt('  ') }],
      decrypt,
    );
    expect(plan.updates).toEqual([
      { id: 4, encrypt: [], nullify: ['allergies', 'health_notes'] },
    ]);
    expect(plan.encryptedEmptyToNull).toBe(2);
    expect(plan.plaintextEmptyToNull).toBe(0);
  });

  it('plans nothing on a second run', () => {
    const after = [
      { id: 1, allergies: encrypt('fish'), health_notes: null },
      { id: 2, allergies: null, health_notes: null },
    ];
    expect(planCatEncryption(after, decrypt).updates).toEqual([]);
  });

  it('aborts on an undecryptable existing value without leaking it', () => {
    const tampered = tamper(encrypt('secret'));
    let caught: unknown;
    try {
      planCatEncryption(
        [{ id: 9, allergies: null, health_notes: tampered }],
        decrypt,
      );
    } catch (err) {
      caught = err;
    }
    expect(caught).toBeInstanceOf(ExistingValueDecryptError);
    const message = (caught as Error).message;
    expect(message).toContain('cat 9');
    expect(message).toContain('health_notes');
    expect(message).not.toContain(tampered);
    expect(message).not.toContain('secret');
  });
});
