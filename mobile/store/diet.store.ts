import { create } from 'zustand';

import api from '@/services/api';
import { DietPlan, DietType } from '@/types/diet.types';

export interface UpsertDietPlanBody {
  dietType: DietType;
  wetVariantId?: number;
  dryVariantId?: number;
  wetGramsOverride?: number;
  dryGramsOverride?: number;
}

interface DietState {
  plan: DietPlan | null;
  isLoading: boolean;
  error: string | null;

  fetchPlan: (catId: number) => Promise<void>;
  upsertPlan: (catId: number, body: UpsertDietPlanBody) => Promise<void>;
  clearPlan: () => void;
  clearError: () => void;
}

export const useDietStore = create<DietState>((set) => ({
  plan: null,
  isLoading: false,
  error: null,

  fetchPlan: async (catId) => {
    set({ isLoading: true, error: null });
    try {
      const { data } = await api.get<DietPlan>(`/diet-plan/${catId}`);
      set({ plan: data });
    } catch (err: any) {
      if (err.response?.status === 404) {
        set({ plan: null });
      } else {
        set({ error: err.response?.data?.error ?? err.message ?? 'Could not load diet plan.' });
      }
    } finally {
      set({ isLoading: false });
    }
  },

  upsertPlan: async (catId, body) => {
    try {
      // Fire-and-forget: we intentionally do NOT update plan in the store here.
      // The local UI state (grams, variants) lives on the screen.
      // plan is only synced from the server on fetchPlan (focus / cat switch).
      await api.put<DietPlan>(`/diet-plan/${catId}`, body);
    } catch (err: any) {
      set({ error: err.response?.data?.error ?? err.message ?? 'Failed to save diet plan.' });
    }
  },

  clearPlan: () => set({ plan: null, error: null }),

  clearError: () => set({ error: null }),
}));
