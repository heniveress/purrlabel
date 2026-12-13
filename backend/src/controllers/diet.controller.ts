import 'dotenv/config';
import { NextFunction, Request, Response } from 'express';
import prisma from '../lib/prisma';
import { UpsertDietPlanBody } from '../types/diet.types';
import {
  attachSummarySignatureStatus,
  FOOD_SIGNATURE_SELECT,
  SignableFood,
} from '../lib/food-signing';

const variantWithFood = {
  select: {
    id: true,
    size_g: true,
    price: true,
    image_url: true,
    food: {
      select: {
        ...FOOD_SIGNATURE_SELECT,
        name: true,
        type: true,
        kcal_per_100g: true,
        brand: { select: { id: true, name: true } },
      },
    },
  },
} as const;

function flagVariantFood<V extends { food: SignableFood }>(variant: V | null) {
  return variant
    ? { ...variant, food: attachSummarySignatureStatus(variant.food) }
    : null;
}

function flagPlanFoods<
  P extends {
    wet_variant: { food: SignableFood } | null;
    dry_variant: { food: SignableFood } | null;
  },
>(plan: P) {
  return {
    ...plan,
    wet_variant: flagVariantFood(plan.wet_variant),
    dry_variant: flagVariantFood(plan.dry_variant),
  };
}

export const getDietPlan = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  try {
    const catId = Number(req.params.catId);
    const userId = req.userId;

    const cat = await prisma.cat.findUnique({
      where: { id: catId },
      select: { user_id: true },
    });

    if (!cat) {
      res.status(404).json({ error: 'Cat not found' });
      return;
    }

    if (cat.user_id !== userId) {
      res.status(403).json({ error: 'Not allowed' });
      return;
    }

    const plan = await prisma.dietPlan.findUnique({
      where: { cat_id: catId },
      select: {
        id: true,
        diet_type: true,
        wet_grams_override: true,
        dry_grams_override: true,
        updated_at: true,
        wet_variant: variantWithFood,
        dry_variant: variantWithFood,
      },
    });

    if (!plan) {
      res.status(404).json({ error: 'No diet plan found for this cat' });
      return;
    }

    res.json(flagPlanFoods(plan));
  } catch (err) {
    next(err);
  }
};

export const upsertDietPlan = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  try {
    const catId = Number(req.params.catId);
    const userId = req.userId;
    const body = req.body as UpsertDietPlanBody;

    if (!body.dietType) {
      res.status(400).json({ error: 'Missing required field: dietType' });
      return;
    }

    const cat = await prisma.cat.findUnique({
      where: { id: catId },
      select: { user_id: true },
    });

    if (!cat) {
      res.status(404).json({ error: 'Cat not found' });
      return;
    }

    if (cat.user_id !== userId) {
      res.status(403).json({ error: 'Not allowed' });
      return;
    }

    const data = {
      diet_type: body.dietType,
      ...(body.wetVariantId !== undefined
        ? { wet_variant_id: body.wetVariantId }
        : {}),
      ...(body.dryVariantId !== undefined
        ? { dry_variant_id: body.dryVariantId }
        : {}),
      ...(body.wetGramsOverride !== undefined
        ? { wet_grams_override: body.wetGramsOverride }
        : {}),
      ...(body.dryGramsOverride !== undefined
        ? { dry_grams_override: body.dryGramsOverride }
        : {}),
    };

    const plan = await prisma.dietPlan.upsert({
      where: { cat_id: catId },
      update: data,
      create: { cat_id: catId, ...data },
      select: {
        id: true,
        diet_type: true,
        wet_grams_override: true,
        dry_grams_override: true,
        updated_at: true,
        wet_variant: variantWithFood,
        dry_variant: variantWithFood,
      },
    });

    res.json(flagPlanFoods(plan));
  } catch (err) {
    next(err);
  }
};

export const deleteDietPlan = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  try {
    const catId = Number(req.params.catId);
    const userId = req.userId;

    const cat = await prisma.cat.findUnique({
      where: { id: catId },
      select: { user_id: true },
    });

    if (!cat) {
      res.status(404).json({ error: 'Cat not found' });
      return;
    }

    if (cat.user_id !== userId) {
      res.status(403).json({ error: 'Not allowed' });
      return;
    }

    await prisma.dietPlan.delete({ where: { cat_id: catId } });

    res.status(204).send();
  } catch (err) {
    next(err);
  }
};
