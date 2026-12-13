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
  weightGrams?: number;
  foodId?: number;
}

export interface ScanDetailResult extends ScanResult {
  foodId: number;
  analyzed: boolean;
  signatureValid: boolean;
}

export interface InfoCard {
  key: string;
  icon: string;
  title: string;
  text: string;
  bg: string;
  border: string;
}

export interface RecentScan {
  id: number;
  scanned_at: string;
  food: {
    id: number;
    name: string;
    score: number | null;
    brand: { name: string };
    signatureValid: boolean;
  };
  food_variant: { size_g: number; price: number } | null;
}
