import { randomBytes } from 'crypto';
import { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import prisma from '../lib/prisma';
import { hashPassword, verifyPassword } from '../lib/password';

const JWT_SECRET = process.env.JWT_SECRET as string;
const ACCESS_TOKEN_EXPIRY = '15m';
const REFRESH_TOKEN_EXPIRY_MS = 30 * 24 * 60 * 60 * 1000; // 30 days

let dummyHash: Promise<string> | undefined;

// This function is used to generate a dummy hash for timing attack mitigation.
function getDummyHash(): Promise<string> {
  dummyHash ??= hashPassword('timing-equaliser');
  return dummyHash;
}

function generateRefreshToken(): string {
  return randomBytes(40).toString('hex');
}

async function createRefreshToken(userId: number): Promise<string> {
  const token = generateRefreshToken();
  await prisma.refreshToken.create({
    data: {
      token,
      user_id: userId,
      expires_at: new Date(Date.now() + REFRESH_TOKEN_EXPIRY_MS),
    },
  });
  return token;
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
    const { refreshToken } = req.body as { refreshToken: string };

    if (!refreshToken) {
      res.status(400).json({ error: 'Refresh token required' });
      return;
    }

    const record = await prisma.refreshToken.findUnique({
      where: { token: refreshToken },
    });

    if (!record || record.expires_at < new Date()) {
      if (record) {
        await prisma.refreshToken.delete({ where: { id: record.id } });
      }
      res.status(401).json({ error: 'Invalid or expired refresh token' });
      return;
    }

    // Rotate: delete old token, issue new one
    await prisma.refreshToken.delete({ where: { id: record.id } });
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

    if (refreshToken) {
      await prisma.refreshToken.deleteMany({ where: { token: refreshToken } });
    }

    res.status(204).send();
  } catch (err) {
    next(err);
  }
};
