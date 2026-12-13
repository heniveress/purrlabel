import { generateKeyPairSync } from 'crypto';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Prisma } from '../generated/prisma/client';
import {
  attachSignatureStatus,
  buildFoodSignaturePayload,
  isStoredSignatureValid,
  resignFood,
  SignableFood,
  signFood,
} from './food-signing';

const TEST_KEY = generateKeyPairSync('ed25519')
  .privateKey.export({ type: 'pkcs8', format: 'der' })
  .toString('base64');
const originalKey = process.env.SIGNING_PRIVATE_KEY;

const D = (value: string) => new Prisma.Decimal(value);

function storedFood(overrides: Partial<SignableFood> = {}): SignableFood {
  return {
    id: 7,
    score: D('8.5'),
    score_breakdown: {
      summary: 'Mostly named meat.',
      longTermWarning: null,
      ingredientSplittingDetected: false,
    },
    analysis_signature: null,
    ingredients: [
      {
        position: 0,
        percentage: D('54'),
        evaluation: 'GOOD',
        evaluation_note: 'Named meat.',
        ingredient: { name: 'Chicken' },
      },
      {
        position: 1,
        percentage: null,
        evaluation: 'BAD',
        evaluation_note: 'Plant protein.',
        ingredient: { name: 'Pea protein' },
      },
    ],
    ...overrides,
  };
}

function signed(overrides: Partial<SignableFood> = {}): SignableFood {
  const food = storedFood(overrides);
  return { ...food, analysis_signature: signFood(food) };
}

let warn: ReturnType<typeof vi.spyOn>;

beforeEach(() => {
  process.env.SIGNING_PRIVATE_KEY = TEST_KEY;
  warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
});

afterEach(() => {
  vi.restoreAllMocks();
  if (originalKey === undefined) {
    delete process.env.SIGNING_PRIVATE_KEY;
  } else {
    process.env.SIGNING_PRIVATE_KEY = originalKey;
  }
});

describe('buildFoodSignaturePayload', () => {
  it('converts Decimals to strings and keeps nulls', () => {
    const payload = buildFoodSignaturePayload(storedFood());
    expect(payload).toEqual({
      foodId: 7,
      score: '8.5',
      score_breakdown: storedFood().score_breakdown,
      ingredients: [
        {
          name: 'Chicken',
          position: 0,
          percentage: '54',
          rating: 'GOOD',
          note: 'Named meat.',
        },
        {
          name: 'Pea protein',
          position: 1,
          percentage: null,
          rating: 'BAD',
          note: 'Plant protein.',
        },
      ],
    });
  });

  it('keeps a null score', () => {
    expect(buildFoodSignaturePayload(storedFood({ score: null })).score).toBe(
      null,
    );
  });

  it('throws when a Decimal field holds a plain number', () => {
    const food = storedFood({ score: 8.5 as unknown as Prisma.Decimal });
    expect(() => buildFoodSignaturePayload(food)).toThrow(
      'Expected a Prisma Decimal or null',
    );
  });

  it('throws when an ingredient percentage holds a plain number', () => {
    const food = storedFood();
    food.ingredients[0].percentage = 54 as unknown as Prisma.Decimal;
    expect(() => buildFoodSignaturePayload(food)).toThrow(
      'Expected a Prisma Decimal or null',
    );
  });

  it('sorts ingredients by position, then by name', () => {
    const food = storedFood();
    food.ingredients = [
      { ...food.ingredients[1], position: 2 },
      { ...food.ingredients[0], position: 1, ingredient: { name: 'Zinc' } },
      { ...food.ingredients[0], position: 1, ingredient: { name: 'Beef' } },
    ];
    const names = buildFoodSignaturePayload(food).ingredients.map(
      (i) => i.name,
    );
    expect(names).toEqual(['Beef', 'Zinc', 'Pea protein']);
  });

  it('does not include kcal_per_100g', () => {
    const food = { ...storedFood(), kcal_per_100g: D('95') };
    expect(buildFoodSignaturePayload(food)).not.toHaveProperty('kcal_per_100g');
  });
});

describe('signFood', () => {
  it('produces a v1 signature', () => {
    expect(signFood(storedFood())).toMatch(/^v1:/);
  });

  it('is independent of ingredient input order', () => {
    const food = storedFood();
    const reversed = { ...food, ingredients: [...food.ingredients].reverse() };
    expect(signFood(reversed)).toBe(signFood(food));
  });

  it('is independent of score_breakdown key order', () => {
    const reordered = storedFood({
      score_breakdown: {
        ingredientSplittingDetected: false,
        longTermWarning: null,
        summary: 'Mostly named meat.',
      },
    });
    expect(signFood(reordered)).toBe(signFood(storedFood()));
  });

  it('throws when the signing key is missing', () => {
    delete process.env.SIGNING_PRIVATE_KEY;
    expect(() => signFood(storedFood())).toThrow(
      'SIGNING_PRIVATE_KEY is not set',
    );
  });
});

