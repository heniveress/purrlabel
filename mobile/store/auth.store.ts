import * as SecureStore from 'expo-secure-store';
import { create } from 'zustand';

import api from '@/services/api';
import { authService } from '@/services/auth.service';
import { AuthState, UserResponse } from '@/types/auth';

const TOKEN_KEY = 'auth_token';

export const useAuthStore = create<AuthState>((set) => ({
  token: null,
  user: null,
  isLoading: false,
  error: null,

  // At apps start: if token exists, download user data
  init: async () => {
    const token = await SecureStore.getItemAsync(TOKEN_KEY);
    if (!token) return;
    set({ token });
    try {
      const user = await authService.me();
      set({ user });
    } catch {
      await SecureStore.deleteItemAsync(TOKEN_KEY);
      set({ token: null });
    }
  },

  login: async (email, password) => {
    set({ isLoading: true, error: null });
    try {
      const { token } = await authService.login(email, password);
      await SecureStore.setItemAsync(TOKEN_KEY, token);
      set({ token });
      const user = await authService.me();
      set({ user, isLoading: false });
    } catch (err) {
      set({ error: (err as Error).message, isLoading: false });
    }
  },

  register: async (username, email, password) => {
    set({ isLoading: true, error: null });
    try {
      const { token } = await authService.register(username, email, password);
      await SecureStore.setItemAsync(TOKEN_KEY, token);
      set({ token });
      const user = await authService.me();
      set({ user, isLoading: false });
    } catch (err) {
      set({ error: (err as Error).message, isLoading: false });
    }
  },

  logout: async () => {
    await SecureStore.deleteItemAsync(TOKEN_KEY);
    set({ token: null, user: null });
  },

  deleteAccount: async () => {
    set({ isLoading: true, error: null });
    try {
      await api.delete('/users/me');
      await SecureStore.deleteItemAsync(TOKEN_KEY);
      set({ token: null, user: null, isLoading: false });
    } catch (err: any) {
      set({
        error: err.response?.data?.error ?? err.message ?? 'Failed to delete account.',
        isLoading: false,
      });
      throw err;
    }
  },

  updateUsername: async (username) => {
    set({ isLoading: true, error: null });
    try {
      const { data } = await api.patch<UserResponse>('/users/me', { username });
      set((state) => ({
        user: state.user ? { ...state.user, username: data.username } : null,
        isLoading: false,
      }));
    } catch (err: any) {
      set({
        error: err.response?.data?.error ?? err.message ?? 'Failed to update username.',
        isLoading: false,
      });
      throw err;
    }
  },

  // Setting screen uses it after update
  setUser: (user: UserResponse) => set({ user }),

  clearError: () => set({ error: null }),
}));
