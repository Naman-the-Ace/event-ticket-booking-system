import axios from "axios";

import type { ApiErrorEnvelope } from "../types/api";

export const TOKEN_STORAGE_KEY = "eventhub_token";
export const USER_STORAGE_KEY = "eventhub_user";

export function normalizeApiBaseUrl(rawUrl: string): string {
  return rawUrl
    .trim()
    .replace(/\/+$/, "")
    .replace(/\/api$/, "");
}

export const apiClient = axios.create({
  baseURL: normalizeApiBaseUrl(import.meta.env.VITE_API_BASE_URL || "http://localhost:8000"),
  headers: {
    "Content-Type": "application/json",
  },
});

// Set by AuthProvider so a 401 (e.g. expired token) logs the user out and the
// route guards redirect to /login. Kept injectable to avoid a circular import.
let onUnauthorized: (() => void) | null = null;

export function setUnauthorizedHandler(handler: (() => void) | null): void {
  onUnauthorized = handler;
}

apiClient.interceptors.request.use((config) => {
  const token = localStorage.getItem(TOKEN_STORAGE_KEY);
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

apiClient.interceptors.response.use(
  (response) => response,
  (error) => {
    const status = error?.response?.status;
    const url: string | undefined = error?.config?.url;
    if (status === 401 && onUnauthorized && url && !url.includes("/api/auth/login")) {
      onUnauthorized();
    }
    return Promise.reject(error);
  }
);

export function extractApiError(
  err: unknown,
  fallback = "Something went wrong. Please try again."
): string {
  if (err && typeof err === "object" && "response" in err) {
    const response = (err as { response?: { data?: Partial<ApiErrorEnvelope> } }).response;
    const message = response?.data?.error?.message;
    if (typeof message === "string" && message.trim().length > 0) {
      return message;
    }
  }
  if (err instanceof Error && err.message) {
    return err.message;
  }
  return fallback;
}

