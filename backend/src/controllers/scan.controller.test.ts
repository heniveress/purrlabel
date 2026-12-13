import type { NextFunction, Request, Response } from 'express';
import { generateKeyPairSync } from 'crypto';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const ai = vi.hoisted(() => ({ create: vi.fn() }));

vi.mock('@anthropic-ai/sdk', () => ({
  default: class {
    messages = { create: ai.create };
  },
}));

const db = vi.hoisted(() => ({
  food: {
    findFirst: vi.fn(),
    findUnique: vi.fn(),
    findUniqueOrThrow: vi.fn(),
    update: vi.fn(),
  },
  ingredient: { upsert: vi.fn() },
  foodIngredient: { count: vi.fn(), upsert: vi.fn(), deleteMany: vi.fn() },
  tag: { upsert: vi.fn() },
  foodTag: { upsert: vi.fn() },
  scanHistory: { findFirst: vi.fn(), create: vi.fn() },
  $transaction: vi.fn(),
}));

vi.mock('../lib/prisma', () => ({ default: db }));

import { Prisma } from '../generated/prisma/client';
import {
  attachSignatureStatus,
  SignableFood,
  signFood,
} from '../lib/food-signing';
import { analyzeFood, scanIngredients } from './scan.controller';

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

type IngredientInput = {
  name: string;
  percentage: number | null;
  evaluation: string;
  note: string;
};

const FOOD_ID = 3;

const aiResult = {
  score: 4,
  summary: 'Mostly plant protein.',
  longTermWarning: null,
  feedingGuideline: null,
  allergyWarning: null,
  priceValueLabel: null,
  ingredientSplittingDetected: true,
  tags: [],
  ingredients: [
    { name: 'Corn', percentage: null, evaluation: 'BAD', note: 'Filler.' },
    { name: 'Chicken', percentage: 4, evaluation: 'OK', note: 'Low amount.' },
  ],
};

const clientBody = {
  score: 10,
  summary: 'Perfect food.',
  ingredients: [
    { name: 'Salmon', percentage: 90, evaluation: 'GOOD', note: 'Great.' },
  ],
};

const scanBody = {
  ocrText: 'corn, chicken 4%',
  foodType: 'DRY_COMPLETE',
  brand: 'Brand',
  foodName: 'Pate',
};

// In-memory stand-in for one Food row and its FoodIngredient rows, so every
// re-read through tx sees exactly what the controller wrote.
const store = {
  score: null as Prisma.Decimal | null,
  breakdown: null as Prisma.JsonValue,
  signature: null as string | null,
  rows: new Map<number, SignableFood['ingredients'][number]>(),
  names: new Map<string, number>(),
};

function stored(): SignableFood {
  return {
    id: FOOD_ID,
    score: store.score,
    score_breakdown: store.breakdown,
    analysis_signature: store.signature,
    ingredients: [...store.rows.values()].map((row) => ({ ...row })),
  };
}

function ingredientId(name: string): number {
  if (!store.names.has(name)) store.names.set(name, store.names.size + 1);
  return store.names.get(name)!;
}

function toDecimal(value: number | null | undefined) {
  return value === null || value === undefined
    ? null
    : new Prisma.Decimal(String(value));
}

function setIngredients(list: IngredientInput[]) {
  store.rows.clear();
  list.forEach((ing, position) =>
    store.rows.set(ingredientId(ing.name), {
      position,
      percentage: toDecimal(ing.percentage),
      evaluation: ing.evaluation,
      evaluation_note: ing.note,
      ingredient: { name: ing.name },
    }),
  );
}

function seedFood(
  score: string | null,
  breakdown: Prisma.JsonValue,
  ingredients: IngredientInput[],
) {
  store.score = score === null ? null : new Prisma.Decimal(score);
  store.breakdown = breakdown;
  setIngredients(ingredients);
  store.signature = signFood(stored());
}

