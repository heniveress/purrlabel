import 'dotenv/config';
import { Request, Response, NextFunction } from 'express';
import Anthropic from '@anthropic-ai/sdk';
import prisma from '../lib/prisma';
import { SCANNER_SYSTEM_PROMPT } from '../prompts/scannerPrompt';
import { ScanRequestBody, ScanResult } from '../types/scan.types';

const anthropic = new Anthropic({
  apiKey: process.env.ANTHROPIC_API_KEY,
});

export const scanIngredients = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  try {
    const { ocrText, catId, price, weightGrams, foodType, brand, foodName } =
      req.body as ScanRequestBody;

    if (!ocrText || ocrText.trim().length === 0) {
      res.status(400).json({ error: 'ocrText is required' });
      return;
    }

    // Build cat context if catId was provided
    let catContext = '';
    if (catId) {
      const cat = await prisma.cat.findFirst({
        where: {
          id: catId,
          user_id: req.userId,
        },
      });

      if (cat) {
        catContext = `
            Active cat: ${cat.name}
            Known allergies: ${cat.allergies ?? 'none'}
            Health notes: ${cat.health_notes ?? 'none'}
            `;
      }
    }

    // Build price context if provided
    let priceContext = '';
    if (price && weightGrams) {
      const leiPer100g = ((price / weightGrams) * 100).toFixed(2);
      priceContext = `\nProduct price: ${price} lei, weight: ${weightGrams}g (${leiPer100g} lei/100g)`;
    }

    // Build food type context if provided
    const foodTypeContext = foodType
      ? `\nFood type selected by user: ${foodType}`
      : '';

    // Build the user message
    const userMessage = `${catContext}${priceContext}${foodTypeContext}

        Ingredient list:
        ${ocrText.trim()}`;

    // Call Claude API
    const response = await anthropic.messages.create({
      model: 'claude-haiku-4-5-20251001',
      max_tokens: 4096,
      system: SCANNER_SYSTEM_PROMPT,
      messages: [
        {
          role: 'user',
          content: userMessage,
        },
      ],
    });

    // Extract text content from response
    const rawText = response.content
      .filter((block): block is Anthropic.TextBlock => block.type === 'text')
      .map((block) => block.text)
      .join('');

    // Strip markdown fences in case Claude wraps the JSON despite instructions
    const cleaned = rawText
      .replace(/^```(?:json)?\s*/i, '')
      .replace(/\s*```$/i, '')
      .trim();

    // Parse JSON
    let scanResult: ScanResult;
    try {
      scanResult = JSON.parse(cleaned);
    } catch {
      console.error('Claude returned invalid JSON:', rawText);
      res
        .status(500)
        .json({ error: 'AI returned an unexpected response format' });
      return;
    }

    res.json({
      ...scanResult,
      foodName: foodName ?? scanResult.foodName,
      foodBrand: brand ?? scanResult.foodBrand,
    });
  } catch (err) {
    next(err);
  }
};
