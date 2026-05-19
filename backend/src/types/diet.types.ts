import { DietType } from '../generated/prisma/enums';

export interface UpsertDietPlanBody {
  dietType: DietType;
  wetVariantId?: number;
  dryVariantId?: number;
  wetGramsOverride?: number;
  dryGramsOverride?: number;
}