function wireFakeDb() {
  store.score = null;
  store.breakdown = null;
  store.signature = null;
  store.rows.clear();
  store.names.clear();

  db.$transaction.mockImplementation((fn: (tx: typeof db) => unknown) =>
    fn(db),
  );
  db.food.findFirst.mockImplementation(() =>
    Promise.resolve({ id: FOOD_ID, name: 'Pate' }),
  );
  db.food.findUnique.mockResolvedValue({
    ingredients_raw: 'corn, chicken 4%',
    type: 'DRY_COMPLETE',
  });
  db.food.findUniqueOrThrow.mockImplementation(() => Promise.resolve(stored()));
  db.food.update.mockImplementation(({ data }) => {
    if ('score' in data) store.score = toDecimal(data.score);
    if ('score_breakdown' in data) store.breakdown = data.score_breakdown;
    if ('analysis_signature' in data) {
      store.signature = data.analysis_signature;
    }
    return Promise.resolve({ id: FOOD_ID });
  });
  db.ingredient.upsert.mockImplementation(({ create }) =>
    Promise.resolve({ id: ingredientId(create.name), name: create.name }),
  );
  db.foodIngredient.count.mockImplementation(() =>
    Promise.resolve(store.rows.size),
  );
  db.foodIngredient.deleteMany.mockImplementation(() => {
    store.rows.clear();
    return Promise.resolve({ count: 0 });
  });
  db.foodIngredient.upsert.mockImplementation(({ create }) => {
    const name = [...store.names].find(
      ([, id]) => id === create.ingredient_id,
    )![0];
    store.rows.set(create.ingredient_id, {
      position: create.position,
      percentage: toDecimal(create.percentage),
      evaluation: create.evaluation,
      evaluation_note: create.evaluation_note,
      ingredient: { name },
    });
    return Promise.resolve({});
  });
  db.scanHistory.findFirst.mockResolvedValue(null);
  db.scanHistory.create.mockResolvedValue({});
  ai.create.mockResolvedValue({
    content: [{ type: 'text', text: JSON.stringify(aiResult) }],
  });
}

const ingredientNames = () =>
  stored().ingredients.map((row) => row.ingredient.name);

const isValid = (food: SignableFood) =>
  attachSignatureStatus(food).signatureValid;

const originalKey = process.env.SIGNING_PRIVATE_KEY;
const TEST_KEY = generateKeyPairSync('ed25519')
  .privateKey.export({ type: 'pkcs8', format: 'der' })
  .toString('base64');

let warn: ReturnType<typeof vi.spyOn>;
let error: ReturnType<typeof vi.spyOn>;

beforeEach(() => {
  process.env.SIGNING_PRIVATE_KEY = TEST_KEY;
  vi.resetAllMocks();
  warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
  error = vi.spyOn(console, 'error').mockImplementation(() => {});
  wireFakeDb();
});

afterEach(() => {
  vi.restoreAllMocks();
  if (originalKey === undefined) {
    delete process.env.SIGNING_PRIVATE_KEY;
  } else {
    process.env.SIGNING_PRIVATE_KEY = originalKey;
  }
});

const oldAnalysis: IngredientInput[] = [
  { name: 'Corn', percentage: null, evaluation: 'BAD', note: 'Filler.' },
  { name: 'Pea protein', percentage: null, evaluation: 'BAD', note: 'Plant.' },
];

