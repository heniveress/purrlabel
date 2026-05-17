/*
  Warnings:

  - A unique constraint covering the columns `[food_id,size_g,price]` on the table `FoodVariant` will be added. If there are existing duplicate values, this will fail.

*/
-- CreateIndex
CREATE UNIQUE INDEX "FoodVariant_food_id_size_g_price_key" ON "FoodVariant"("food_id", "size_g", "price");
