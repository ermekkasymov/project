import { createContext, useContext, useState, type ReactNode } from "react";
import { login as loginRequest, setToken, getToken } from "../lib/api";

interface AuthUser {
  username: string;
  full_name: string;
  role: string;
}

interface AuthContextValue {
  user: AuthUser | null;
  login: (username: string, password: string) => Promise<void>;
  logout: () => void;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

const STORAGE_KEY = "user";

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(() => {
    const stored = localStorage.getItem(STORAGE_KEY);
    return stored ? JSON.parse(stored) : null;
  });

  async function login(username: string, password: string) {
    const result = await loginRequest(username, password);
    setToken(result.access_token);
    const authUser: AuthUser = {
      username: result.username,
      full_name: result.full_name,
      role: result.role,
    };
    localStorage.setItem(STORAGE_KEY, JSON.stringify(authUser));
    setUser(authUser);
  }

  function logout() {
    setToken(null);
    localStorage.removeItem(STORAGE_KEY);
    setUser(null);
  }

  return <AuthContext.Provider value={{ user, login, logout }}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
}

export function isAuthenticated(): boolean {
  return !!getToken();
}

export const ROLE_LABELS: Record<string, string> = {
  cfo: "CFO",
  finance_manager: "Финансовый менеджер",
  treasurer: "Казначей",
  controller: "Контролёр",
};
