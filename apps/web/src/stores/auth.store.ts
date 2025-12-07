import { create } from "zustand";
import { authApi } from "@/lib/api/auth";
import { apiClient } from "@/lib/api/client";
import { User } from "@/types/user";

interface AuthState {
  user: User | null;
  isLoading: boolean;
  isAuthenticated: boolean;

  login: (
    email: string,
    password: string
  ) => Promise<{ success: boolean; error?: string }>;
  register: (data: {
    username: string;
    email: string;
    password: string;
    displayName: string;
  }) => Promise<{ success: boolean; error?: string }>;
  logout: () => Promise<void>;
  checkAuth: () => Promise<void>;
  updateUser: (user: Partial<User>) => void;
}

export const useAuthStore = create<AuthState>((set, get) => ({
  user: null,
  isLoading: true,
  isAuthenticated: false,

  login: async (email, password) => {
    const result = await authApi.login(email, password);

    if (result.success && result.data) {
      apiClient.setAccessToken(result.data.accessToken);
      set({ user: result.data.user, isAuthenticated: true });
      return { success: true };
    }

    return { success: false, error: result.error?.message || "Login failed" };
  },

  register: async (data) => {
    const result = await authApi.register(data);

    if (result.success && result.data) {
      apiClient.setAccessToken(result.data.accessToken);
      set({ user: result.data.user, isAuthenticated: true });
      return { success: true };
    }

    return {
      success: false,
      error: result.error?.message || "Registration failed",
    };
  },

  logout: async () => {
    await authApi.logout();
    apiClient.setAccessToken(null);
    set({ user: null, isAuthenticated: false });
  },

  checkAuth: async () => {
    set({ isLoading: true });

    const token = apiClient.getAccessToken();
    if (!token) {
      set({ isLoading: false, isAuthenticated: false });
      return;
    }

    const result = await authApi.getMe();

    if (result.success && result.data) {
      set({ user: result.data.user, isAuthenticated: true, isLoading: false });
    } else {
      apiClient.setAccessToken(null);
      set({ user: null, isAuthenticated: false, isLoading: false });
    }
  },

  updateUser: (userData) => {
    const currentUser = get().user;
    if (currentUser) {
      set({ user: { ...currentUser, ...userData } });
    }
  },
}));
