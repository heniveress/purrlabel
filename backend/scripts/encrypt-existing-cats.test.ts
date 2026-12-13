import { createCipheriv, randomBytes } from 'node:crypto';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../src/lib/prisma', () => ({ default: {} }));

import { decrypt, encrypt } from '../src/lib/crypto';
import { catFieldAad } from '../src/lib/cat-crypto';
import {
  CatRow,
  ExistingValueDecryptError,
  planCatMigration,
} from './encrypt-existing-cats';

const TEST_KEY = 'a'.repeat(64);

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

function tamper(payload: string): string {
  const data = Buffer.from(payload.slice(3), 'base64');
  data[data.length - 1] ^= 0x01;
  return payload.slice(0, 3) + data.toString('base64');
}

function applyPlan(rows: CatRow[]): CatRow[] {
  const plan = planCatMigration(rows);
  const byId = new Map(plan.updates.map((u) => [u.id, u.data]));
  return rows.map((row) => ({ ...row, ...byId.get(row.id) }));
}

function catchError(fn: () => unknown): Error {
  try {
    fn();
  } catch (err) {
    return err as Error;
  }
  throw new Error('expected an error');
}

describe('planCatMigration', () => {
  const originalKey = process.env.ENCRYPTION_KEY;

  beforeEach(() => {
    process.env.ENCRYPTION_KEY = TEST_KEY;
  });

  afterEach(() => {
    process.env.ENCRYPTION_KEY = originalKey;
  });

  it('re-encrypts v1 values as v2 bound to the cat id and field', () => {
    const plan = planCatMigration([
      { id: 3, allergies: legacyV1('fish'), health_notes: legacyV1('kidney') },
    ]);

    expect(plan.v1ToV2).toBe(2);
    expect(plan.updates).toHaveLength(1);
    const data = plan.updates[0].data;
    expect(data.allergies).toMatch(/^v2:/);
    expect(decrypt(data.allergies as string, 'cat:3:allergies')).toBe('fish');
    expect(decrypt(data.health_notes as string, 'cat:3:health_notes')).toBe(
      'kidney',
    );
  });

  it('encrypts plaintext straight to v2', () => {
    const plan = planCatMigration([
      { id: 4, allergies: 'chicken', health_notes: null },
    ]);

    expect(plan.plaintextToV2).toBe(1);
    expect(plan.v1ToV2).toBe(0);
    const value = plan.updates[0].data.allergies as string;
    expect(value).toMatch(/^v2:/);
    expect(decrypt(value, 'cat:4:allergies')).toBe('chicken');
    expect('health_notes' in plan.updates[0].data).toBe(false);
  });

  it('turns blank v1 and blank plaintext values into null', () => {
    const plan = planCatMigration([
      { id: 5, allergies: legacyV1('  '), health_notes: legacyV1('') },
      { id: 6, allergies: '', health_notes: ' \t' },
    ]);

    expect(plan.emptiedToNull).toBe(4);
    expect(plan.updates).toEqual([
      { id: 5, data: { allergies: null, health_notes: null } },
      { id: 6, data: { allergies: null, health_notes: null } },
    ]);
  });

  it('skips valid v2 values and counts them', () => {
    const plan = planCatMigration([
      {
        id: 7,
        allergies: encrypt('fish', catFieldAad(7, 'allergies')),
        health_notes: null,
      },
    ]);

    expect(plan.alreadyV2).toBe(1);
    expect(plan.updates).toEqual([]);
  });

  it('changes nothing on a second run', () => {
    const rows: CatRow[] = [
      { id: 1, allergies: legacyV1('fish'), health_notes: 'senior' },
      { id: 2, allergies: legacyV1(' '), health_notes: null },
    ];
    const migrated = applyPlan(rows);

    const second = planCatMigration(migrated);
    expect(second.updates).toEqual([]);
    expect(second.alreadyV2).toBe(2);
    expect(second.v1ToV2 + second.plaintextToV2 + second.emptiedToNull).toBe(0);
  });

  it('aborts on an undecryptable v1 value without leaking it', () => {
    const tampered = tamper(legacyV1('secret'));
    const err = catchError(() =>
      planCatMigration([{ id: 9, allergies: null, health_notes: tampered }]),
    );

    expect(err).toBeInstanceOf(ExistingValueDecryptError);
    expect(err.message).toContain('cat 9');
    expect(err.message).toContain('health_notes');
    expect(err.message).not.toContain(tampered);
    expect(err.message).not.toContain('secret');
  });

  it('aborts on a v2 value that belongs to another cat', () => {
    const swapped = encrypt('secret', catFieldAad(42, 'allergies'));
    const err = catchError(() =>
      planCatMigration([{ id: 7, allergies: swapped, health_notes: null }]),
    );

    expect(err).toBeInstanceOf(ExistingValueDecryptError);
    expect(err.message).toContain('cat 7');
    expect(err.message).not.toContain(swapped);
  });

  it('aborts on a v2 value moved to another field', () => {
    const moved = encrypt('secret', catFieldAad(7, 'allergies'));
    expect(() =>
      planCatMigration([{ id: 7, allergies: null, health_notes: moved }]),
    ).toThrow(ExistingValueDecryptError);
  });
});
