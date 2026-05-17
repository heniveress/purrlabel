import 'dotenv/config';
import { NextFunction, Request, Response } from 'express';
import prisma from '../lib/prisma';
import { CreateFoodManualBody } from '../types/food.types';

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

    if (
      !body.brandName ||
      !body.foodName ||
      !body.foodType ||
      !body.sizeG ||
      !body.price
    ) {
      res.status(400).json({
        error:
          'Missing required fields: brandName, foodName, foodType, sizeG, price',
      });
      return;
    }

    const brand = await prisma.brand.upsert({
      where: { name: body.brandName },
      update: {},
      create: { name: body.brandName },
    });

    const food = await prisma.food.upsert({
      where: { name_brand_id: { name: body.foodName, brand_id: brand.id } },
      update: { kcal_per_100g: body.kcalPer100g ?? undefined },
      create: {
        name: body.foodName,
        brand_id: brand.id,
        type: body.foodType,
        kcal_per_100g: body.kcalPer100g ?? null,
        added_by_user_id: userId,
      },
    });

    const variant = await prisma.foodVariant.upsert({
      where: {
        food_id_size_g_price: {
          food_id: food.id,
          size_g: body.sizeG,
          price: body.price,
        },
      },
      update: { image_url: body.imageUrl ?? undefined },
      create: {
        food_id: food.id,
        size_g: body.sizeG,
        price: body.price,
        image_url: body.imageUrl ?? null,
      },
    });

    res.status(201).json({ foodId: food.id, variantId: variant.id });
  } catch (err) {
    next(err);
  }
};
