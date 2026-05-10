import { FoodType, IngredientEvaluation } from '../generated/prisma/enums';

export type { FoodType, IngredientEvaluation };

export type ScoreBadge = 'Bad' | 'OK' | 'Great';

export type PriceValueLabel =
  | 'Great value'
  | 'Good value'
  | 'Average value'
  | 'Poor value';

export interface ScanIngredient {
  name: string;
  percentage: number | null;
  evaluation: IngredientEvaluation;
  note: string;
}

export interface ScanResult {
  foodName: string;
  foodBrand: string;
  score: number;
  badge: ScoreBadge;
  summary: string;
  longTermWarning: string | null;
  feedingGuideline: string | null;
  ingredientSplittingDetected: boolean;
  ingredients: ScanIngredient[];
  allergyWarning: string | null;
  priceValueLabel: PriceValueLabel | null;
}

export interface ScanRequestBody {
  ocrText: string;
  catId?: number;
  price?: number;
  weightGrams?: number;
  foodType?: FoodType;
  brand?: string;
  foodName?: string;
}
