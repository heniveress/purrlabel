import 'dotenv/config';
import { createHash } from 'crypto';
import { Request, Response, NextFunction } from 'express';
import Anthropic from '@anthropic-ai/sdk';
import prisma from '../lib/prisma';
import { decryptCatFields } from '../lib/cat-crypto';
import { isStoredSignatureValid, resignFood } from '../lib/food-signing';
import { Prisma } from '../generated/prisma/client';
import { SCANNER_SYSTEM_PROMPT } from '../prompts/scannerPrompt';
import {
  ScanRequestBody,
  ScanResult,
  IngredientEvaluation,
} from '../types/scan.types';

// The default of 5 s can be too short for one upsert pair per ingredient.
const ANALYSIS_TX_TIMEOUT_MS = 15000;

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
      const found = await prisma.cat.findFirst({
        where: { id: catId, user_id: req.userId },
      });
      const cat = found ? decryptCatFields(found) : null;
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

        foodId = await prisma.$transaction(
          async (tx) => {
            // 1. Try to find existing food by ingredient hash
            let foodRecord = await tx.food.findFirst({
              where: { ingredients_hash: ingredientsHash },
            });

            // 2. Fall back to case-insensitive brand + name match
            if (!foodRecord) {
              foodRecord = await tx.food.findFirst({
                where: {
                  name: { equals: finalFoodName, mode: 'insensitive' },
                  brand: {
                    name: { equals: finalFoodBrand, mode: 'insensitive' },
                  },
                },
              });
            }

            const saveTags = async (fId: number) => {
              for (const tagName of scanResult.tags ?? []) {
                const tagRecord = await tx.tag.upsert({
                  where: { name: tagName },
                  create: { name: tagName },
                  update: {},
                });
                await tx.foodTag.upsert({
                  where: {
                    food_id_tag_id: { food_id: fId, tag_id: tagRecord.id },
                  },
                  create: { food_id: fId, tag_id: tagRecord.id },
                  update: {},
                });
              }
            };

            let verifiedBefore = false;
            let rewroteAll = false;

            if (foodRecord) {
              verifiedBefore = await isStoredSignatureValid(tx, foodRecord.id);
              await tx.food.update({
                where: { id: foodRecord.id },
                data: {
                  score: scanResult.score,
                  ingredients_raw: ocrText.trim(),
                  ingredients_hash: ingredientsHash,
                },
              });
              await saveTags(foodRecord.id);

              if (!verifiedBefore) {
                await replaceAnalysis(tx, foodRecord.id, scanResult);
                rewroteAll = true;
              } else {
                const analysisCount = await tx.foodIngredient.count({
                  where: { food_id: foodRecord.id },
                });
                if (analysisCount === 0) {
                  await saveAnalysis(tx, foodRecord.id, scanResult);
                }
              }
            } else {
              const brandRecord = await tx.brand.upsert({
                where: { name: finalFoodBrand },
                create: { name: finalFoodBrand },
                update: {},
              });

              foodRecord = await tx.food.create({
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
              await saveAnalysis(tx, foodRecord.id, scanResult);
              rewroteAll = true;
            }

            await resignFood(tx, foodRecord.id, {
              rewroteAll,
              verifiedBefore,
            });

            let variantId: number | null = null;
            if (weightGrams && price) {
              const variant = await tx.foodVariant.upsert({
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
            const recentScan = await tx.scanHistory.findFirst({
              where: {
                user_id: req.userId!,
                food_id: foodRecord.id,
                scanned_at: { gte: fiveMinutesAgo },
              },
            });

            if (!recentScan) {
              await tx.scanHistory.create({
                data: {
                  user_id: req.userId!,
                  cat_id: catId ?? null,
                  food_id: foodRecord.id,
                  food_variant_id: variantId,
                },
              });
            }

            return foodRecord.id;
          },
          { timeout: ANALYSIS_TX_TIMEOUT_MS },
        );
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

// Rewrites every signed field from the AI result, including ingredient rows
// that the result no longer contains.
async function replaceAnalysis(
  tx: Prisma.TransactionClient,
  foodId: number,
  scanResult: ScanResult,
): Promise<void> {
  await tx.foodIngredient.deleteMany({ where: { food_id: foodId } });
  await tx.food.update({
    where: { id: foodId },
    data: { score: scanResult.score },
  });
  await saveAnalysis(tx, foodId, scanResult);
}

async function saveAnalysis(
  tx: Prisma.TransactionClient,
  foodId: number,
  scanResult: ScanResult,
): Promise<void> {
  for (let i = 0; i < scanResult.ingredients.length; i++) {
    const ing = scanResult.ingredients[i];
    const ingredientRecord = await tx.ingredient.upsert({
      where: { name: ing.name },
      create: { name: ing.name },
      update: {},
    });
    await tx.foodIngredient.upsert({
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
    const tagRecord = await tx.tag.upsert({
      where: { name: tagName },
      create: { name: tagName },
      update: {},
    });
    await tx.foodTag.upsert({
      where: { food_id_tag_id: { food_id: foodId, tag_id: tagRecord.id } },
      create: { food_id: foodId, tag_id: tagRecord.id },
      update: {},
    });
  }

  await tx.food.update({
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

    // The request body is ignored on purpose: only AI output is stored and signed.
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
    await prisma.$transaction(
      async (tx) => {
        const verifiedBefore = await isStoredSignatureValid(tx, foodId);
        if (verifiedBefore) {
          await saveAnalysis(tx, foodId, scanResult);
        } else {
          await replaceAnalysis(tx, foodId, scanResult);
        }
        await resignFood(tx, foodId, {
          rewroteAll: !verifiedBefore,
          verifiedBefore,
        });
      },
      { timeout: ANALYSIS_TX_TIMEOUT_MS },
    );

    res.json({ status: 'saved' });
  } catch (err) {
    next(err);
  }
};
