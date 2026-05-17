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
