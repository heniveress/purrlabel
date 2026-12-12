import type { NextFunction, Request, Response } from 'express';
import bcrypt from 'bcrypt';
import {
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest';

vi.hoisted(() => {
  process.env.JWT_SECRET = 'test-jwt-secret';
  process.env.PEPPER = 'a'.repeat(64);
});

const db = vi.hoisted(() => ({
  user: { findUnique: vi.fn(), update: vi.fn() },
  refreshToken: {
    create: vi.fn(),
    findUnique: vi.fn(),
    findMany: vi.fn(),
    updateMany: vi.fn(),
    deleteMany: vi.fn(),
  },
}));

vi.mock('../lib/prisma', () => ({ default: db }));

import { hashPassword } from '../lib/password';
import { hashToken } from '../lib/tokens';
import { login, logout, refresh } from './auth.controller';

type Handler = (
  req: Request,
  res: Response,
  next: NextFunction,
) => Promise<void>;

async function call(handler: Handler, body: unknown) {
  const res = { status: vi.fn(), json: vi.fn(), send: vi.fn() };
  res.status.mockReturnValue(res);
  const next = vi.fn();
  await handler(
    { body } as Request,
    res as unknown as Response,
    next as unknown as NextFunction,
  );
  return { res, next };
}

const INVALID_CREDENTIALS = { error: 'Invalid credentials' };
const INVALID_REFRESH = { error: 'Invalid or expired refresh token' };

let argonHash: string;

beforeAll(async () => {
  argonHash = await hashPassword('correct horse');
});

beforeEach(() => {
  vi.resetAllMocks();
  db.user.update.mockResolvedValue({});
  db.refreshToken.create.mockResolvedValue({});
  db.refreshToken.findMany.mockResolvedValue([]);
  db.refreshToken.deleteMany.mockResolvedValue({ count: 0 });
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe('login', () => {
  it('upgrades a legacy bcrypt hash after a successful login', async () => {
    db.user.findUnique.mockResolvedValue({
      id: 1,
      password_hash: await bcrypt.hash('old password', 4),
    });

    const { res } = await call(login, {
      email: 'a@test',
      password: 'old password',
    });

    expect(res.status).not.toHaveBeenCalled();
    expect(res.json).toHaveBeenCalledWith({
      token: expect.any(String),
      refreshToken: expect.any(String),
    });
    expect(db.user.update).toHaveBeenCalledWith({
      where: { id: 1 },
      data: { password_hash: expect.stringMatching(/^\$argon2id\$/) },
    });
  });

  it('rejects a wrong password on a legacy hash without rehashing', async () => {
    db.user.findUnique.mockResolvedValue({
      id: 1,
      password_hash: await bcrypt.hash('old password', 4),
    });

    const { res } = await call(login, { email: 'a@test', password: 'wrong' });

    expect(res.status).toHaveBeenCalledWith(401);
    expect(res.json).toHaveBeenCalledWith(INVALID_CREDENTIALS);
    expect(db.user.update).not.toHaveBeenCalled();
  });

  it('does not rehash a current argon2id hash', async () => {
    db.user.findUnique.mockResolvedValue({ id: 1, password_hash: argonHash });

    const { res } = await call(login, {
      email: 'a@test',
      password: 'correct horse',
    });

    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({ token: expect.any(String) }),
    );
    expect(db.user.update).not.toHaveBeenCalled();
  });

  it.each([
    ['an unknown user', null],
    ['a Google-only user', { id: 2, password_hash: null }],
  ])('returns the same 401 for %s', async (_label, user) => {
    db.user.findUnique.mockResolvedValue(user);

    const { res } = await call(login, {
      email: 'x@test',
      password: 'anything',
    });

    expect(res.status).toHaveBeenCalledWith(401);
    expect(res.json).toHaveBeenCalledWith(INVALID_CREDENTIALS);
  });

  it('still logs in when the rehash write fails', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    db.user.findUnique.mockResolvedValue({
      id: 1,
      password_hash: await bcrypt.hash('old password', 4),
    });
    db.user.update.mockRejectedValue(new Error('db down'));

    const { res } = await call(login, {
      email: 'a@test',
      password: 'old password',
    });

    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({ token: expect.any(String) }),
    );
  });

  it('stores only the hash of the new refresh token', async () => {
    db.user.findUnique.mockResolvedValue({ id: 1, password_hash: argonHash });

    const { res } = await call(login, {
      email: 'a@test',
      password: 'correct horse',
    });

    const { refreshToken } = res.json.mock.calls[0][0];
    const stored = db.refreshToken.create.mock.calls[0][0].data;
    expect(stored.token_hash).toBe(hashToken(refreshToken));
    expect(stored).not.toHaveProperty('token');
  });

  it('deletes active tokens beyond the newest five', async () => {
    db.user.findUnique.mockResolvedValue({ id: 1, password_hash: argonHash });
    db.refreshToken.findMany.mockResolvedValue([{ id: 3 }, { id: 4 }]);

    await call(login, { email: 'a@test', password: 'correct horse' });

    expect(db.refreshToken.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ skip: 5 }),
    );
    expect(db.refreshToken.deleteMany).toHaveBeenCalledWith({
      where: { id: { in: [3, 4] } },
    });
  });
});

