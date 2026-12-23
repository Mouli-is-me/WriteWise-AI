import { create } from "zustand";
import {
  apiRequest,
  getStoredToken,
  setStoredToken,
  type AuthResponse,
  type User,
  type UserPreferences,
} from "@/lib/api";

interface AuthState {
  user: User | null;
  token: string | null;
  initialized: boolean;
  loading: boolean;
  error: string | null;
  login: (email: string, password: string) => Promise<void>;
  register: (name: string, email: string, password: string) => Promise<void>;
  logout: () => void;
  fetchMe: () => Promise<void>;
  updatePreferences: (prefs: Partial<UserPreferences>) => Promise<void>;
  clearError: () => void;
}

export const useAuthStore = create<AuthState>((set) => ({
  user: null,
  token: getStoredToken(),
  initialized: false,
  loading: false,
  error: null,

  clearError: () => set({ error: null }),

  login: async (email, password) => {
    set({ loading: true, error: null });
    try {
      const data = await apiRequest<AuthResponse>("/api/auth/login", {
        method: "POST",
        body: JSON.stringify({ email, password }),
      });
      setStoredToken(data.access_token);
      set({ user: data.user, token: data.access_token, loading: false, initialized: true });
    } catch (err) {
      set({
        loading: false,
        error: err instanceof Error ? err.message : "Login failed",
      });
      throw err;
    }
  },

  register: async (name, email, password) => {
    set({ loading: true, error: null });
    try {
      const data = await apiRequest<AuthResponse>("/api/auth/register", {
        method: "POST",
        body: JSON.stringify({ name, email, password }),
      });
      setStoredToken(data.access_token);
      set({ user: data.user, token: data.access_token, loading: false, initialized: true });
    } catch (err) {
      set({
        loading: false,
        error: err instanceof Error ? err.message : "Registration failed",
      });
      throw err;
    }
  },

  logout: () => {
    setStoredToken(null);
    set({ user: null, token: null, initialized: true, error: null });
  },

  fetchMe: async () => {
    const token = getStoredToken();
    if (!token) {
      set({ user: null, token: null, initialized: true });
      return;
    }
    try {
      const user = await apiRequest<User>("/api/auth/me");
      set({ user, token, initialized: true });
    } catch {
      setStoredToken(null);
      set({ user: null, token: null, initialized: true });
    }
  },

  updatePreferences: async (prefs) => {
    const updated = await apiRequest<UserPreferences>("/api/auth/preferences", {
      method: "PUT",
      body: JSON.stringify(prefs),
    });
    set((state) => ({
      user: state.user ? { ...state.user, preferences: updated } : null,
    }));
  },
}));
