export interface CreateCatBody {
  name: string;
  birth_date: string;
  weight_kg: number;
  sex: 'MALE' | 'FEMALE';
  is_neutered: boolean | string;
  activity_level: 'LOW' | 'MEDIUM' | 'HIGH';
  allergies?: string;
  health_notes?: string;
}

export interface UpdateCatBody {
  name?: string;
  birth_date?: string;
  weight_kg?: number;
  sex?: 'MALE' | 'FEMALE';
  is_neutered?: boolean | string;
  activity_level?: 'LOW' | 'MEDIUM' | 'HIGH';
  allergies?: string;
  health_notes?: string;
}