describe('scanIngredients on an existing food', () => {
  it('replaces a tampered analysis from the AI instead of re-signing the tampered rating', async () => {
    seedFood('5', { summary: 'Old.' }, oldAnalysis);
    store.rows.get(ingredientId('Pea protein'))!.evaluation = 'GOOD';
    const tamperedSnapshot = stored();

    const { res } = await call(scanIngredients, { body: scanBody });

    expect(error).not.toHaveBeenCalled();
    expect(res.json.mock.calls[0][0].foodId).toBe(FOOD_ID);
    expect(db.foodIngredient.deleteMany).toHaveBeenCalledWith({
      where: { food_id: FOOD_ID },
    });
    expect(ingredientNames()).toEqual(['Corn', 'Chicken']);
    expect(store.score!.toString()).toBe('4');
    expect(isValid(stored())).toBe(true);
    expect(
      isValid({ ...tamperedSnapshot, analysis_signature: store.signature }),
    ).toBe(false);
    expect(warn).toHaveBeenCalledWith('food_signature_invalid', {
      foodId: FOOD_ID,
    });
    expect(warn).not.toHaveBeenCalledWith(
      'food_signature_resign_refused',
      expect.anything(),
    );
  });

  it('removes an ingredient row added by an attacker', async () => {
    seedFood('5', { summary: 'Old.' }, oldAnalysis);
    store.rows.set(ingredientId('Salmon'), {
      position: 0,
      percentage: toDecimal(80),
      evaluation: 'GOOD',
      evaluation_note: 'Added.',
      ingredient: { name: 'Salmon' },
    });

    await call(scanIngredients, { body: scanBody });

    expect(error).not.toHaveBeenCalled();
    expect(ingredientNames()).not.toContain('Salmon');
    expect(isValid(stored())).toBe(true);
  });

  it('keeps a verified analysis and signs the score-only update', async () => {
    seedFood('5', { summary: 'Old.' }, oldAnalysis);

    await call(scanIngredients, { body: scanBody });

    expect(error).not.toHaveBeenCalled();
    expect(db.foodIngredient.deleteMany).not.toHaveBeenCalled();
    expect(ingredientNames()).toEqual(['Corn', 'Pea protein']);
    expect(store.breakdown).toEqual({ summary: 'Old.' });
    expect(store.score!.toString()).toBe('4');
    expect(isValid(stored())).toBe(true);
    expect(warn).not.toHaveBeenCalled();
  });
});

describe('analyzeFood', () => {
  it('ignores a client analysis in the body and saves and signs the AI result', async () => {
    seedFood(null, null, []);

    const { res, next } = await call(analyzeFood, {
      params: { foodId: String(FOOD_ID) },
      body: clientBody,
    });

    expect(next).not.toHaveBeenCalled();
    expect(res.json).toHaveBeenCalledWith({ status: 'saved' });
    expect(ai.create).toHaveBeenCalledTimes(1);
    expect(db.$transaction).toHaveBeenCalledTimes(1);
    expect(ingredientNames()).toEqual(['Corn', 'Chicken']);
    expect(store.score).toBeNull();
    expect(isValid(stored())).toBe(true);

    const withClientValues: SignableFood = {
      ...stored(),
      score: new Prisma.Decimal('10'),
      score_breakdown: { summary: clientBody.summary },
      ingredients: [
        {
          position: 0,
          percentage: new Prisma.Decimal('90'),
          evaluation: 'GOOD',
          evaluation_note: 'Great.',
          ingredient: { name: 'Salmon' },
        },
      ],
    };
    expect(isValid(withClientValues)).toBe(false);
  });

  it('does not re-sign a tampered score, it replaces it with the AI score', async () => {
    seedFood('3', { summary: 'Old.' }, oldAnalysis);
    store.score = new Prisma.Decimal('9.5');
    store.rows.clear();

    const { res, next } = await call(analyzeFood, {
      params: { foodId: String(FOOD_ID) },
    });

    expect(next).not.toHaveBeenCalled();
    expect(res.json).toHaveBeenCalledWith({ status: 'saved' });
    expect(db.foodIngredient.deleteMany).toHaveBeenCalled();
    expect(store.score!.toString()).toBe('4');
    expect(ingredientNames()).toEqual(['Corn', 'Chicken']);
    expect(isValid(stored())).toBe(true);
    expect(isValid({ ...stored(), score: new Prisma.Decimal('9.5') })).toBe(
      false,
    );
  });
});
