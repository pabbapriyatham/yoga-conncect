import { ApiResponse } from "../types";

const API_BASE_URL = import.meta.env.VITE_API_URL || "http://localhost:3000";
const TOKEN_KEY = "yogasphere_token";
const USER_KEY = "yogasphere_user";

export class ApiError extends Error {
  status: number;
  data: any;

  constructor(message: string, status: number, data?: any) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.data = data;
  }
}

export const authStorage = {
  getToken(): string | null {
    return localStorage.getItem(TOKEN_KEY);
  },
  setToken(token: string) {
    localStorage.setItem(TOKEN_KEY, token);
  },
  getUser(): any | null {
    const raw = localStorage.getItem(USER_KEY);
    if (!raw) return null;
    try {
      return JSON.parse(raw);
    } catch {
      return null;
    }
  },
  setUser(user: any) {
    localStorage.setItem(USER_KEY, JSON.stringify(user));
  },
  clear() {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(USER_KEY);
  },
};

// Event emitter for 401 Unauthorized
type AuthListener = () => void;
const authListeners: AuthListener[] = [];

export function onUnauthorized(listener: AuthListener) {
  authListeners.push(listener);
  return () => {
    const idx = authListeners.indexOf(listener);
    if (idx !== -1) authListeners.splice(idx, 1);
  };
}

function notifyUnauthorized() {
  authStorage.clear();
  authListeners.forEach((fn) => fn());
}

interface RequestOptions {
  headers?: Record<string, string>;
  params?: Record<string, any>;
  skipAuth?: boolean;
}

export async function request<T = any>(
  path: string,
  method: "GET" | "POST" | "PUT" | "PATCH" | "DELETE" = "GET",
  body?: any,
  options: RequestOptions = {}
): Promise<T> {
  let url = `${API_BASE_URL}${path}`;

  if (options.params) {
    const searchParams = new URLSearchParams();
    Object.entries(options.params).forEach(([key, val]) => {
      if (val !== undefined && val !== null && val !== "") {
        searchParams.append(key, String(val));
      }
    });
    const qs = searchParams.toString();
    if (qs) {
      url += (url.includes("?") ? "&" : "?") + qs;
    }
  }

  const headers: Record<string, string> = {
    Accept: "application/json",
    ...options.headers,
  };

  const isFormData = body instanceof FormData;
  if (!isFormData && body && !headers["Content-Type"]) {
    headers["Content-Type"] = "application/json";
  }

  if (!options.skipAuth) {
    const token = authStorage.getToken();
    if (token) {
      headers["Authorization"] = `Bearer ${token}`;
    }
  }

  const fetchOptions: RequestInit = {
    method,
    headers,
    body: isFormData ? body : body ? JSON.stringify(body) : undefined,
  };

  try {
    const response = await fetch(url, fetchOptions);

    if (response.status === 401) {
      notifyUnauthorized();
    }

    const json = (await response.json().catch(() => ({}))) as ApiResponse<T>;

    if (!response.ok) {
      const errorMessage =
        json.message ||
        json.error ||
        `Request failed with status ${response.status}`;
      throw new ApiError(errorMessage, response.status, json);
    }

    return json as T;
  } catch (error: any) {
    if (error instanceof ApiError) {
      throw error;
    }
    // Network or connection error
    throw new ApiError(
      error.message || "Failed to connect to Yogasphere server. Please check your network or server status.",
      0
    );
  }
}

export const api = {
  get: <T = any>(path: string, params?: Record<string, any>, options?: RequestOptions) =>
    request<T>(path, "GET", undefined, { ...options, params }),

  post: <T = any>(path: string, body?: any, options?: RequestOptions) =>
    request<T>(path, "POST", body, options),

  patch: <T = any>(path: string, body?: any, options?: RequestOptions) =>
    request<T>(path, "PATCH", body, options),

  put: <T = any>(path: string, body?: any, options?: RequestOptions) =>
    request<T>(path, "PUT", body, options),

  delete: <T = any>(path: string, options?: RequestOptions) =>
    request<T>(path, "DELETE", undefined, options),

  upload: <T = any>(path: string, formData: FormData, method: "POST" | "PATCH" | "PUT" = "POST", options?: RequestOptions) =>
    request<T>(path, method, formData, options),
};