describe('attachSignatureStatus', () => {
  it('marks an untouched food as valid and removes the signature', () => {
    const result = attachSignatureStatus(signed());
    expect(result.signatureValid).toBe(true);
    expect(result).not.toHaveProperty('analysis_signature');
    expect(warn).not.toHaveBeenCalled();
  });

  it('keeps the other fields of the food', () => {
    const food = { ...signed(), name: 'Pate', kcal_per_100g: D('95') };
    const result = attachSignatureStatus(food);
    expect(result.name).toBe('Pate');
    expect(result.score?.toString()).toBe('8.5');
  });

  it('stays valid when an unsigned field such as kcal changes', () => {
    const food = { ...signed(), kcal_per_100g: D('999') };
    expect(attachSignatureStatus(food).signatureValid).toBe(true);
  });

  it('treats a null signature as invalid and logs only the food id', () => {
    const result = attachSignatureStatus(storedFood());
    expect(result.signatureValid).toBe(false);
    expect(warn).toHaveBeenCalledWith('food_signature_invalid', { foodId: 7 });
  });

  it('detects a tampered score', () => {
    const food = { ...signed(), score: D('9.9') };
    expect(attachSignatureStatus(food).signatureValid).toBe(false);
    expect(warn).toHaveBeenCalledWith('food_signature_invalid', { foodId: 7 });
  });

  it('detects a tampered ingredient rating', () => {
    const food = signed();
    food.ingredients[1].evaluation = 'GOOD';
    expect(attachSignatureStatus(food).signatureValid).toBe(false);
  });

  it('detects a tampered ingredient note', () => {
    const food = signed();
    food.ingredients[1].evaluation_note = 'Great protein.';
    expect(attachSignatureStatus(food).signatureValid).toBe(false);
  });

  it('detects a removed ingredient', () => {
    const food = signed();
    food.ingredients = food.ingredients.slice(0, 1);
    expect(attachSignatureStatus(food).signatureValid).toBe(false);
  });

  it('detects a tampered score_breakdown', () => {
    const food = signed();
    food.score_breakdown = { summary: 'Excellent.' };
    expect(attachSignatureStatus(food).signatureValid).toBe(false);
  });

  it('rejects a valid signature copied to another food', () => {
    const copied = { ...signed(), id: 8 };
    expect(attachSignatureStatus(copied).signatureValid).toBe(false);
    expect(warn).toHaveBeenCalledWith('food_signature_invalid', { foodId: 8 });
  });

  it('rejects a signature made with another key', () => {
    const food = signed();
    process.env.SIGNING_PRIVATE_KEY = generateKeyPairSync('ed25519')
      .privateKey.export({ type: 'pkcs8', format: 'der' })
      .toString('base64');
    expect(attachSignatureStatus(food).signatureValid).toBe(false);
  });

  it('throws when the signing key is missing', () => {
    const food = signed();
    delete process.env.SIGNING_PRIVATE_KEY;
    expect(() => attachSignatureStatus(food)).toThrow(
      'SIGNING_PRIVATE_KEY is not set',
    );
  });
});

function fakeTx(row: SignableFood) {
  return {
    food: {
      findUniqueOrThrow: vi.fn().mockResolvedValue(row),
      update: vi.fn().mockResolvedValue({}),
    },
  };
}

const asTx = (tx: ReturnType<typeof fakeTx>) =>
  tx as unknown as Prisma.TransactionClient;

describe('resignFood', () => {
  it('signs the food as re-read through the transaction client', async () => {
    const reread = storedFood();
    const tx = fakeTx(reread);

    const signature = await resignFood(asTx(tx), 7, {
      rewroteAll: true,
      verifiedBefore: false,
    });

    expect(tx.food.findUniqueOrThrow).toHaveBeenCalledWith(
      expect.objectContaining({ where: { id: 7 } }),
    );
    expect(tx.food.update).toHaveBeenCalledWith({
      where: { id: 7 },
      data: { analysis_signature: signature },
    });
    expect(
      attachSignatureStatus({ ...reread, analysis_signature: signature! })
        .signatureValid,
    ).toBe(true);
  });

  it('signs when the stored signature was verified before the write', async () => {
    const tx = fakeTx(storedFood());
    const signature = await resignFood(asTx(tx), 7, {
      rewroteAll: false,
      verifiedBefore: true,
    });
    expect(signature).toMatch(/^v1:/);
    expect(tx.food.update).toHaveBeenCalledTimes(1);
  });

  it('refuses to sign when neither rule holds, writes nothing and logs only the food id', async () => {
    const tx = fakeTx(storedFood());

    const signature = await resignFood(asTx(tx), 7, {
      rewroteAll: false,
      verifiedBefore: false,
    });

    expect(signature).toBeNull();
    expect(tx.food.findUniqueOrThrow).not.toHaveBeenCalled();
    expect(tx.food.update).not.toHaveBeenCalled();
    expect(warn).toHaveBeenCalledWith('food_signature_resign_refused', {
      foodId: 7,
    });
  });
});

describe('isStoredSignatureValid', () => {
  it('returns true for an untouched signed food', async () => {
    expect(await isStoredSignatureValid(asTx(fakeTx(signed())), 7)).toBe(true);
    expect(warn).not.toHaveBeenCalled();
  });

  it('returns false and logs for a null signature', async () => {
    expect(await isStoredSignatureValid(asTx(fakeTx(storedFood())), 7)).toBe(
      false,
    );
    expect(warn).toHaveBeenCalledWith('food_signature_invalid', { foodId: 7 });
  });

  it('returns false for a tampered ingredient rating', async () => {
    const food = signed();
    food.ingredients[1].evaluation = 'GOOD';
    expect(await isStoredSignatureValid(asTx(fakeTx(food)), 7)).toBe(false);
  });
});
