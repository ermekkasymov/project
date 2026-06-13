import { mockGet, mockLogin, mockPost, mockPut } from "./mock";

const BASE_URL = "http://localhost:8000";

export const DEMO_MODE = import.meta.env.VITE_DEMO === "true";

export function getToken(): string | null {
  return localStorage.getItem("token");
}

export function setToken(token: string | null) {
  if (token) localStorage.setItem("token", token);
  else localStorage.removeItem("token");
}

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const token = getToken();
  const headers: Record<string, string> = {
    ...(options.headers as Record<string, string> | undefined),
  };
  if (token) headers["Authorization"] = `Bearer ${token}`;
  if (options.body && !(options.body instanceof URLSearchParams)) {
    headers["Content-Type"] = "application/json";
  }

  const res = await fetch(`${BASE_URL}${path}`, { ...options, headers });
  if (!res.ok) {
    let detail = res.statusText;
    try {
      const data = await res.json();
      detail = data.detail || detail;
    } catch {
      // ignore
    }
    throw new Error(detail);
  }
  if (res.status === 204) return undefined as T;
  return res.json() as Promise<T>;
}

export const api = {
  get: <T>(path: string) => (DEMO_MODE ? mockGet<T>(path) : request<T>(path)),
  post: <T>(path: string, body: unknown) =>
    DEMO_MODE ? mockPost<T>(path, body) : request<T>(path, { method: "POST", body: JSON.stringify(body) }),
  put: <T>(path: string, body: unknown) =>
    DEMO_MODE ? mockPut<T>(path, body) : request<T>(path, { method: "PUT", body: JSON.stringify(body) }),
};

export async function login(username: string, password: string) {
  if (DEMO_MODE) return mockLogin(username, password);
  const body = new URLSearchParams({ username, password });
  return request<{ access_token: string; username: string; full_name: string; role: string }>(
    "/api/auth/login",
    { method: "POST", body }
  );
}

export function exportUrl(path: string): string {
  return `${BASE_URL}${path}`;
}

export { BASE_URL };
