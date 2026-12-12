import type { NextFunction, Request, Response } from 'express';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.hoisted(() => {
  process.env.ENCRYPTION_KEY = 'a'.repeat(64);
});

const db = vi.hoisted(() => ({
  cat: {
    findMany: vi.fn(),
    findFirst: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
  },
}));

vi.mock('../lib/prisma', () => ({ default: db }));

import { encrypt } from '../lib/crypto';
import { CatFieldDecryptError } from '../lib/cat-crypto';
import { createCat, getCat, getCats, updateCat } from './cat.controller';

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

function storedCat(id: number, allergies: string | null, notes: string | null) {
  return {
    id,
    user_id: 1,
    name: `Cat ${id}`,
    allergies: allergies === null ? null : encrypt(allergies),
    health_notes: notes === null ? null : encrypt(notes),
  };
}

beforeEach(() => {
  vi.resetAllMocks();
  vi.spyOn(console, 'warn').mockImplementation(() => {});
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe('createCat', () => {
  it('stores ciphertext and responds with plaintext', async () => {
    db.cat.create.mockImplementation(({ data }) =>
      Promise.resolve({ id: 5, ...data }),
    );

    const { res } = await call(createCat, {
      body: {
        name: 'Mia',
        birth_date: '2020-01-01',
        allergies: 'chicken',
        health_notes: 'kidney diet',
      },
    });

    const data = db.cat.create.mock.calls[0][0].data;
    expect(data.allergies).toMatch(/^v1:/);
    expect(data.health_notes).toMatch(/^v1:/);
    expect(res.status).toHaveBeenCalledWith(201);
    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({
        allergies: 'chicken',
        health_notes: 'kidney diet',
      }),
    );
  });
});

describe('updateCat', () => {
  it('encrypts provided fields and leaves omitted ones out of the update', async () => {
    db.cat.findFirst.mockResolvedValue(storedCat(5, 'fish', 'old'));
    db.cat.update.mockImplementation(({ data }) =>
      Promise.resolve({ ...storedCat(5, null, 'old'), ...data }),
    );

    const { res } = await call(updateCat, {
      params: { id: '5' },
      body: { allergies: 'beef' },
    });

    const data = db.cat.update.mock.calls[0][0].data;
    expect(data.allergies).toMatch(/^v1:/);
    expect('health_notes' in data).toBe(false);
    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({ allergies: 'beef', health_notes: 'old' }),
    );
  });

  it('stores a cleared field as null', async () => {
    db.cat.findFirst.mockResolvedValue(storedCat(5, 'fish', 'old'));
    db.cat.update.mockImplementation(({ data }) =>
      Promise.resolve({ ...storedCat(5, null, 'old'), ...data }),
    );

    const { res } = await call(updateCat, {
      params: { id: '5' },
      body: { allergies: '' },
    });

    expect(db.cat.update.mock.calls[0][0].data.allergies).toBeNull();
    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({ allergies: null, health_notes: 'old' }),
    );
  });
});

describe('getCats and getCat', () => {
  it('returns plaintext for every cat in the list', async () => {
    db.cat.findMany.mockResolvedValue([
      storedCat(1, 'fish', null),
      storedCat(2, null, 'senior'),
    ]);

    const { res } = await call(getCats, {});

    expect(res.json).toHaveBeenCalledWith([
      expect.objectContaining({ id: 1, allergies: 'fish', health_notes: null }),
      expect.objectContaining({
        id: 2,
        allergies: null,
        health_notes: 'senior',
      }),
    ]);
  });

  it('returns plaintext for a single cat', async () => {
    db.cat.findFirst.mockResolvedValue(storedCat(3, 'dairy', 'ok'));

    const { res } = await call(getCat, { params: { id: '3' } });

    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({ allergies: 'dairy', health_notes: 'ok' }),
    );
  });

  it('fails the whole list closed when one cat cannot be decrypted', async () => {
    const corrupt = { ...storedCat(2, null, null), allergies: 'v1:AAAAAAAA' };
    db.cat.findMany.mockResolvedValue([storedCat(1, 'fish', null), corrupt]);

    const { res, next } = await call(getCats, {});

    expect(res.json).not.toHaveBeenCalled();
    expect(next).toHaveBeenCalledWith(expect.any(CatFieldDecryptError));
    expect(console.warn).toHaveBeenCalledWith('cat_field_decrypt_failed', {
      catId: 2,
      field: 'allergies',
    });
  });

  it('does not return legacy plaintext for a single cat', async () => {
    db.cat.findFirst.mockResolvedValue({
      id: 4,
      allergies: 'chicken',
      health_notes: null,
    });

    const { res, next } = await call(getCat, { params: { id: '4' } });

    expect(res.json).not.toHaveBeenCalled();
    expect(next).toHaveBeenCalledWith(expect.any(CatFieldDecryptError));
  });
});
