import { ActivityLevel, Gender } from '../generated/prisma/enums';

export interface CreateCatBody {
  name: string;
  birth_date: string;
  weight_kg: number | string;
  gender: Gender;
  is_neutered: boolean | string;
  activity_level: ActivityLevel;
  breed?: string;
  body_condition_score?: number | string;
  allergies?: string;
  health_notes?: string;
}

export interface UpdateCatBody {
  name?: string;
  birth_date?: string;
  weight_kg?: number | string;
  gender?: Gender;
  is_neutered?: boolean | string;
  activity_level?: ActivityLevel;
  breed?: string;
  body_condition_score?: number | string;
  allergies?: string;
  health_notes?: string;
}
