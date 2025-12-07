import { apiClient } from "./client";
import { User } from "@/types/user";

interface AuthResponse {
  user: User;
  accessToken: string;
}

export const authApi = {
  register(data: {
    username: string;
    email: string;
    password: string;
    displayName: string;
  }) {
    return apiClient.post<AuthResponse>("/api/auth/register", data);
  },

  login(email: string, password: string) {
    return apiClient.post<AuthResponse>("/api/auth/login", { email, password });
  },

  logout() {
    return apiClient.post("/api/auth/logout");
  },

  getMe() {
    return apiClient.get<{ user: User }>("/api/auth/me");
  },
};
