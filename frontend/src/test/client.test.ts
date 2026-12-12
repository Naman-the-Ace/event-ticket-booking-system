import { afterEach, describe, expect, it, vi } from "vitest";

import {
  apiClient,
  normalizeApiBaseUrl,
  setUnauthorizedHandler,
} from "../api/client";

describe("normalizeApiBaseUrl", () => {
  it("strips trailing slashes and /api suffix while preserving host URL", () => {
    expect(normalizeApiBaseUrl("http://localhost:8000")).toBe("http://localhost:8000");
    expect(normalizeApiBaseUrl("https://eventhub-api.onrender.com/")).toBe(
      "https://eventhub-api.onrender.com"
    );
    expect(normalizeApiBaseUrl("https://eventhub-api.onrender.com/api")).toBe(
      "https://eventhub-api.onrender.com"
    );
    expect(normalizeApiBaseUrl("https://eventhub-api.onrender.com/api/")).toBe(
      "https://eventhub-api.onrender.com"
    );
  });
});

describe("apiClient 401 interceptor", () => {
  afterEach(() => {
    setUnauthorizedHandler(null);
    delete apiClient.defaults.adapter;
  });

  function rejectWith401() {
    apiClient.defaults.adapter = async (config) => {
      throw { response: { status: 401, data: { error: { code: "UNAUTHORIZED" } } }, config };
    };
  }

  it("invokes the registered unauthorized handler on 401 responses", async () => {
    const handler = vi.fn();
    setUnauthorizedHandler(handler);
    rejectWith401();

    await expect(apiClient.get("/api/bookings/me")).rejects.toMatchObject({
      response: { status: 401 },
    });
    expect(handler).toHaveBeenCalledTimes(1);
  });

  it("does not invoke the handler for 401 on the login endpoint", async () => {
    const handler = vi.fn();
    setUnauthorizedHandler(handler);
    rejectWith401();

    await expect(apiClient.post("/api/auth/login", {})).rejects.toBeTruthy();
    expect(handler).not.toHaveBeenCalled();
  });

  it("does not invoke the handler for non-401 errors", async () => {
    const handler = vi.fn();
    setUnauthorizedHandler(handler);
    apiClient.defaults.adapter = async (config) => {
      throw { response: { status: 409, data: {} }, config };
    };

    await expect(apiClient.get("/api/events")).rejects.toBeTruthy();
    expect(handler).not.toHaveBeenCalled();
  });
});
