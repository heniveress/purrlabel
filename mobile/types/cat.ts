export const CAT_GENDERS = [
  { value: 'FEMALE', label: '♀ Female' },
  { value: 'MALE', label: '♂ Male' },
] as const;

export const ACTIVITY_LEVELS = [
  { value: 'LOW', label: 'Low' },
  { value: 'MEDIUM', label: 'Medium' },
  { value: 'HIGH', label: 'High' },
] as const;

export type ActivityLevel = (typeof ACTIVITY_LEVELS)[number]['value'];
export type CatGender = (typeof CAT_GENDERS)[number]['value'];

export interface Cat {
  id: number;
  user_id: number;
  name: string;
  birth_date: string;
  weight_kg: number;
  gender: CatGender;
  is_neutered: boolean;
  activity_level: ActivityLevel;
  allergies: string | null;
  health_notes: string | null;
  breed: string | null;
  body_condition_score: number | null;
  image_url: string | null;
  created_at: string;
  updated_at: string;
}

export interface CreateCatBody {
  name: string;
  birth_date: string;
  weight_kg: number;
  gender: CatGender;
  is_neutered: boolean;
  activity_level: ActivityLevel;
  breed?: string;
  body_condition_score?: number;
  allergies?: string;
  health_notes?: string;
}

export type UpdateCatBody = Partial<CreateCatBody>;

export interface KcalResult {
  cat_id: number;
  name: string;
  weight_kg: number;
  daily_kcal: number;
  RER: number;
  multiplier: number;
}
