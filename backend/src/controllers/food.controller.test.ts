import type { NextFunction, Request, Response } from 'express';
import { generateKeyPairSync } from 'crypto';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const db = vi.hoisted(() => ({
  brand: { upsert: vi.fn() },
  food: {
    findUnique: vi.fn(),
    findUniqueOrThrow: vi.fn(),
    upsert: vi.fn(),
    update: vi.fn(),
  },
  foodVariant: { upsert: vi.fn() },
  ingredient: { upsert: vi.fn() },
  foodIngredient: { upsert: vi.fn() },
  tag: { upsert: vi.fn() },
  foodTag: { upsert: vi.fn() },
  scanHistory: { create: vi.fn() },
  $transaction: vi.fn(),
}));

vi.mock('../lib/prisma', () => ({ default: db }));

import { Prisma } from '../generated/prisma/client';
import { attachSignatureStatus, signFood } from '../lib/food-signing';
import { createFood, getFoodById } from './food.controller';

type Handler = (
  req: Request,
  res: Response,
  next: NextFunction,
) => Promise<void>;

async function call(handler: Handler, req: Partial<Request>) {
  const res = { status: vi.fn(), json: vi.fn(), send: vi.fn() };
  res.status.mockReturnValue(res);
  const next = vi.fn();
  await handler(
    { userId: 1, params: {}, body: {}, ...req } as unknown as Request,
    res as unknown as Response,
    next as unknown as NextFunction,
  );
  return { res, next };
}

function storedFood(score: string) {
  return {
    id: 3,
    name: 'Pate',
    type: 'WET_COMPLETE',
    score: new Prisma.Decimal(score),
    score_breakdown: { summary: 'Mostly filler.' },
    kcal_per_100g: new Prisma.Decimal('80'),
    ingredients_raw: 'corn, chicken',
    created_at: new Date('2026-01-01'),
    added_by_user_id: 1,
    brand: { id: 1, name: 'Brand' },
    variants: [],
    tags: [],
    ingredients: [
      {
        position: 0,
        percentage: null,
        evaluation: 'BAD',
        evaluation_note: 'Filler.',
        ingredient: { id: 9, name: 'Corn' },
      },
    ],
  };
}

const emptyAnalysis = {
  id: 3,
  score: null,
  score_breakdown: null,
  analysis_signature: null,
  ingredients: [],
};

const originalKey = process.env.SIGNING_PRIVATE_KEY;
const TEST_KEY = generateKeyPairSync('ed25519')
  .privateKey.export({ type: 'pkcs8', format: 'der' })
  .toString('base64');

beforeEach(() => {
  process.env.SIGNING_PRIVATE_KEY = TEST_KEY;
  vi.resetAllMocks();
  db.$transaction.mockImplementation((fn: (tx: typeof db) => unknown) =>
    fn(db),
  );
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

describe('getFoodById', () => {
  it('returns an untouched food with signatureValid true and no signature', async () => {
    const food = storedFood('2.5');
    db.food.findUnique.mockResolvedValue({
      ...food,
      analysis_signature: signFood(food),
    });

    const { res } = await call(getFoodById, { params: { id: '3' } });

    const body = res.json.mock.calls[0][0];
    expect(body.signatureValid).toBe(true);
    expect(body).not.toHaveProperty('analysis_signature');
  });

  it('flags a tampered score but still returns the food', async () => {
    const original = storedFood('2.5');
    db.food.findUnique.mockResolvedValue({
      ...storedFood('9.5'),
      analysis_signature: signFood(original),
    });

    const { res } = await call(getFoodById, { params: { id: '3' } });

    const body = res.json.mock.calls[0][0];
    expect(body.signatureValid).toBe(false);
    expect(body.score.toString()).toBe('9.5');
    expect(console.warn).toHaveBeenCalledWith('food_signature_invalid', {
      foodId: 3,
    });
  });
});

describe('createFood', () => {
  const body = {
    brandName: 'Brand',
    foodName: 'Pate',
    foodType: 'WET_COMPLETE',
    ingredientsRaw: 'corn, chicken',
    sizeG: 85,
    price: 5,
    score: 10,
    scoreBreakdown: { summary: 'Perfect food.' },
    ingredients: [
      { name: 'Corn', position: 0, evaluation: 'GOOD', evaluationNote: 'x' },
    ],
  };

  beforeEach(() => {
    db.brand.upsert.mockResolvedValue({ id: 1 });
    db.food.upsert.mockResolvedValue({ id: 3 });
    db.foodVariant.upsert.mockResolvedValue({ id: 4 });
    db.scanHistory.create.mockResolvedValue({ id: 5 });
    db.food.findUniqueOrThrow.mockResolvedValue(emptyAnalysis);
  });

  it('ignores client analysis fields and signs a new food inside the transaction', async () => {
    db.food.findUnique.mockResolvedValue(null);

    const { res } = await call(createFood, { body });

    expect(res.status).toHaveBeenCalledWith(201);
    expect(db.$transaction).toHaveBeenCalledTimes(1);
    const upsertArgs = db.food.upsert.mock.calls[0][0];
    for (const data of [upsertArgs.create, upsertArgs.update]) {
      expect(data).not.toHaveProperty('score');
      expect(data).not.toHaveProperty('score_breakdown');
    }
    expect(db.ingredient.upsert).not.toHaveBeenCalled();
    expect(db.foodIngredient.upsert).not.toHaveBeenCalled();

    const signature = db.food.update.mock.calls[0][0].data.analysis_signature;
    expect(
      attachSignatureStatus({
        ...emptyAnalysis,
        analysis_signature: signature,
      }).signatureValid,
    ).toBe(true);
  });

  it('does not re-sign an existing food', async () => {
    db.food.findUnique.mockResolvedValue({ id: 3 });

    await call(createFood, { body });

    expect(db.food.findUniqueOrThrow).not.toHaveBeenCalled();
    expect(db.food.update).not.toHaveBeenCalled();
  });

  it('passes a signing failure to the error handler', async () => {
    db.food.findUnique.mockResolvedValue(null);
    db.food.findUniqueOrThrow.mockRejectedValue(new Error('db down'));

    const { res, next } = await call(createFood, { body });

    expect(next).toHaveBeenCalledWith(expect.any(Error));
    expect(res.status).not.toHaveBeenCalledWith(201);
  });
});
