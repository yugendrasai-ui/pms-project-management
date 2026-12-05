import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import { deleteMyAccount, fetchCurrentUser, loginUser, logoutUser, registerUser } from "../api/auth";
import {
  clearSession,
  getStoredTokens,
  getStoredUserJson,
  saveSession,
  SESSION_EXPIRED_EVENT,
} from "../api/client";
import type { User } from "../api/types";

interface AuthContextValue {
  user: User | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<void>;
  register: (email: string, fullName: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  deleteAccount: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(() => {
    const raw = getStoredUserJson();
    if (!raw) return null;
    try {
      return JSON.parse(raw) as User;
    } catch {
      return null;
    }
  });
  const [loading, setLoading] = useState<boolean>(true);

  useEffect(() => {
    const onSessionExpired = () => {
      setUser(null);
    };
    const onStorageChange = (e: StorageEvent) => {
      if (e.key === "docket_access_token" && !e.newValue) {
        setUser(null);
      }
    };
    window.addEventListener(SESSION_EXPIRED_EVENT, onSessionExpired);
    window.addEventListener("storage", onStorageChange);
    return () => {
      window.removeEventListener(SESSION_EXPIRED_EVENT, onSessionExpired);
      window.removeEventListener("storage", onStorageChange);
    };
  }, []);

  useEffect(() => {
    const { accessToken, refreshToken } = getStoredTokens();
    if (!accessToken && !refreshToken) {
      clearSession();
      setUser(null);
      setLoading(false);
      return;
    }
    fetchCurrentUser()
      .then((freshUser) => {
        setUser(freshUser);
      })
      .catch(() => {
        clearSession();
        setUser(null);
      })
      .finally(() => setLoading(false));
  }, []);

  const login = useCallback(async (email: string, password: string) => {
    const data = await loginUser({ email, password });
    saveSession(data.access_token, data.refresh_token, JSON.stringify(data.user));
    setUser(data.user);
  }, []);

  const register = useCallback(async (email: string, fullName: string, password: string) => {
    const data = await registerUser({ email, full_name: fullName, password });
    saveSession(data.access_token, data.refresh_token, JSON.stringify(data.user));
    setUser(data.user);
  }, []);

  const logout = useCallback(async () => {
    const { refreshToken } = getStoredTokens();
    try {
      await logoutUser(refreshToken);
    } catch {
      // Clear local session regardless of server network error
    } finally {
      clearSession();
      setUser(null);
    }
  }, []);

  const deleteAccount = useCallback(async () => {
    await deleteMyAccount();
    clearSession();
    setUser(null);
  }, []);

  return (
    <AuthContext.Provider value={{ user, loading, login, register, logout, deleteAccount }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth must be used inside AuthProvider");
  }
  return ctx;
}
