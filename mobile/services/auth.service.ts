import { AuthResponse, UserResponse } from '@/types/auth';
 
import api from './api';
 
export const authService = {
  register: (username: string, email: string, password: string) =>
    api.post<AuthResponse>('/auth/register', { username, email, password })
      .then((r) => r.data),
 
  login: (email: string, password: string) =>
    api.post<AuthResponse>('/auth/login', { email, password })
      .then((r) => r.data),
 
  me: () =>
    api.get<UserResponse>('/auth/me')
      .then((r) => r.data),
};
