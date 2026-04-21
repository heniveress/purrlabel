import { NextFunction, Request, Response } from 'express';
import prisma from '../lib/prisma';
import { CreateCatBody, UpdateCatBody } from '../types/cat.types';

export const getCats = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  try {
    const cats = await prisma.cat.findMany({
      where: { user_id: req.userId },
      orderBy: { created_at: 'asc' },
    });
    res.json(cats);
  } catch (err) {
    next(err);
  }
};

export const getCat = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  try {
    const cat = await prisma.cat.findFirst({
      where: {
        id: Number(req.params.id),
        user_id: req.userId,
      },
    });

    if (!cat) {
      res.status(404).json({ error: 'Cat not found' });
      return;
    }

    res.json(cat);
  } catch (err) {
    next(err);
  }
};

export const createCat = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  try {
    const body = req.body as CreateCatBody;
    const image_url = req.file?.path;

    const cat = await prisma.cat.create({
      data: {
        user_id: req.userId,
        ...body,
        birth_date: new Date(body.birth_date),
        is_neutered: body.is_neutered == 'true' || body.is_neutered === true,
        image_url,
      },
    });

    res.status(201).json(cat);
  } catch (err) {
    next(err);
  }
};

export const updateCat = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  try {
    const existing = await prisma.cat.findFirst({
      where: {
        id: Number(req.params.id),
        user_id: req.userId,
      },
    });

    if (!existing) {
      res.status(404).json({ error: 'Cat not found' });
      return;
    }

    const body = req.body as UpdateCatBody;
    const image_url = req.file?.path ?? existing.image_url;

    const cat = await prisma.cat.update({
      where: { id: Number(req.params.id) },
      data: {
        ...body,
        birth_date: body.birth_date ? new Date(body.birth_date) : undefined,
        is_neutered:
          body.is_neutered !== undefined
            ? body.is_neutered === 'true' || body.is_neutered === true
            : undefined,
        image_url,
      },
    });
    res.json(cat);
  } catch (err) {
    next(err);
  }
};

export const deleteCat = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  try {
    const existing = await prisma.cat.findFirst({
      where: {
        id: Number(req.params.id),
        user_id: req.userId,
      },
    });

    if (!existing) {
      res.status(404).json({ error: 'Cat not found' });
      return;
    }

    await prisma.cat.delete({
      where: { id: Number(req.params.id) },
    });

    res.status(204).send();
  } catch (err) {
    next(err);
  }
};

export const getCatKcal = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  try {
    const cat = await prisma.cat.findFirst({
      where: {
        id: Number(req.params.id),
        user_id: req.userId,
      },
    });

    if (!cat) {
      res.status(404).json({ error: 'Cat not found' });
      return;
    }

    const weightKg = Number(cat?.weight_kg);
    const RER = 70 * Math.pow(weightKg, 0.75);

    const ageInYears =
      (Date.now() - new Date(cat.birth_date).getTime()) /
      (1000 * 60 * 60 * 24 * 365);

    let multiplier: number;

    if (ageInYears < 0.33) {
      // 0-4 month
      multiplier = 2.5;
    } else if (ageInYears < 1) {
      // 4-12 month, kitten, even if sterilized
      multiplier = 2.0;
    } else if (cat.is_neutered) {
      // adult, neutered
      if (cat.activity_level === 'HIGH') multiplier = 1.4;
      else if (cat.activity_level === 'MEDIUM') multiplier = 1.3;
      else multiplier = 1.2;
    } else {
      // adult, not neutered
      if (cat.activity_level === 'HIGH') multiplier = 1.6;
      else if (cat.activity_level === 'MEDIUM') multiplier = 1.5;
      else multiplier = 1.4;
    }

    const dailyKcal = Math.round(RER * multiplier);

    res.json({
      cat_id: cat.id,
      name: cat.name,
      weight_kg: weightKg,
      daily_kcal: dailyKcal,
      RER: Math.round(RER),
      multiplier,
    });
  } catch (err) {
    next(err);
  }
};
