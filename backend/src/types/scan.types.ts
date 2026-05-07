export type IngredientEvaluation =
  | 'good'
  | 'ok'
  | 'bad'
  | 'dangerous'
  | 'neutral';

export type ScoreBadge = 'Bad' | 'OK' | 'Great';

export type PriceValueLabel =
  | 'Great value'
  | 'Good value'
  | 'Average value'
  | 'Poor value';

export type FoodType =
  | 'wet_complete'
  | 'dry_complete'
  | 'wet_complementary'
  | 'dry_treat'
  | 'wet_treat';

export interface ScanIngredient {
  name: string;
  percentage: number | null;
  evaluation: IngredientEvaluation;
  note: string;
}

export interface ScanResult {
  score: number;
  badge: 'Bad' | 'OK' | 'Great';
  summary: string;
  longTermWarning: string | null;
  feedingGuideline: string | null;
  ingredientSplittingDetected: boolean;
  ingredients: ScanIngredient[];
  allergyWarning: string | null;
  priceValueLabel:
    | 'Great value'
    | 'Good value'
    | 'Average value'
    | 'Poor value'
    | null;
}

export interface ScanRequestBody {
  ocrText: string;
  catId?: number;
  price?: number;
  weightGrams?: number;
  foodType?: FoodType;
}
