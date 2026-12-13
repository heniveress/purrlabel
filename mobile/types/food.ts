export const FOOD_TYPES = [
  { value: 'WET_COMPLETE', label: 'Wet – Complete' },
  { value: 'WET_COMPLEMENTARY', label: 'Wet – Complementary' },
  { value: 'DRY_COMPLETE', label: 'Dry – Complete' },
  { value: 'WET_TREAT', label: 'Wet Treat' },
  { value: 'DRY_TREAT', label: 'Dry Treat' },
] as const;

export type FoodType = (typeof FOOD_TYPES)[number]['value'];

export type TierFilter = 'all' | 'budget' | 'mid' | 'expensive';
export type TypeFilter = 'all' | 'wet' | 'dry';

export const TIER_CHIPS: { label: string; value: TierFilter }[] = [
  { label: 'All', value: 'all' },
  { label: 'Budget', value: 'budget' },
  { label: 'Mid', value: 'mid' },
  { label: 'Expensive', value: 'expensive' },
];

export const TYPE_CHIPS: { label: string; value: TypeFilter }[] = [
  { label: 'All', value: 'all' },
  { label: 'Wet', value: 'wet' },
  { label: 'Dry', value: 'dry' },
];

export const FOOD_TYPE_VALUES = FOOD_TYPES.map((ft) => ft.value) as [FoodType, ...FoodType[]];
export interface FoodVariant {
  id: number;
  size_g: number;
  price: number;
  image_url: string | null;
}

export interface FoodItem {
  id: number;
  name: string;
  type: FoodType;
  score: number | null;
  kcal_per_100g: number | null;
  brand: { id: number; name: string };
  variants: FoodVariant[];
  leiPer100g: number | null;
  tier: 'budget' | 'mid' | 'expensive' | null;
  signatureValid: boolean;
}

export interface FoodDetailIngredient {
  position: number;
  percentage: number | null;
  evaluation: 'GOOD' | 'OK' | 'BAD' | 'DANGEROUS' | 'NEUTRAL' | null;
  evaluation_note: string | null;
  ingredient: { id: number; name: string };
}

export interface FoodDetail {
  id: number;
  name: string;
  type: FoodType;
  score: number | null;
  score_breakdown: any | null;
  kcal_per_100g: number | null;
  ingredients_raw: string | null;
  added_by_user_id: string | null;
  brand: { id: number; name: string };
  variants: { id: number; size_g: number; price: number; image_url: string | null }[];
  tags: { tag: { id: number; name: string } }[];
  ingredients: FoodDetailIngredient[];
  leiPer100g: number | null;
  tier: 'budget' | 'mid' | 'expensive' | null;
  signatureValid: boolean;
}
