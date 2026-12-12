import { render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";

import { AuthContext } from "../context/AuthContext";
import { AdminRoute, ProtectedRoute } from "../App";

describe("Route Guards", () => {
  it("redirects unauthenticated user to /login", () => {
    render(
      <MemoryRouter initialEntries={["/bookings"]}>
        <AuthContext.Provider
          value={{
            user: null,
            token: null,
            loading: false,
            isAuthenticated: false,
            isAdmin: false,
            login: vi.fn(),
            register: vi.fn(),
            logout: vi.fn(),
          }}
        >
          <Routes>
            <Route path="/login" element={<div>Login Screen</div>} />
            <Route
              path="/bookings"
              element={
                <ProtectedRoute>
                  <div>Bookings Screen</div>
                </ProtectedRoute>
              }
            />
          </Routes>
        </AuthContext.Provider>
      </MemoryRouter>
    );

    expect(screen.getByText("Login Screen")).toBeInTheDocument();
  });

  it("redirects non-admin user away from /admin", () => {
    render(
      <MemoryRouter initialEntries={["/admin"]}>
        <AuthContext.Provider
          value={{
            user: {
              id: 2,
              name: "Standard User",
              email: "user@eventhub.demo",
              role: "user",
              created_at: new Date().toISOString(),
            },
            token: "user-token",
            loading: false,
            isAuthenticated: true,
            isAdmin: false,
            login: vi.fn(),
            register: vi.fn(),
            logout: vi.fn(),
          }}
        >
          <Routes>
            <Route path="/" element={<div>Events Home</div>} />
            <Route
              path="/admin"
              element={
                <AdminRoute>
                  <div>Admin Studio</div>
                </AdminRoute>
              }
            />
          </Routes>
        </AuthContext.Provider>
      </MemoryRouter>
    );

    expect(screen.getByText("Events Home")).toBeInTheDocument();
    expect(screen.queryByText("Admin Studio")).not.toBeInTheDocument();
  });
});
