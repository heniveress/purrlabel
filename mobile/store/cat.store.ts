import * as SecureStore from 'expo-secure-store';
import { create } from 'zustand';

import api from '@/services/api';
import { Cat, CreateCatBody, KcalResult, UpdateCatBody } from '@/types/cat';

const ACTIVE_CAT_KEY = 'active_cat_id';

interface CatState {
  cats: Cat[];
  activeCatId: number | null;
  isLoading: boolean;
  error: string | null;

  fetchCats: () => Promise<void>;
  setActiveCat: (id: number) => Promise<void>;
  createCat: (body: CreateCatBody, imageUri?: string) => Promise<Cat>;
  updateCat: (id: number, body: UpdateCatBody, imageUri?: string) => Promise<Cat>;
  deleteCat: (id: number) => Promise<void>;
  getKcal: (id: number) => Promise<KcalResult>;
  clearError: () => void;
}

function buildCatFormData(body: CreateCatBody, imageUri?: string): FormData {
  const form = new FormData();
  form.append('name', body.name);
  form.append('birth_date', body.birth_date);
  form.append('weight_kg', String(body.weight_kg));
  form.append('gender', body.gender);
  form.append('is_neutered', String(body.is_neutered));
  form.append('activity_level', body.activity_level);
  if (body.breed) form.append('breed', body.breed);
  if (body.body_condition_score != null)
    form.append('body_condition_score', String(body.body_condition_score));
  if (body.allergies !== undefined) form.append('allergies', body.allergies);
  if (body.health_notes !== undefined) form.append('health_notes', body.health_notes);
  if (imageUri) {
    const filename = imageUri.split('/').pop() ?? 'photo.jpg';
    const ext = (filename.split('.').pop() ?? 'jpg').toLowerCase();
    form.append('image', { uri: imageUri, name: filename, type: `image/${ext}` } as any);
  }
  return form;
}

export const useCatStore = create<CatState>((set, get) => ({
  cats: [],
  activeCatId: null,
  isLoading: false,
  error: null,

  fetchCats: async () => {
    set({ isLoading: true, error: null });
    try {
      const { data } = await api.get<Cat[]>('/cats');
      const saved = await SecureStore.getItemAsync(ACTIVE_CAT_KEY);
      const savedNum = saved ? parseInt(saved, 10) : null;
      const activeCatId =
        savedNum && data.find((c) => c.id === savedNum) ? savedNum : (data[0]?.id ?? null);
      set({ cats: data, activeCatId });
    } catch (err: any) {
      set({ error: err.response?.data?.error ?? err.message ?? 'Failed to load cats.' });
    } finally {
      set({ isLoading: false });
    }
  },

  setActiveCat: async (id) => {
    set({ activeCatId: id });
    await SecureStore.setItemAsync(ACTIVE_CAT_KEY, String(id));
  },

  createCat: async (body, imageUri) => {
    set({ isLoading: true, error: null });
    try {
      const form = buildCatFormData(body, imageUri);
      const { data } = await api.post<Cat>('/cats', form, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      if (get().activeCatId === null) {
        await SecureStore.setItemAsync(ACTIVE_CAT_KEY, String(data.id));
      }
      set((state) => ({
        cats: [...state.cats, data],
        activeCatId: state.activeCatId ?? data.id,
      }));
      return data;
    } catch (err: any) {
      set({ error: err.response?.data?.error ?? err.message ?? 'Failed to create cat.' });
      throw err;
    } finally {
      set({ isLoading: false });
    }
  },

  updateCat: async (id, body, imageUri) => {
    set({ isLoading: true, error: null });
    try {
      const form = buildCatFormData(body as CreateCatBody, imageUri);
      const { data } = await api.patch<Cat>(`/cats/${id}`, form, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      set((state) => ({ cats: state.cats.map((c) => (c.id === id ? data : c)) }));
      return data;
    } catch (err: any) {
      set({ error: err.response?.data?.error ?? err.message ?? 'Failed to update cat.' });
      throw err;
    } finally {
      set({ isLoading: false });
    }
  },

  deleteCat: async (id) => {
    set({ isLoading: true, error: null });
    try {
      await api.delete(`/cats/${id}`);
      set((state) => ({
        cats: state.cats.filter((c) => c.id !== id),
        activeCatId:
          state.activeCatId === id
            ? (state.cats.find((c) => c.id !== id)?.id ?? null)
            : state.activeCatId,
      }));
    } catch (err: any) {
      set({ error: err.response?.data?.error ?? err.message ?? 'Failed to delete cat.' });
      throw err;
    } finally {
      set({ isLoading: false });
    }
  },

  getKcal: async (id) => {
    try {
      const { data } = await api.get<KcalResult>(`/cats/${id}/kcal`);
      return data;
    } catch (err: any) {
      set({ error: err.response?.data?.error ?? err.message ?? 'Failed to calculate kcal.' });
      throw err;
    }
  },

  clearError: () => set({ error: null }),
}));
