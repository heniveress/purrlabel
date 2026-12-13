import 'dotenv/config';
import { Request, Response, NextFunction } from 'express';
import prisma from '../lib/prisma';
import {
  attachSignatureStatus,
  attachSummarySignatureStatus,
  FOOD_SIGNATURE_SELECT,
} from '../lib/food-signing';

export const getScanDetail = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  try {
    const id = parseInt(req.params.id as string, 10);
    if (isNaN(id)) {
      res.status(400).json({ error: 'Invalid scan id' });
      return;
    }

    const scan = await prisma.scanHistory.findFirst({
      where: { id, user_id: req.userId! },
      select: {
        food: {
          select: {
            id: true,
            name: true,
            score: true,
            score_breakdown: true,
            analysis_signature: true,
            brand: { select: { name: true } },
            ingredients: {
              orderBy: { position: 'asc' },
              select: {
                position: true,
                percentage: true,
                evaluation: true,
                evaluation_note: true,
                ingredient: { select: { name: true } },
              },
            },
          },
        },
        food_variant: { select: { size_g: true, price: true } },
      },
    });

    if (!scan) {
      res.status(404).json({ error: 'Scan not found' });
      return;
    }

    const { signatureValid } = attachSignatureStatus(scan.food);
    const score = scan.food.score ? Number(scan.food.score) : 0;
    const badge = score >= 7 ? 'Great' : score >= 4 ? 'OK' : 'Bad';
    const analyzed = scan.food.ingredients.length > 0;
    const breakdown = scan.food.score_breakdown as Record<
      string,
      unknown
    > | null;

    res.json({
      foodId: scan.food.id,
      analyzed,
      signatureValid,
      score,
      badge,
      summary: (breakdown?.summary as string) ?? '',
      longTermWarning: (breakdown?.longTermWarning as string | null) ?? null,
      feedingGuideline: (breakdown?.feedingGuideline as string | null) ?? null,
      ingredientSplittingDetected:
        (breakdown?.ingredientSplittingDetected as boolean) ?? false,
      allergyWarning: (breakdown?.allergyWarning as string | null) ?? null,
      priceValueLabel: (breakdown?.priceValueLabel as string | null) ?? null,
      foodName: scan.food.name,
      foodBrand: scan.food.brand.name,
      ...(scan.food_variant ? { weightGrams: scan.food_variant.size_g } : {}),
      ingredients: scan.food.ingredients.map((fi) => ({
        name: fi.ingredient.name,
        percentage: fi.percentage != null ? Number(fi.percentage) : null,
        evaluation: fi.evaluation ?? 'NEUTRAL',
        note: fi.evaluation_note ?? '',
      })),
    });
  } catch (err) {
    next(err);
  }
};

export const deleteScan = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  try {
    const id = parseInt(req.params.id as string, 10);
    if (isNaN(id)) {
      res.status(400).json({ error: 'Invalid scan id' });
      return;
    }

    const deleted = await prisma.scanHistory.deleteMany({
      where: { id, user_id: req.userId! },
    });

    if (deleted.count === 0) {
      res.status(404).json({ error: 'Scan not found' });
      return;
    }

    res.status(204).send();
  } catch (err) {
    next(err);
  }
};

export const getScanHistory = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  try {
    const catId = req.query.catId
      ? parseInt(req.query.catId as string, 10)
      : undefined;
    const scans = await prisma.scanHistory.findMany({
      where: { user_id: req.userId!, ...(catId ? { cat_id: catId } : {}) },
      orderBy: { scanned_at: 'desc' },
      take: 10,
      select: {
        id: true,
        scanned_at: true,
        food: {
          select: {
            ...FOOD_SIGNATURE_SELECT,
            name: true,
            brand: { select: { name: true } },
          },
        },
        food_variant: {
          select: { size_g: true, price: true },
        },
      },
    });
    res.json(
      scans.map((scan) => ({
        ...scan,
        food: attachSummarySignatureStatus(scan.food),
      })),
    );
  } catch (err) {
    next(err);
  }
};
