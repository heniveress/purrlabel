-- DropForeignKey
ALTER TABLE "Cat" DROP CONSTRAINT "Cat_user_id_fkey";

-- DropForeignKey
ALTER TABLE "FoodIngredient" DROP CONSTRAINT "FoodIngredient_food_id_fkey";

-- DropForeignKey
ALTER TABLE "FoodTag" DROP CONSTRAINT "FoodTag_food_id_fkey";

-- DropForeignKey
ALTER TABLE "FoodVariant" DROP CONSTRAINT "FoodVariant_food_id_fkey";

-- DropForeignKey
ALTER TABLE "ScanHistory" DROP CONSTRAINT "ScanHistory_food_id_fkey";

-- DropForeignKey
ALTER TABLE "ScanHistory" DROP CONSTRAINT "ScanHistory_user_id_fkey";

-- AddForeignKey
ALTER TABLE "Cat" ADD CONSTRAINT "Cat_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FoodVariant" ADD CONSTRAINT "FoodVariant_food_id_fkey" FOREIGN KEY ("food_id") REFERENCES "Food"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FoodIngredient" ADD CONSTRAINT "FoodIngredient_food_id_fkey" FOREIGN KEY ("food_id") REFERENCES "Food"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FoodTag" ADD CONSTRAINT "FoodTag_food_id_fkey" FOREIGN KEY ("food_id") REFERENCES "Food"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ScanHistory" ADD CONSTRAINT "ScanHistory_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ScanHistory" ADD CONSTRAINT "ScanHistory_food_id_fkey" FOREIGN KEY ("food_id") REFERENCES "Food"("id") ON DELETE CASCADE ON UPDATE CASCADE;
