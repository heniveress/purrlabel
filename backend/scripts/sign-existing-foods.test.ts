import { generateKeyPairSync } from 'node:crypto';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../src/lib/prisma', () => ({ default: {} }));

import { Prisma } from '../src/generated/prisma/client';
import { SignableFood, signFood } from '../src/lib/food-signing';
import {
  InvalidFoodSignatureError,
  planFoodSignatures,
} from './sign-existing-foods';

const TEST_KEY = generateKeyPairSync('ed25519')
  .privateKey.export({ type: 'pkcs8', format: 'der' })
  .toString('base64');
const originalKey = process.env.SIGNING_PRIVATE_KEY;

function food(id: number, score: string | null = '5'): SignableFood {
  return {
    id,
    score: score === null ? null : new Prisma.Decimal(score),
    score_breakdown: score === null ? null : { summary: `Food ${id}.` },
    analysis_signature: null,
    ingredients: [],
  };
}

function signed(row: SignableFood): SignableFood {
  return { ...row, analysis_signature: signFood(row) };
}

function applyPlan(rows: SignableFood[]): SignableFood[] {
  const { updates } = planFoodSignatures(rows);
  return rows.map((row) => {
    const update = updates.find((u) => u.id === row.id);
    return update
      ? { ...row, analysis_signature: update.analysis_signature }
      : row;
  });
}

beforeEach(() => {
  process.env.SIGNING_PRIVATE_KEY = TEST_KEY;
  vi.spyOn(console, 'warn').mockImplementation(() => {});
});

afterEach(() => {
  vi.restoreAllMocks();
  if (originalKey === undefined) {
    delete process.env.SIGNING_PRIVATE_KEY;
  } else {
    process.env.SIGNING_PRIVATE_KEY = originalKey;
  }
});

describe('planFoodSignatures', () => {
  it('signs foods with a missing signature, including an empty analysis', () => {
    const plan = planFoodSignatures([food(1), food(2, null)]);
    expect(plan.signedMissing).toBe(2);
    expect(plan.alreadyValid).toBe(0);
    expect(plan.updates.map((u) => u.id)).toEqual([1, 2]);
    expect(plan.updates[0].analysis_signature).toBe(signFood(food(1)));
  });

  it('leaves valid signatures unchanged', () => {
    const plan = planFoodSignatures([signed(food(1)), food(2)]);
    expect(plan.alreadyValid).toBe(1);
    expect(plan.updates.map((u) => u.id)).toEqual([2]);
  });

  it('changes nothing on a second run', () => {
    const once = applyPlan([food(1), signed(food(2)), food(3, null)]);
    const plan = planFoodSignatures(once);
    expect(plan.updates).toEqual([]);
    expect(plan.alreadyValid).toBe(3);
  });

  it('aborts on a tampered food and lists only its id', () => {
    const tampered = { ...signed(food(2)), score: new Prisma.Decimal('9.9') };
    expect(() =>
      planFoodSignatures([food(1), tampered, signed(food(3))]),
    ).toThrow(new InvalidFoodSignatureError([2]));
  });

  it('aborts on a signature copied from another food', () => {
    const copied = { ...food(4), analysis_signature: signFood(food(3)) };
    expect(() => planFoodSignatures([copied])).toThrow(
      InvalidFoodSignatureError,
    );
  });

  it('throws when the signing key is missing', () => {
    delete process.env.SIGNING_PRIVATE_KEY;
    expect(() => planFoodSignatures([food(1)])).toThrow(
      'SIGNING_PRIVATE_KEY is not set',
    );
  });
});
