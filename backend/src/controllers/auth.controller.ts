import { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import prisma from '../lib/prisma';
import { hashPassword, verifyPassword } from '../lib/password';
import { generateRefreshToken, hashToken, safeEqualHex } from '../lib/tokens';

const JWT_SECRET = process.env.JWT_SECRET as string;
const ACCESS_TOKEN_EXPIRY = '15m';
const REFRESH_TOKEN_EXPIRY_MS = 30 * 24 * 60 * 60 * 1000; // 30 days
const INVALID_REFRESH_ERROR = 'Invalid or expired refresh token';
const MAX_ACTIVE_REFRESH_TOKENS = 5;

let dummyHash: Promise<string> | undefined;

// This function is used to generate a dummy hash for timing attack mitigation.
function getDummyHash(): Promise<string> {
  dummyHash ??= hashPassword('timing-equaliser');
  return dummyHash;
}

async function createRefreshToken(userId: number): Promise<string> {
  const token = generateRefreshToken();
  await prisma.refreshToken.create({
    data: {
      token_hash: hashToken(token),
      user_id: userId,
      expires_at: new Date(Date.now() + REFRESH_TOKEN_EXPIRY_MS),
    },
  });
  return token;
}

async function pruneRefreshTokens(userId: number): Promise<void> {
  const now = new Date();

  await prisma.refreshToken.deleteMany({
    where: { user_id: userId, expires_at: { lt: now } },
  });

  const surplus = await prisma.refreshToken.findMany({
    where: { user_id: userId, used_at: null, expires_at: { gt: now } },
    orderBy: { created_at: 'desc' },
    skip: MAX_ACTIVE_REFRESH_TOKENS,
    select: { id: true },
  });

  if (surplus.length > 0) {
    await prisma.refreshToken.deleteMany({
      where: { id: { in: surplus.map((row) => row.id) } },
    });
  }
}

export const register = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  try {
    const { email, username, password } = req.body;

    const existing = await prisma.user.findUnique({ where: { email } });
    if (existing) {
      res.status(400).json({ error: 'Email already in use' });
      return;
    }

    const password_hash = await hashPassword(password);
    const user = await prisma.user.create({
      data: { email, username, password_hash },
    });

    const token = jwt.sign({ userId: user.id }, JWT_SECRET, {
      expiresIn: ACCESS_TOKEN_EXPIRY,
    });
    const refreshToken = await createRefreshToken(user.id);

    res.status(201).json({ token, refreshToken });
  } catch (err) {
    next(err);
  }
};

export const login = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  try {
    const { email, password } = req.body;

    const user = await prisma.user.findUnique({ where: { email } });
    if (!user || !user.password_hash) {
      await verifyPassword(password, await getDummyHash());
      res.status(401).json({ error: 'Invalid credentials' });
      return;
    }

    const { valid, needsRehash } = await verifyPassword(
      password,
      user.password_hash,
    );
    if (!valid) {
      res.status(401).json({ error: 'Invalid credentials' });
      return;
    }

    if (needsRehash) {
      try {
        await prisma.user.update({
          where: { id: user.id },
          data: { password_hash: await hashPassword(password) },
        });
      } catch {
        console.error('Password rehash failed', { userId: user.id });
      }
    }

    const token = jwt.sign({ userId: user.id }, JWT_SECRET, {
      expiresIn: ACCESS_TOKEN_EXPIRY,
    });
    const refreshToken = await createRefreshToken(user.id);
    await pruneRefreshTokens(user.id);

    res.json({ token, refreshToken });
  } catch (err) {
    next(err);
  }
};

export const me = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const user = await prisma.user.findUnique({
      where: { id: req.userId },
      select: { id: true, email: true, username: true, created_at: true },
    });
    res.json(user);
  } catch (err) {
    next(err);
  }
};

export const refresh = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  try {
    const { refreshToken } = req.body as { refreshToken?: unknown };

    if (typeof refreshToken !== 'string' || refreshToken.length === 0) {
      res.status(400).json({ error: 'Refresh token required' });
      return;
    }

    const tokenHash = hashToken(refreshToken);
    const record = await prisma.refreshToken.findUnique({
      where: { token_hash: tokenHash },
    });

    if (!record || !safeEqualHex(record.token_hash, tokenHash)) {
      res.status(401).json({ error: INVALID_REFRESH_ERROR });
      return;
    }

    if (record.expires_at < new Date()) {
      await prisma.refreshToken.deleteMany({ where: { id: record.id } });
      res.status(401).json({ error: INVALID_REFRESH_ERROR });
      return;
    }

    const claim = await prisma.refreshToken.updateMany({
      where: { id: record.id, used_at: null },
      data: { used_at: new Date() },
    });

    if (claim.count === 0) {
      await prisma.refreshToken.deleteMany({
        where: { user_id: record.user_id },
      });
      console.warn(
        JSON.stringify({
          event: 'refresh_token_reuse',
          userId: record.user_id,
          tokenRowId: record.id,
          at: new Date().toISOString(),
        }),
      );
      res.status(401).json({ error: INVALID_REFRESH_ERROR });
      return;
    }

    const newRefreshToken = await createRefreshToken(record.user_id);

    const token = jwt.sign({ userId: record.user_id }, JWT_SECRET, {
      expiresIn: ACCESS_TOKEN_EXPIRY,
    });

    res.json({ token, refreshToken: newRefreshToken });
  } catch (err) {
    next(err);
  }
};

export const logout = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  try {
    const { refreshToken } = req.body as { refreshToken: string };

    if (typeof refreshToken === 'string') {
      await prisma.refreshToken.deleteMany({
        where: { token_hash: hashToken(refreshToken) },
      });
    }

    res.status(204).send();
  } catch (err) {
    next(err);
  }
};
