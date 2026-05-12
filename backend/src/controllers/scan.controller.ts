import 'dotenv/config';
import { createHash } from 'crypto';
import { Request, Response, NextFunction } from 'express';
import Anthropic from '@anthropic-ai/sdk';
import prisma from '../lib/prisma';
import { SCANNER_SYSTEM_PROMPT } from '../prompts/scannerPrompt';
import {
  ScanRequestBody,
  ScanResult,
  IngredientEvaluation,
} from '../types/scan.types';

function hashIngredients(raw: string): string {
  const normalized = raw.toLowerCase().replace(/\s+/g, ' ').trim();
  return createHash('sha256').update(normalized).digest('hex');
}

const anthropic = new Anthropic({
  apiKey: process.env.ANTHROPIC_API_KEY,
});

export const translateFoodName = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  try {
    const { foodName } = req.body as { foodName: string };
    if (!foodName?.trim()) {
      res.status(400).json({ error: 'foodName is required' });
      return;
    }
    const response = await anthropic.messages.create({
      model: 'claude-haiku-4-5-20251001',
      max_tokens: 128,
      messages: [
        {
          role: 'user',
          content: `Translate this cat food product name from Romanian to English. Return only the translated name, no explanation: "${foodName.trim()}"`,
        },
      ],
    });
    const translated = response.content
      .filter((block): block is Anthropic.TextBlock => block.type === 'text')
      .map((block) => block.text)
      .join('')
      .trim();
    res.json({ translated });
  } catch (err) {
    next(err);
  }
};

export const scanIngredients = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  try {
    const {
      ocrText,
      catId,
      price,
      weightGrams,
      kcalPer100g,
      foodType,
      brand,
      foodName,
    } = req.body as ScanRequestBody;

    if (!ocrText || ocrText.trim().length === 0) {
      res.status(400).json({ error: 'ocrText is required' });
      return;
    }

    let catContext = '';
    if (catId) {
      const cat = await prisma.cat.findFirst({
        where: { id: catId, user_id: req.userId },
      });
      if (cat) {
        catContext = `
            Active cat: ${cat.name}
            Known allergies: ${cat.allergies ?? 'none'}
            Health notes: ${cat.health_notes ?? 'none'}
            `;
      }
    }

    let priceContext = '';
    if (price && weightGrams) {
      const leiPer100g = ((price / weightGrams) * 100).toFixed(2);
      priceContext = `\nProduct price: ${price} lei, weight: ${weightGrams}g (${leiPer100g} lei/100g)`;
    }

    const foodTypeContext = foodType
      ? `\nFood type selected by user: ${foodType}`
      : '';

    const userMessage = `${catContext}${priceContext}${foodTypeContext}

        Ingredient list:
        ${ocrText.trim()}`;

    const response = await anthropic.messages.create({
      model: 'claude-haiku-4-5-20251001',
      max_tokens: 8192,
      system: SCANNER_SYSTEM_PROMPT,
      messages: [{ role: 'user', content: userMessage }],
    });

    const rawText = response.content
      .filter((block): block is Anthropic.TextBlock => block.type === 'text')
      .map((block) => block.text)
      .join('');

    const jsonMatch = rawText.match(/\{[\s\S]*\}/);
    if (!jsonMatch) {
      console.error('Claude returned no valid JSON:', rawText);
      res
        .status(500)
        .json({ error: 'AI returned an unexpected response format' });
      return;
    }

    let scanResult: ScanResult;
    try {
      scanResult = JSON.parse(jsonMatch[0]);
    } catch {
      console.error('Claude returned invalid JSON:', rawText);
      res
        .status(500)
        .json({ error: 'AI returned an unexpected response format' });
      return;
    }

    const finalFoodName = foodName ?? scanResult.foodName;
    const finalFoodBrand = brand ? brand.trim() : scanResult.foodBrand?.trim();

    let foodId: number | null = null;

    if (foodType && finalFoodName && finalFoodBrand) {
      try {
        const ingredientsHash = hashIngredients(ocrText.trim());

        // 1. Try to find existing food by ingredient hash
        let foodRecord = await prisma.food.findFirst({
          where: { ingredients_hash: ingredientsHash },
        });

        // 2. Fall back to case-insensitive brand + name match
        if (!foodRecord) {
          foodRecord = await prisma.food.findFirst({
            where: {
              name: { equals: finalFoodName, mode: 'insensitive' },
              brand: { name: { equals: finalFoodBrand, mode: 'insensitive' } },
            },
          });
        }

        const saveTags = async (fId: number) => {
          for (const tagName of scanResult.tags ?? []) {
            const tagRecord = await prisma.tag.upsert({
              where: { name: tagName },
              create: { name: tagName },
              update: {},
            });
            await prisma.foodTag.upsert({
              where: { food_id_tag_id: { food_id: fId, tag_id: tagRecord.id } },
              create: { food_id: fId, tag_id: tagRecord.id },
              update: {},
            });
          }
        };

        if (foodRecord) {
          await prisma.food.update({
            where: { id: foodRecord.id },
            data: {
              score: scanResult.score,
              ingredients_raw: ocrText.trim(),
              ingredients_hash: ingredientsHash,
            },
          });
          await saveTags(foodRecord.id);
        } else {
          const brandRecord = await prisma.brand.upsert({
            where: { name: finalFoodBrand },
            create: { name: finalFoodBrand },
            update: {},
          });

          foodRecord = await prisma.food.create({
            data: {
              name: finalFoodName,
              brand_id: brandRecord.id,
              type: foodType,
              ingredients_raw: ocrText.trim(),
              ingredients_hash: ingredientsHash,
              score: scanResult.score,
              kcal_per_100g: kcalPer100g ?? null,
              added_by_user_id: req.userId,
            },
          });
          await saveTags(foodRecord.id);
        }

        foodId = foodRecord.id;

        const analysisCount = await prisma.foodIngredient.count({
          where: { food_id: foodRecord.id },
        });
        if (analysisCount === 0) {
          await saveAnalysis(foodRecord.id, scanResult);
        }

        let variantId: number | null = null;
        if (weightGrams && price) {
          const variant = await prisma.foodVariant.upsert({
            where: {
              food_id_size_g_price: {
                food_id: foodRecord.id,
                size_g: weightGrams,
                price: price,
              },
            },
            create: {
              food_id: foodRecord.id,
              size_g: weightGrams,
              price: price,
            },
            update: {},
          });
          variantId = variant.id;
        }

        const fiveMinutesAgo = new Date(Date.now() - 5 * 60 * 1000);
        const recentScan = await prisma.scanHistory.findFirst({
          where: {
            user_id: req.userId!,
            food_id: foodRecord.id,
            scanned_at: { gte: fiveMinutesAgo },
          },
        });

        if (!recentScan) {
          await prisma.scanHistory.create({
            data: {
              user_id: req.userId!,
              cat_id: catId ?? null,
              food_id: foodRecord.id,
              food_variant_id: variantId,
            },
          });
        }
      } catch (dbErr) {
        console.error('Failed to save scan to DB:', dbErr);
      }
    }

    res.json({
      ...scanResult,
      foodName: finalFoodName,
      foodBrand: finalFoodBrand,
      ...(weightGrams ? { weightGrams } : {}),
      ...(foodId ? { foodId } : {}),
    });
  } catch (err) {
    next(err);
  }
};

