-- CreateEnum
CREATE TYPE "DietType" AS ENUM ('WET', 'DRY', 'COMBO');

-- CreateTable
CREATE TABLE "DietPlan" (
    "id" SERIAL NOT NULL,
    "cat_id" INTEGER NOT NULL,
    "diet_type" "DietType" NOT NULL DEFAULT 'COMBO',
    "wet_variant_id" INTEGER,
    "dry_variant_id" INTEGER,
    "wet_grams_override" DECIMAL(65,30),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "DietPlan_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "DietPlan_cat_id_key" ON "DietPlan"("cat_id");

-- AddForeignKey
ALTER TABLE "DietPlan" ADD CONSTRAINT "DietPlan_cat_id_fkey" FOREIGN KEY ("cat_id") REFERENCES "Cat"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DietPlan" ADD CONSTRAINT "DietPlan_wet_variant_id_fkey" FOREIGN KEY ("wet_variant_id") REFERENCES "FoodVariant"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DietPlan" ADD CONSTRAINT "DietPlan_dry_variant_id_fkey" FOREIGN KEY ("dry_variant_id") REFERENCES "FoodVariant"("id") ON DELETE SET NULL ON UPDATE CASCADE;
