import * as SecureStore from 'expo-secure-store';
import { create } from 'zustand';

import api from '@/services/api';
import { authService } from '@/services/auth.service';
import { AuthState, UserResponse } from '@/types/auth';

const TOKEN_KEY = 'auth_token';
const REFRESH_TOKEN_KEY = 'refresh_token';

export const useAuthStore = create<AuthState>((set) => ({
  token: null,
  refreshToken: null,
  user: null,
  isLoading: false,
  error: null,

  init: async () => {
    const token = await SecureStore.getItemAsync(TOKEN_KEY);
    const refreshToken = await SecureStore.getItemAsync(REFRESH_TOKEN_KEY);
    if (!token && !refreshToken) return;
    set({ token: token ?? null, refreshToken: refreshToken ?? null });
    try {
      // If the access token is expired, the api.ts interceptor will silently
      // refresh it using the refresh token before this resolves.
      const user = await authService.me();
      set({ user });
    } catch {
      // Both tokens are invalid — clear everything
      await SecureStore.deleteItemAsync(TOKEN_KEY);
      await SecureStore.deleteItemAsync(REFRESH_TOKEN_KEY);
      set({ token: null, refreshToken: null, user: null });
    }
  },

  login: async (email, password) => {
    set({ isLoading: true, error: null });
    try {
      const { token, refreshToken } = await authService.login(email, password);
      await SecureStore.setItemAsync(TOKEN_KEY, token);
      await SecureStore.setItemAsync(REFRESH_TOKEN_KEY, refreshToken);
      set({ token, refreshToken });
      const user = await authService.me();
      set({ user, isLoading: false });
    } catch (err) {
      set({ error: (err as Error).message, isLoading: false });
    }
  },

  register: async (username, email, password) => {
    set({ isLoading: true, error: null });
    try {
      const { token, refreshToken } = await authService.register(username, email, password);
      await SecureStore.setItemAsync(TOKEN_KEY, token);
      await SecureStore.setItemAsync(REFRESH_TOKEN_KEY, refreshToken);
      set({ token, refreshToken });
      const user = await authService.me();
      set({ user, isLoading: false });
    } catch (err) {
      set({ error: (err as Error).message, isLoading: false });
    }
  },

  logout: async () => {
    const { refreshToken } = useAuthStore.getState();
    // Clear local state first so any subsequent API calls from this
    // function don't trigger the refresh interceptor in a loop.
    await SecureStore.deleteItemAsync(TOKEN_KEY);
    await SecureStore.deleteItemAsync(REFRESH_TOKEN_KEY);
    set({ token: null, refreshToken: null, user: null });
    // Tell the server to invalidate the refresh token (best-effort).
    if (refreshToken) {
      authService.logout(refreshToken).catch(() => {});
    }
  },

  // Called by api.ts interceptor after a silent token refresh succeeds.
  setTokens: async (token, refreshToken) => {
    await SecureStore.setItemAsync(TOKEN_KEY, token);
    await SecureStore.setItemAsync(REFRESH_TOKEN_KEY, refreshToken);
    set({ token, refreshToken });
  },

  deleteAccount: async () => {
    set({ isLoading: true, error: null });
    try {
      await api.delete('/users/me');
      await SecureStore.deleteItemAsync(TOKEN_KEY);
      await SecureStore.deleteItemAsync(REFRESH_TOKEN_KEY);
      set({ token: null, refreshToken: null, user: null, isLoading: false });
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

  setUser: (user: UserResponse) => set({ user }),

  clearError: () => set({ error: null }),
}));