async function saveAnalysis(
  foodId: number,
  scanResult: ScanResult,
): Promise<void> {
  for (let i = 0; i < scanResult.ingredients.length; i++) {
    const ing = scanResult.ingredients[i];
    const ingredientRecord = await prisma.ingredient.upsert({
      where: { name: ing.name },
      create: { name: ing.name },
      update: {},
    });
    await prisma.foodIngredient.upsert({
      where: {
        food_id_ingredient_id: {
          food_id: foodId,
          ingredient_id: ingredientRecord.id,
        },
      },
      create: {
        food_id: foodId,
        ingredient_id: ingredientRecord.id,
        position: i,
        percentage: ing.percentage ?? null,
        evaluation: (ing.evaluation as IngredientEvaluation) ?? null,
        evaluation_note: ing.note || null,
      },
      update: {
        position: i,
        percentage: ing.percentage ?? null,
        evaluation: (ing.evaluation as IngredientEvaluation) ?? null,
        evaluation_note: ing.note || null,
      },
    });
  }

  for (const tagName of scanResult.tags ?? []) {
    const tagRecord = await prisma.tag.upsert({
      where: { name: tagName },
      create: { name: tagName },
      update: {},
    });
    await prisma.foodTag.upsert({
      where: { food_id_tag_id: { food_id: foodId, tag_id: tagRecord.id } },
      create: { food_id: foodId, tag_id: tagRecord.id },
      update: {},
    });
  }

  await prisma.food.update({
    where: { id: foodId },
    data: {
      score_breakdown: {
        summary: scanResult.summary,
        longTermWarning: scanResult.longTermWarning,
        feedingGuideline: scanResult.feedingGuideline,
        allergyWarning: scanResult.allergyWarning,
        priceValueLabel: scanResult.priceValueLabel,
        ingredientSplittingDetected: scanResult.ingredientSplittingDetected,
      },
    },
  });
}

export const analyzeFood = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  try {
    const foodId = parseInt(req.params.foodId as string, 10);
    if (isNaN(foodId)) {
      res.status(400).json({ error: 'Invalid food id' });
      return;
    }

    const existingCount = await prisma.foodIngredient.count({
      where: { food_id: foodId },
    });
    if (existingCount > 0) {
      res.json({ status: 'exists' });
      return;
    }

    const body = req.body as Partial<ScanResult>;

    if (body?.ingredients && body.ingredients.length > 0) {
      await saveAnalysis(foodId, body as ScanResult);
    } else {
      const food = await prisma.food.findUnique({
        where: { id: foodId },
        select: { ingredients_raw: true, type: true },
      });

      if (!food?.ingredients_raw) {
        res
          .status(400)
          .json({ error: 'No ingredient data available for re-analysis' });
        return;
      }

      const aiResponse = await anthropic.messages.create({
        model: 'claude-haiku-4-5-20251001',
        max_tokens: 8192,
        system: SCANNER_SYSTEM_PROMPT,
        messages: [
          {
            role: 'user',
            content: `Food type: ${food.type}\n\nIngredient list:\n${food.ingredients_raw}`,
          },
        ],
      });

      const rawText = aiResponse.content
        .filter((b): b is Anthropic.TextBlock => b.type === 'text')
        .map((b) => b.text)
        .join('');

      const jsonMatch = rawText.match(/\{[\s\S]*\}/);
      if (!jsonMatch) {
        res
          .status(500)
          .json({ error: 'AI returned an unexpected response format' });
        return;
      }

      const scanResult: ScanResult = JSON.parse(jsonMatch[0]);
      await saveAnalysis(foodId, scanResult);
    }

    res.json({ status: 'saved' });
  } catch (err) {
    next(err);
  }
};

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
            brand: { select: { name: true } },
            ingredients: {
              orderBy: { position: 'asc' },
              select: {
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
            id: true,
            name: true,
            score: true,
            brand: { select: { name: true } },
          },
        },
        food_variant: {
          select: { size_g: true, price: true },
        },
      },
    });
    res.json(scans);
  } catch (err) {
    next(err);
  }
};
