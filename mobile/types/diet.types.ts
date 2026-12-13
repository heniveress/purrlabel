import { FoodType } from './food';

export type DietType = 'WET' | 'DRY' | 'COMBO';

export interface DietVariant {
  id: number;
  size_g: number;
  price: string;
  image_url: string | null;
  food: {
    id: number;
    name: string;
    type: FoodType;
    score: number | null;
    kcal_per_100g: string | null;
    brand: { id: number; name: string };
    signatureValid: boolean;
  };
}

export interface DietPlan {
  id: number;
  diet_type: DietType;
  wet_grams_override: string | null;
  dry_grams_override: string | null;
  updated_at: string;
  wet_variant: DietVariant | null;
  dry_variant: DietVariant | null;
}
