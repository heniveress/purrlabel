import * as SecureStore from 'expo-secure-store';
import { create } from 'zustand';

import { authService } from '@/services/auth.service';
import { AuthState } from '@/types/auth';

const TOKEN_KEY = 'auth_token';

export const useAuthStore = create<AuthState>((set) => ({
  token: null,
  user: null,
  isLoading: false,
  error: null,

  init: async () => {
    const token = await SecureStore.getItemAsync(TOKEN_KEY);
    if (token) set({ token });
  },

  login: async (email, password) => {
    set({ isLoading: true, error: null });
    try {
      const { token } = await authService.login(email, password);
      await SecureStore.setItemAsync(TOKEN_KEY, token);
      set({ token, isLoading: false });
    } catch (err) {
      set({ error: (err as Error).message, isLoading: false });
    }
  },

  register: async (username, email, password) => {
    set({ isLoading: true, error: null });
    try {
      const { token } = await authService.register(username, email, password);
      await SecureStore.setItemAsync(TOKEN_KEY, token);
      set({ token, isLoading: false });
    } catch (err) {
      set({ error: (err as Error).message, isLoading: false });
    }
  },

  logout: async () => {
    await SecureStore.deleteItemAsync(TOKEN_KEY);
    set({ token: null, user: null });
  },

  clearError: () => set({ error: null }),
}));
