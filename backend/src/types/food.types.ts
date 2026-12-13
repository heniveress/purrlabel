import { FoodType } from '../generated/prisma/enums';

export interface CreateFoodBody {
  brandName: string;
  foodName: string;
  foodType: FoodType;
  ingredientsRaw: string;
  tags?: string[];
  sizeG: number;
  price: number;
  kcalPer100g?: number;
  imageUrl?: string;
  catId?: number;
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
