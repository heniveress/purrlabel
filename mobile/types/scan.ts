export type IngredientEvaluation = 'GOOD' | 'OK' | 'BAD' | 'DANGEROUS' | 'NEUTRAL';
export type ScoreBadge = 'Bad' | 'OK' | 'Great';
export type PriceValueLabel = 'Great value' | 'Good value' | 'Average value' | 'Poor value';

export interface ScanIngredient {
  name: string;
  percentage: number | null;
  evaluation: IngredientEvaluation;
  note: string;
}

export interface ScanResult {
  score: number;
  badge: ScoreBadge;
  summary: string;
  longTermWarning: string | null;
  feedingGuideline: string | null;
  ingredientSplittingDetected: boolean;
  ingredients: ScanIngredient[];
  allergyWarning: string | null;
  priceValueLabel: PriceValueLabel | null;
  foodName: string;
  foodBrand: string;
}

export interface InfoCard {
  key: string;
  icon: string;
  title: string;
  text: string;
  bg: string;
  border: string;
}
