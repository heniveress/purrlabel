import { NextFunction, Request, Response } from 'express';
import prisma from '../lib/prisma';
import { decryptCatFields, encryptCatFields } from '../lib/cat-crypto';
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
    res.json(cats.map(decryptCatFields));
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

    res.json(decryptCatFields(cat));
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
    const { allergies, health_notes, ...body } = req.body as CreateCatBody;
    const image_url = req.file?.path;

    // The AAD needs the cat id, which only exists after the insert.
    const cat = await prisma.$transaction(async (tx) => {
      const created = await tx.cat.create({
        data: {
          user_id: req.userId,
          ...body,
          body_condition_score: body.body_condition_score
            ? Number(body.body_condition_score)
            : null,
          birth_date: new Date(body.birth_date),
          is_neutered: body.is_neutered == 'true' || body.is_neutered === true,
          image_url,
        },
      });
      return tx.cat.update({
        where: { id: created.id },
        data: encryptCatFields({ allergies, health_notes }, created.id),
      });
    });

    res.status(201).json(decryptCatFields(cat));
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
      data: encryptCatFields(
        {
          ...body,
          body_condition_score: body.body_condition_score
            ? Number(body.body_condition_score)
            : null,
          birth_date: body.birth_date ? new Date(body.birth_date) : undefined,
          is_neutered:
            body.is_neutered !== undefined
              ? body.is_neutered === 'true' || body.is_neutered === true
              : undefined,
          image_url,
        },
        Number(req.params.id),
      ),
    });
    res.json(decryptCatFields(cat));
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

    const weightKg = Number(cat.weight_kg);

    if (!weightKg || weightKg <= 0) {
      res.status(400).json({ error: 'Invalid cat weight' });
      return;
    }

    const RER = 70 * Math.pow(weightKg, 0.75);

    const ageInMonths =
      (Date.now() - new Date(cat.birth_date).getTime()) /
      (1000 * 60 * 60 * 24 * 30.44);

    const ageInYears = ageInMonths / 12;

    let multiplier = 1.2;

    // Kittens
    if (ageInMonths < 4) {
      // 0-4 months
      multiplier = 3.0;
    } else if (ageInMonths < 6) {
      multiplier = 2.5;
    } else if (ageInMonths < 10) {
      multiplier = cat.is_neutered ? 1.6 : 2.0;
    } else if (ageInMonths < 12) {
      multiplier = cat.is_neutered ? 1.2 : 1.6;
    }
    // Adults
    else {
      if (cat.is_neutered) {
        switch (cat.activity_level) {
          case 'HIGH':
            multiplier = 1.4;
            break;

          case 'MEDIUM':
            multiplier = 1.2;
            break;

          case 'LOW':
          default:
            multiplier = 1.0;
            break;
        }
      } else {
        switch (cat.activity_level) {
          case 'HIGH':
            multiplier = 1.6;
            break;

          case 'MEDIUM':
            multiplier = 1.4;
            break;

          case 'LOW':
          default:
            multiplier = 1.2;
            break;
        }
      }

      // TODO: handle is_pregnant (1.6–2.0×) and is_nursing (2.0–6.0×)

      // Optional senior adjustment
      if (ageInYears >= 7 && ageInYears < 10) {
        multiplier = Math.max(multiplier - 0.1, 1.0);
      } else if (ageInYears >= 10) {
        multiplier = Math.max(multiplier - 0.2, 1.0);
      }
    }

    const dailyKcal = Math.round(RER * multiplier);

    res.json({
      cat_id: cat.id,
      name: cat.name,
      weight_kg: weightKg,
      age_months: Math.floor(ageInMonths),
      age_years: Number(ageInYears.toFixed(1)),
      is_neutered: cat.is_neutered,
      activity_level: cat.activity_level,
      RER: Math.round(RER),
      multiplier,
      daily_kcal: dailyKcal,
    });
  } catch (err) {
    next(err);
  }
};
