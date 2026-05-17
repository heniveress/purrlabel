/*
  Warnings:

  - The `evaluation` column on the `FoodIngredient` table would be dropped and recreated. This will lead to data loss if there is data in the column.

*/
-- CreateEnum
CREATE TYPE "IngredientEvaluation" AS ENUM ('GOOD', 'OK', 'BAD', 'DANGEROUS', 'NEUTRAL');

-- AlterTable
ALTER TABLE "FoodIngredient" DROP COLUMN "evaluation",
ADD COLUMN     "evaluation" "IngredientEvaluation";
