import { create } from 'zustand';

import { FoodType } from '@/types/food';

export interface ScanPrefill {
  brand: string;
  foodName: string;
  foodType: FoodType;
  weightGrams: string;
  weightUnit: 'g' | 'kg';
  price: string;
  kcalPer100g: string;
}

interface ScanPrefillState {
  prefill: ScanPrefill | null;
  setPrefill: (data: ScanPrefill) => void;
  clearPrefill: () => void;
}

export const useScanPrefillStore = create<ScanPrefillState>((set) => ({
  prefill: null,
  setPrefill: (data) => set({ prefill: data }),
  clearPrefill: () => set({ prefill: null }),
}));
