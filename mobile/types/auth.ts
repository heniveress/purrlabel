export interface AuthResponse {
  token: string;
  refreshToken: string;
}

export interface UserResponse {
  id: string;
  email: string;
  username: string;
  created_at: string;
}

export interface User {
  id: string;
  email: string;
  username: string;
  created_at: string;
}

export interface AuthState {
  token: string | null;
  refreshToken: string | null;
  user: User | null;
  isLoading: boolean;
  error: string | null;
  init: () => Promise<void>;
  login: (email: string, password: string) => Promise<void>;
  register: (username: string, email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  setTokens: (token: string, refreshToken: string) => Promise<void>;
  setUser: (user: UserResponse) => void;
  updateUsername: (username: string) => Promise<void>;
  deleteAccount: () => Promise<void>;
  clearError: () => void;
}

export type Tab = 'login' | 'register';
