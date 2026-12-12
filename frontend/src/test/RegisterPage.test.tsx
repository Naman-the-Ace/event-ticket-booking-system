import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";

import { authApi } from "../api/endpoints";
import { AuthProvider } from "../context/AuthContext";
import { RegisterPage } from "../pages/RegisterPage";

vi.mock("../api/endpoints", () => ({
  authApi: {
    login: vi.fn(),
    register: vi.fn(),
    me: vi.fn(),
  },
  eventsApi: { list: vi.fn(), search: vi.fn() },
  bookingsApi: { book: vi.fn(), myBookings: vi.fn(), cancel: vi.fn(), addSeats: vi.fn() },
  analyticsApi: { get: vi.fn() },
}));

describe("RegisterPage", () => {
  it("submits registration details and renders duplicate email error alert", async () => {
    const user = userEvent.setup();
    vi.mocked(authApi.register).mockRejectedValueOnce({
      response: {
        data: {
          error: {
            code: "EMAIL_ALREADY_REGISTERED",
            message: "An account with this email already exists",
            details: [],
          },
        },
      },
    });

    render(
      <MemoryRouter>
        <AuthProvider>
          <RegisterPage />
        </AuthProvider>
      </MemoryRouter>
    );

    await user.type(screen.getByLabelText(/full name/i), "Alice Johnson");
    await user.type(screen.getByLabelText(/email/i), "alice@example.com");
    await user.type(screen.getByLabelText(/password/i), "Password@123");
    await user.click(screen.getByRole("button", { name: /create account/i }));

    await waitFor(() => {
      expect(authApi.register).toHaveBeenCalledWith({
        name: "Alice Johnson",
        email: "alice@example.com",
        password: "Password@123",
      });
    });
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "An account with this email already exists"
    );
  });
});
