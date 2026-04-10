import { AuthResponse, UserResponse } from '@/types/auth';

import { apiRequest } from './api';
export const authService = {
  register: (username: string, email: string, password: string) =>
    apiRequest<AuthResponse>('/auth/register', {
      method: 'POST',
      body: JSON.stringify({ username, email, password }),
    }),

  login: (email: string, password: string) =>
    apiRequest<AuthResponse>('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    }),

  me: (token: string) => apiRequest<UserResponse>('/auth/me', { token }),
};
