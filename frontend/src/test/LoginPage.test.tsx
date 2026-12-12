import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { authApi } from "../api/endpoints";
import { AuthProvider } from "../context/AuthContext";
import { LoginPage } from "../pages/LoginPage";

vi.mock("../api/endpoints", () => ({
  authApi: {
    login: vi.fn(),
    register: vi.fn(),
    me: vi.fn(),
  },
  eventsApi: {
    list: vi.fn(),
    search: vi.fn(),
  },
  bookingsApi: {
    book: vi.fn(),
    myBookings: vi.fn(),
    cancel: vi.fn(),
    addSeats: vi.fn(),
  },
}));

describe("LoginPage", () => {
  beforeEach(() => {
    localStorage.clear();
    vi.clearAllMocks();
  });

  it("submits credentials and shows API error message on failure", async () => {
    const user = userEvent.setup();
    vi.mocked(authApi.login).mockRejectedValueOnce({
      response: {
        data: {
          error: {
            code: "INVALID_CREDENTIALS",
            message: "Invalid email or password",
            details: [],
          },
        },
      },
    });

    render(
      <MemoryRouter>
        <AuthProvider>
          <LoginPage />
        </AuthProvider>
      </MemoryRouter>
    );

    await user.type(screen.getByLabelText(/email/i), "alice@example.com");
    await user.type(screen.getByLabelText(/password/i), "wrongpass");
    await user.click(screen.getByRole("button", { name: /sign in/i }));

    await waitFor(() => {
      expect(authApi.login).toHaveBeenCalledWith({
        email: "alice@example.com",
        password: "wrongpass",
      });
    });
    expect(await screen.findByRole("alert")).toHaveTextContent("Invalid email or password");
  });

  it("provides one-click demo attendee login fill", async () => {
    const user = userEvent.setup();
    const demoUser = {
      id: 2,
      name: "Demo Attendee",
      email: "user@eventhub.demo",
      role: "user" as const,
      created_at: new Date().toISOString(),
    };
    vi.mocked(authApi.login).mockResolvedValueOnce({
      access_token: "demo-token",
      token_type: "bearer",
      user: demoUser,
    });
    vi.mocked(authApi.me).mockResolvedValueOnce(demoUser);

    render(
      <MemoryRouter>
        <AuthProvider>
          <LoginPage />
        </AuthProvider>
      </MemoryRouter>
    );

    await user.click(screen.getByRole("button", { name: /use demo user/i }));
    await user.click(screen.getByRole("button", { name: /sign in/i }));

    await waitFor(() => {
      expect(authApi.login).toHaveBeenCalledWith({
        email: "user@eventhub.demo",
        password: "User@123",
      });
    });
  });
});

