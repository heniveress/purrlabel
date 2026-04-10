import { create } from 'zustand';

import { authService } from '@/services/auth.service';
import { AuthState } from '@/types/auth';

export const useAuthStore = create<AuthState>((set) => ({
  token: null,
  user: null,
  isLoading: false,
  error: null,

  login: async (email, password) => {
    set({ isLoading: true, error: null });
    try {
      const { token } = await authService.login(email, password);
      set({ token, isLoading: false });
    } catch (err) {
      set({ error: (err as Error).message, isLoading: false });
    }
  },

  register: async (username, email, password) => {
    set({ isLoading: true, error: null });
    try {
      const { token } = await authService.register(username, email, password);
      set({ token, isLoading: false });
    } catch (err) {
      set({ error: (err as Error).message, isLoading: false });
    }
  },

  logout: () => set({ token: null, user: null }),
  clearError: () => set({ error: null }),
}));
