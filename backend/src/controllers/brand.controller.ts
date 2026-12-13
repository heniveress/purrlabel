import 'dotenv/config';
import { NextFunction, Request, Response } from 'express';
import prisma from '../lib/prisma';
import { CreateFoodManualBody } from '../types/food.types';
import { resignFood } from '../lib/food-signing';

export const getBrands = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  try {
    const search = (req.query.search as string | undefined)?.trim();

    const brands = await prisma.brand.findMany({
      where: search
        ? { name: { contains: search, mode: 'insensitive' } }
        : undefined,
      orderBy: { name: 'asc' },
      select: { id: true, name: true },
    });

    res.json(brands);
  } catch (err) {
    next(err);
  }
};

export const createFoodManual = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  try {
    const userId = req.userId;
    const body = req.body as CreateFoodManualBody;
    const imageUrl: string | null = req.file?.path ?? null;

    const sizeG = Number(body.sizeG);
    const price = Number(body.price);

    if (
      !body.brandName ||
      !body.foodName ||
      !body.foodType ||
      !sizeG ||
      !price
    ) {
      res.status(400).json({
        error:
          'Missing required fields: brandName, foodName, foodType, sizeG, price',
      });
      return;
    }

    const kcalPer100g = body.kcalPer100g ? Number(body.kcalPer100g) : null;

    const brand = await prisma.brand.upsert({
      where: { name: body.brandName },
      update: {},
      create: { name: body.brandName },
    });

    const food = await prisma.$transaction(async (tx) => {
      const nameBrand = { name: body.foodName, brand_id: brand.id };
      const existingFood = await tx.food.findUnique({
        where: { name_brand_id: nameBrand },
        select: { id: true },
      });
      const upserted = await tx.food.upsert({
        where: { name_brand_id: nameBrand },
        update: { kcal_per_100g: kcalPer100g ?? undefined },
        create: {
          name: body.foodName,
          brand_id: brand.id,
          type: body.foodType,
          kcal_per_100g: kcalPer100g,
          added_by_user_id: userId,
        },
      });
      // Signs the empty analysis, so a score injected later is detected.
      if (!existingFood) {
        await resignFood(tx, upserted.id, {
          rewroteAll: true,
          verifiedBefore: false,
        });
      }
      return upserted;
    });

    const variant = await prisma.foodVariant.upsert({
      where: {
        food_id_size_g_price: {
          food_id: food.id,
          size_g: sizeG,
          price: price,
        },
      },
      update: { image_url: imageUrl ?? undefined },
      create: {
        food_id: food.id,
        size_g: sizeG,
        price: price,
        image_url: imageUrl,
      },
    });

    res.status(201).json({ foodId: food.id, variantId: variant.id });
  } catch (err) {
    next(err);
  }
};
