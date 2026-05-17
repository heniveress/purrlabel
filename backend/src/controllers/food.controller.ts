import 'dotenv/config';
import { NextFunction, Request, Response } from 'express';
import prisma from '../lib/prisma';
import { CreateFoodBody } from '../types/food.types';
import { Prisma } from '../generated/prisma/client';

export const createFood = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  try {
    const userId = req.userId;
    const body = req.body as CreateFoodBody;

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

    const result = await prisma.$transaction(async (tx) => {
      const brand = await tx.brand.upsert({
        where: { name: body.brandName },
        update: {},
        create: { name: body.brandName },
      });

      const food = await tx.food.upsert({
        where: {
          name_brand_id: {
            name: body.foodName,
            brand_id: brand.id,
          },
        },
        update: {
          score: body.score ?? undefined,
          score_breakdown: body.scoreBreakdown ?? undefined,
          kcal_per_100g: body.kcalPer100g ?? undefined,
          ingredients_raw: body.ingredientsRaw,
        },
        create: {
          name: body.foodName,
          brand_id: brand.id,
          type: body.foodType,
          ingredients_raw: body.ingredientsRaw ?? null,
          score: body.score ?? null,
          score_breakdown: body.scoreBreakdown ?? Prisma.JsonNull,
          kcal_per_100g: body.kcalPer100g ?? null,
          added_by_user_id: userId,
        },
      });

      const variant = await tx.foodVariant.upsert({
        where: {
          food_id_size_g_price: {
            food_id: food.id,
            size_g: body.sizeG,
            price: body.price,
          },
        },
        update: {
          image_url: body.imageUrl ?? undefined,
        },
        create: {
          food_id: food.id,
          size_g: body.sizeG,
          price: body.price,
          image_url: body.imageUrl ?? null,
        },
      });

      if (body.ingredients && body.ingredients.length > 0) {
        for (const ing of body.ingredients) {
          const ingredient = await tx.ingredient.upsert({
            where: { name: ing.name },
            update: {},
            create: { name: ing.name },
          });

          await tx.foodIngredient.upsert({
            where: {
              food_id_ingredient_id: {
                food_id: food.id,
                ingredient_id: ingredient.id,
              },
            },
            update: {
              position: ing.position,
              percentage: ing.percentage ?? null,
              evaluation: ing.evaluation ?? null,
              evaluation_note: ing.evaluationNote ?? null,
            },
            create: {
              food_id: food.id,
              ingredient_id: ingredient.id,
              position: ing.position,
              percentage: ing.percentage ?? null,
              evaluation: ing.evaluation ?? null,
              evaluation_note: ing.evaluationNote ?? null,
            },
          });
        }
      }

      if (body.tags && body.tags.length > 0) {
        for (const tagName of body.tags) {
          const tag = await tx.tag.upsert({
            where: { name: tagName },
            update: {},
            create: { name: tagName },
          });

          await tx.foodTag.upsert({
            where: {
              food_id_tag_id: {
                food_id: food.id,
                tag_id: tag.id,
              },
            },
            update: {},
            create: {
              food_id: food.id,
              tag_id: tag.id,
            },
          });
        }
      }

      const scan = await tx.scanHistory.create({
        data: {
          user_id: userId!,
          food_id: food.id,
          food_variant_id: variant.id,
          cat_id: body.catId ?? null,
        },
      });

      return { foodId: food.id, variantId: variant.id, scanHistoryId: scan.id };
    });

    res.status(201).json(result);
  } catch (err) {
    next(err);
  }
};

export const getFoods = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  try {
    const { type, minScore, maxScore, tag } = req.query;

    const foods = await prisma.food.findMany({
      where: {
        ...(type ? { type: type as any } : {}),
        ...(minScore || maxScore
          ? {
              score: {
                ...(minScore ? { gte: Number(minScore) } : {}),
                ...(maxScore ? { lte: Number(maxScore) } : {}),
              },
            }
          : {}),
        ...(tag
          ? {
              tags: {
                some: {
                  tag: { name: tag as string },
                },
              },
            }
          : {}),
      },
      select: {
        id: true,
        name: true,
        type: true,
        score: true,
        kcal_per_100g: true,
        created_at: true,
        brand: {
          select: { id: true, name: true },
        },
        variants: {
          select: { id: true, size_g: true, price: true, image_url: true },
        },
        tags: {
          select: {
            tag: { select: { id: true, name: true } },
          },
        },
      },
      orderBy: [
        { score: { sort: 'desc', nulls: 'last' } },
        { created_at: 'desc' },
      ],
    });

    const foodsWithTier = foods.map((food) => {
      const cheapestVariant = [...food.variants].sort(
        (a, b) => Number(a.price) / a.size_g - Number(b.price) / b.size_g,
      )[0];

      const leiPer100g = cheapestVariant
        ? (Number(cheapestVariant.price) / cheapestVariant.size_g) * 100
        : null;

      const tier =
        leiPer100g === null
          ? null
          : leiPer100g < 3
            ? 'budget'
            : leiPer100g < 6
              ? 'mid'
              : 'expensive';

      return {
        ...food,
        leiPer100g: leiPer100g ? Number(leiPer100g.toFixed(2)) : null,
        tier,
      };
    });

    res.json(foodsWithTier);
  } catch (err) {
    next(err);
  }
};

