import { render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { apiClient, TOKEN_STORAGE_KEY, USER_STORAGE_KEY } from "../api/client";
import { authApi } from "../api/endpoints";
import { AuthProvider, useAuth } from "../context/AuthContext";

vi.mock("../api/endpoints", () => ({
  authApi: {
    login: vi.fn(),
    register: vi.fn(),
    me: vi.fn(),
  },
}));

function Probe() {
  const { isAuthenticated, logout } = useAuth();
  return (
    <div>
      <span data-testid="auth-state">{isAuthenticated ? "authenticated" : "anonymous"}</span>
      <button type="button" onClick={logout}>
        sign out
      </button>
    </div>
  );
}

describe("AuthProvider 401 handling", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
    vi.mocked(authApi.me).mockResolvedValue({
      id: 2,
      name: "Alice",
      email: "alice@example.com",
      role: "user",
      created_at: new Date().toISOString(),
    });
  });

  it("logs out and clears stored credentials when the API returns 401", async () => {
    localStorage.setItem(TOKEN_STORAGE_KEY, "expired-token");
    localStorage.setItem(USER_STORAGE_KEY, JSON.stringify({ id: 2, name: "Alice" }));

    render(
      <MemoryRouter>
        <AuthProvider>
          <Probe />
        </AuthProvider>
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByTestId("auth-state")).toHaveTextContent("authenticated");
    });

    apiClient.defaults.adapter = async (config) => {
      throw { response: { status: 401, data: { error: { code: "UNAUTHORIZED" } } }, config };
    };
    await expect(apiClient.get("/api/bookings/me")).rejects.toBeTruthy();
    delete apiClient.defaults.adapter;

    await waitFor(() => {
      expect(screen.getByTestId("auth-state")).toHaveTextContent("anonymous");
    });
    expect(localStorage.getItem(TOKEN_STORAGE_KEY)).toBeNull();
    expect(localStorage.getItem(USER_STORAGE_KEY)).toBeNull();
  });
});
