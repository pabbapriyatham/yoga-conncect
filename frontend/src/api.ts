export const API_URL = (import.meta.env.VITE_API_URL || "http://localhost:3000").replace(/\/$/, "");

export type ApiEnvelope<T> = {
  success: boolean;
  message?: string;
  data?: T;
  pagination?: { page: number; limit: number; total: number; total_pages: number };
};

export type SessionUser = {
  id: string;
  full_name: string;
  email: string;
  phone: string | null;
  role: "CLIENT" | "INSTRUCTOR" | "ADMIN";
  account_status: "ACTIVE" | "PENDING" | "SUSPENDED";
};

export type AuthSession = { token: string; user: SessionUser | null };

export class ApiError extends Error {
  constructor(message: string, readonly status: number, readonly details?: unknown) {
    super(message);
    this.name = "ApiError";
  }
}

const SESSION_KEY = "yogasphere_session";
const REQUEST_TIMEOUT_MS = 15_000;

export function getSession(): AuthSession | null {
  try {
    const saved = sessionStorage.getItem(SESSION_KEY);
    if (saved) {
      const parsed = JSON.parse(saved) as AuthSession;
      if (typeof parsed?.token === "string" && parsed.token) return parsed;
      clearSession();
    }
    const legacyToken = localStorage.getItem("yogasphere_token");
    if (legacyToken) {
      localStorage.removeItem("yogasphere_token");
      const migrated = { token: legacyToken, user: null };
      sessionStorage.setItem(SESSION_KEY, JSON.stringify(migrated));
      return migrated;
    }
  } catch {
    clearSession();
  }
  return null;
}

export function setSession(session: AuthSession): void {
  sessionStorage.setItem(SESSION_KEY, JSON.stringify(session));
}

export function clearSession(): void {
  sessionStorage.removeItem(SESSION_KEY);
  localStorage.removeItem("yogasphere_token");
  window.dispatchEvent(new Event("yogasphere:unauthorized"));
}

export async function api<T = unknown>(path: string, options: RequestInit = {}): Promise<T> {
  const headers = new Headers(options.headers);
  const session = getSession();
  if (session?.token && !headers.has("Authorization")) headers.set("Authorization", `Bearer ${session.token}`);
  if (options.body && !(options.body instanceof FormData) && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }

  const controller = new AbortController();
  const timeout = window.setTimeout(() => controller.abort(new Error("Request timed out")), REQUEST_TIMEOUT_MS);
  const abortFromCaller = () => controller.abort(options.signal?.reason);
  options.signal?.addEventListener("abort", abortFromCaller, { once: true });
  try {
    const response = await fetch(`${API_URL}${path}`, { ...options, headers, signal: controller.signal });
    const body = await response.json().catch(() => null);
    if (!response.ok) {
      const message = typeof body?.message === "string" ? body.message : `Request failed (${response.status})`;
      if (response.status === 401) clearSession();
      throw new ApiError(message, response.status, body?.errors);
    }
    return body as T;
  } catch (error) {
    if (error instanceof ApiError) throw error;
    if (controller.signal.aborted) {
      const timedOut = controller.signal.reason?.message === "Request timed out";
      throw new ApiError(timedOut ? "The request timed out. Check your connection and try again." : "Request cancelled.", 0);
    }
    throw new ApiError("Could not reach Yogasphere. Check your connection and try again.", 0);
  } finally {
    window.clearTimeout(timeout);
    options.signal?.removeEventListener("abort", abortFromCaller);
  }
}
