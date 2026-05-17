import { FoodType, IngredientEvaluation } from '../generated/prisma/enums';

export interface CreateFoodBody {
  brandName: string;
  foodName: string;
  foodType: FoodType;
  ingredientsRaw: string;
  score?: number;
  scoreBreakdown?: object;
  ingredients: FoodIngredientInput[];
  tags?: string[];
  sizeG: number;
  price: number;
  kcalPer100g?: number;
  imageUrl?: string;
  catId?: number;
}

export interface FoodIngredientInput {
  name: string;
  position: number;
  percentage?: number;
  evaluation?: IngredientEvaluation;
  evaluationNote?: string;
}

export type CreateFoodManualBody = {
  brandName: string;
  foodName: string;
  foodType: FoodType;
  sizeG: number;
  price: number;
  kcalPer100g?: number;
  imageUrl?: string;
};
