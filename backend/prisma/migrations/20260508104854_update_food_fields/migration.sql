/*
  Warnings:

  - The values [WET,DRY,SNACK] on the enum `FoodType` will be removed. If these variants are still used in the database, this will fail.

*/
-- AlterEnum
BEGIN;
CREATE TYPE "FoodType_new" AS ENUM ('WET_COMPLETE', 'DRY_COMPLETE', 'WET_COMPLEMENTARY', 'DRY_TREAT', 'WET_TREAT');
ALTER TABLE "Food" ALTER COLUMN "type" TYPE "FoodType_new" USING ("type"::text::"FoodType_new");
ALTER TYPE "FoodType" RENAME TO "FoodType_old";
ALTER TYPE "FoodType_new" RENAME TO "FoodType";
DROP TYPE "public"."FoodType_old";
COMMIT;

-- AlterTable
ALTER TABLE "Food" ALTER COLUMN "kcal_per_100g" DROP NOT NULL;

-- AlterTable
ALTER TABLE "FoodVariant" ADD COLUMN     "image_url" TEXT;