describe('refresh', () => {
  const raw = 'f'.repeat(80);
  const record = () => ({
    id: 10,
    user_id: 1,
    token_hash: hashToken(raw),
    expires_at: new Date(Date.now() + 60_000),
    used_at: null,
  });

  it.each([undefined, 123, ''])(
    'returns 400 for refresh token %j',
    async (value) => {
      const { res } = await call(refresh, { refreshToken: value });

      expect(res.status).toHaveBeenCalledWith(400);
    },
  );

  it('returns 401 for an unknown token', async () => {
    db.refreshToken.findUnique.mockResolvedValue(null);

    const { res } = await call(refresh, { refreshToken: raw });

    expect(res.status).toHaveBeenCalledWith(401);
    expect(res.json).toHaveBeenCalledWith(INVALID_REFRESH);
  });

  it('deletes an expired token without treating it as theft', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    db.refreshToken.findUnique.mockResolvedValue({
      ...record(),
      expires_at: new Date(Date.now() - 1000),
    });

    const { res } = await call(refresh, { refreshToken: raw });

    expect(res.status).toHaveBeenCalledWith(401);
    expect(res.json).toHaveBeenCalledWith(INVALID_REFRESH);
    expect(db.refreshToken.deleteMany).toHaveBeenCalledWith({
      where: { id: 10 },
    });
    expect(warn).not.toHaveBeenCalled();
  });

  it('marks the old token as used and issues a new one', async () => {
    db.refreshToken.findUnique.mockResolvedValue(record());
    db.refreshToken.updateMany.mockResolvedValue({ count: 1 });

    const { res } = await call(refresh, { refreshToken: raw });

    expect(db.refreshToken.updateMany).toHaveBeenCalledWith({
      where: { id: 10, used_at: null },
      data: { used_at: expect.any(Date) },
    });
    const body = res.json.mock.calls[0][0];
    expect(body.refreshToken).toMatch(/^[0-9a-f]{80}$/);
    expect(body.refreshToken).not.toBe(raw);
    expect(db.refreshToken.deleteMany).not.toHaveBeenCalled();
  });

  it('revokes every token of the user when a used token comes back', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    db.refreshToken.findUnique.mockResolvedValue(record());
    db.refreshToken.updateMany.mockResolvedValue({ count: 0 });

    const { res } = await call(refresh, { refreshToken: raw });

    expect(res.status).toHaveBeenCalledWith(401);
    expect(res.json).toHaveBeenCalledWith(INVALID_REFRESH);
    expect(db.refreshToken.deleteMany).toHaveBeenCalledWith({
      where: { user_id: 1 },
    });
    expect(db.refreshToken.create).not.toHaveBeenCalled();
    expect(warn).toHaveBeenCalledOnce();
    const logged = String(warn.mock.calls[0][0]);
    expect(logged).toContain('refresh_token_reuse');
    expect(logged).not.toContain(raw);
    expect(logged).not.toContain(hashToken(raw));
  });
});

describe('logout', () => {
  it('deletes the token by its hash and returns 204', async () => {
    const raw = 'f'.repeat(80);

    const { res } = await call(logout, { refreshToken: raw });

    expect(db.refreshToken.deleteMany).toHaveBeenCalledWith({
      where: { token_hash: hashToken(raw) },
    });
    expect(res.status).toHaveBeenCalledWith(204);
  });

  it.each([undefined, 123])(
    'returns 204 without touching the database for %j',
    async (value) => {
      const { res } = await call(logout, { refreshToken: value });

      expect(db.refreshToken.deleteMany).not.toHaveBeenCalled();
      expect(res.status).toHaveBeenCalledWith(204);
    },
  );
});
