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

apiClient.interceptors.request.use((config) => {
  const token = localStorage.getItem(TOKEN_STORAGE_KEY);
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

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

