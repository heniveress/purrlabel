import { NextFunction, Request, Response } from 'express';
import prisma from '../lib/prisma';
import { UpdateUserBody } from '../types/user.types';

export const getMe = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  try {
    const user = await prisma.user.findUnique({
      where: { id: req.userId },
      select: {
        id: true,
        email: true,
        username: true,
        google_id: true,
        created_at: true,
      },
    });

    if (!user) {
      res.status(404).json({ error: 'User not found' });
      return;
    }

    res.json(user);
  } catch (err) {
    next(err);
  }
};

export const updateMe = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  try {
    const body = req.body as UpdateUserBody;

    const user = await prisma.user.update({
      where: { id: req.userId },
      data: { ...body },
      select: {
        id: true,
        email: true,
        username: true,
        created_at: true,
      },
    });

    res.json(user);
  } catch (err) {
    next(err);
  }
};

export const deleteMe = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  try {
    await prisma.user.delete({
      where: { id: req.userId },
    });

    res.status(204).send();
  } catch (err) {
    next(err);
  }
};