export const getFoodById = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  try {
    const id = Number(req.params.id);

    const food = await prisma.food.findUnique({
      where: { id },
      select: {
        id: true,
        name: true,
        type: true,
        score: true,
        score_breakdown: true,
        kcal_per_100g: true,
        ingredients_raw: true,
        created_at: true,
        added_by_user_id: true,
        brand: { select: { id: true, name: true } },
        variants: {
          select: { id: true, size_g: true, price: true, image_url: true },
        },
        tags: { select: { tag: { select: { id: true, name: true } } } },
        ingredients: {
          orderBy: { position: 'asc' },
          select: {
            position: true,
            percentage: true,
            evaluation: true,
            evaluation_note: true,
            ingredient: { select: { id: true, name: true } },
          },
        },
      },
    });

    if (!food) {
      res.status(404).json({ error: 'Food not found' });
      return;
    }

    const cheapestVariant = [...food.variants].sort(
      (a, b) => Number(a.price) / a.size_g - Number(b.price) / b.size_g,
    )[0];

    const leiPer100g = cheapestVariant
      ? (Number(cheapestVariant.price) / cheapestVariant.size_g) * 100
      : null;

    const tier =
      leiPer100g === null
        ? null
        : leiPer100g < 3
          ? 'budget'
          : leiPer100g < 6
            ? 'mid'
            : 'expensive';

    res.json({
      ...food,
      leiPer100g: leiPer100g ? Number(leiPer100g.toFixed(2)) : null,
      tier,
    });
  } catch (err) {
    next(err);
  }
};

export const updateFood = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  try {
    const id = Number(req.params.id);
    const userId = req.userId;
    const {
      foodName,
      brandName,
      foodType,
      kcalPer100g,
      sizeG,
      price,
      ingredientsRaw,
    } = req.body;
    const imageUrl: string | undefined = req.file?.path;

    const existing = await prisma.food.findUnique({
      where: { id },
      select: { added_by_user_id: true },
    });

    if (!existing) {
      res.status(404).json({ error: 'Food not found' });
      return;
    }

    if (existing.added_by_user_id !== userId) {
      res.status(403).json({ error: 'Not allowed' });
      return;
    }

    const brand = brandName
      ? await prisma.brand.upsert({
          where: { name: brandName },
          update: {},
          create: { name: brandName },
        })
      : null;

    const food = await prisma.food.update({
      where: { id },
      data: {
        ...(foodName ? { name: foodName } : {}),
        ...(brand ? { brand_id: brand.id } : {}),
        ...(foodType ? { type: foodType } : {}),
        ...(kcalPer100g !== undefined
          ? { kcal_per_100g: Number(kcalPer100g) }
          : {}),
        ...(ingredientsRaw !== undefined
          ? { ingredients_raw: ingredientsRaw || null }
          : {}),
      },
    });

    const sizeGNum = sizeG ? Number(sizeG) : undefined;
    const priceNum = price ? Number(price) : undefined;
    if (sizeGNum || priceNum || imageUrl) {
      await prisma.foodVariant.updateMany({
        where: { food_id: id },
        data: {
          ...(sizeGNum ? { size_g: sizeGNum } : {}),
          ...(priceNum ? { price: priceNum } : {}),
          ...(imageUrl ? { image_url: imageUrl } : {}),
        },
      });
    }

    res.json({ foodId: food.id });
  } catch (err) {
    next(err);
  }
};

export const deleteFood = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  try {
    const id = Number(req.params.id);
    const userId = req.userId;

    const existing = await prisma.food.findUnique({
      where: { id },
      select: { added_by_user_id: true },
    });

    if (!existing) {
      res.status(404).json({ error: 'Food not found' });
      return;
    }

    if (existing.added_by_user_id !== userId) {
      res.status(403).json({ error: 'Not allowed' });
      return;
    }

    await prisma.food.delete({ where: { id } });

    res.status(204).send();
  } catch (err) {
    next(err);
  }
};
