/*
  Warnings:

  - You are about to drop the column `sex` on the `Cat` table. All the data in the column will be lost.
  - Added the required column `gender` to the `Cat` table without a default value. This is not possible if the table is not empty.
  - Made the column `kcal_per_100g` on table `Food` required. This step will fail if there are existing NULL values in that column.

*/
-- CreateEnum
CREATE TYPE "Gender" AS ENUM ('MALE', 'FEMALE');

-- AlterTable
ALTER TABLE "Cat" DROP COLUMN "sex",
ADD COLUMN     "body_condition_score" INTEGER,
ADD COLUMN     "gender" "Gender" NOT NULL;

-- AlterTable
ALTER TABLE "Food" ALTER COLUMN "kcal_per_100g" SET NOT NULL;

-- DropEnum
DROP TYPE "Sex";
