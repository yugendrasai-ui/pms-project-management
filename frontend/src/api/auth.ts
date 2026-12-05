import { apiRequest } from "./client";
import type { AuthPayload, User } from "./types";

export function registerUser(input: {
  email: string;
  full_name: string;
  password: string;
}): Promise<AuthPayload> {
  return apiRequest<AuthPayload>("/auth/register", {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export function loginUser(input: { email: string; password: string }): Promise<AuthPayload> {
  return apiRequest<AuthPayload>("/auth/login", {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export function logoutUser(refreshToken: string | null): Promise<{ revoked: boolean }> {
  return apiRequest<{ revoked: boolean }>(
    "/auth/logout",
    {
      method: "POST",
      body: JSON.stringify({ refresh_token: refreshToken }),
    },
    false,
  );
}

export function fetchCurrentUser(): Promise<User> {
  return apiRequest<User>("/auth/me");
}

export function deleteMyAccount(): Promise<{ deleted: boolean; user_id: string }> {
  return apiRequest<{ deleted: boolean; user_id: string }>("/auth/me", {
    method: "DELETE",
  });
}

export function searchDirectoryUsers(q?: string): Promise<User[]> {
  const qs = q ? `?q=${encodeURIComponent(q)}` : "";
  return apiRequest<User[]>(`/users${qs}`);
}
