import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { bookingsApi } from "../api/endpoints";
import { AuthContext } from "../context/AuthContext";
import { MyBookingsPage } from "../pages/MyBookingsPage";
import type { BookingItem } from "../types/api";

vi.mock("../api/endpoints", () => ({
  authApi: { login: vi.fn(), register: vi.fn(), me: vi.fn() },
  eventsApi: { list: vi.fn(), search: vi.fn() },
  bookingsApi: {
    book: vi.fn(),
    myBookings: vi.fn(),
    cancel: vi.fn(),
    addSeats: vi.fn(),
  },
}));

const futureBooking: BookingItem = {
  id: 11,
  user_id: 2,
  event_id: 1,
  tickets: 2,
  unit_price: "50.00",
  total_price: "100.00",
  booked_at: new Date().toISOString(),
  status: "confirmed",
  cancelled_at: null,
  event: {
    id: 1,
    event_code: "CON-101",
    name: "Future Jazz Fest",
    venue: "Blue Note",
    category: "concert",
    starts_at: new Date(Date.now() + 48 * 3600 * 1000).toISOString(),
    ticket_price: "50.00",
  },
};

const cancelledBooking: BookingItem = {
  ...futureBooking,
  id: 12,
  status: "cancelled",
  cancelled_at: new Date().toISOString(),
  event: {
    ...futureBooking.event,
    id: 2,
    event_code: "CON-102",
    name: "Cancelled Show",
  },
};

describe("MyBookingsPage", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(bookingsApi.myBookings).mockResolvedValue([futureBooking, cancelledBooking]);
  });

  it("renders user bookings and cancels an active future booking after confirmation", async () => {
    const user = userEvent.setup();
    const confirmSpy = vi.spyOn(window, "confirm").mockReturnValue(true);
    vi.mocked(bookingsApi.cancel).mockResolvedValueOnce({
      ...futureBooking,
      status: "cancelled",
      cancelled_at: new Date().toISOString(),
    });

    render(
      <MemoryRouter>
        <AuthContext.Provider
          value={{
            user: {
              id: 2,
              name: "Alice",
              email: "alice@example.com",
              role: "user",
              created_at: new Date().toISOString(),
            },
            token: "test-token",
            loading: false,
            isAuthenticated: true,
            isAdmin: false,
            login: vi.fn(),
            register: vi.fn(),
            logout: vi.fn(),
          }}
        >
          <MyBookingsPage />
        </AuthContext.Provider>
      </MemoryRouter>
    );

    expect(await screen.findByText("Future Jazz Fest")).toBeInTheDocument();
    expect(screen.getByText("Cancelled Show")).toBeInTheDocument();

    const cancelButtons = screen.getAllByRole("button", { name: /^cancel$/i });
    expect(cancelButtons).toHaveLength(1);
    expect(cancelButtons[0]).toBeEnabled();

    await user.click(cancelButtons[0]);

    expect(confirmSpy).toHaveBeenCalled();
    await waitFor(() => {
      expect(bookingsApi.cancel).toHaveBeenCalledWith(11);
    });
    confirmSpy.mockRestore();
  });

  it("does not cancel when the confirmation dialog is declined", async () => {
    const user = userEvent.setup();
    const confirmSpy = vi.spyOn(window, "confirm").mockReturnValue(false);

    render(
      <MemoryRouter>
        <AuthContext.Provider
          value={{
            user: {
              id: 2,
              name: "Alice",
              email: "alice@example.com",
              role: "user",
              created_at: new Date().toISOString(),
            },
            token: "test-token",
            loading: false,
            isAuthenticated: true,
            isAdmin: false,
            login: vi.fn(),
            register: vi.fn(),
            logout: vi.fn(),
          }}
        >
          <MyBookingsPage />
        </AuthContext.Provider>
      </MemoryRouter>
    );

    expect(await screen.findByText("Future Jazz Fest")).toBeInTheDocument();
    await user.click(screen.getAllByRole("button", { name: /^cancel$/i })[0]);

    expect(confirmSpy).toHaveBeenCalled();
    expect(bookingsApi.cancel).not.toHaveBeenCalled();
    confirmSpy.mockRestore();
  });

  it("opens and closes digital ticket pass modal for confirmed booking", async () => {
    const user = userEvent.setup();

    render(
      <MemoryRouter>
        <AuthContext.Provider
          value={{
            user: {
              id: 2,
              name: "Alice",
              email: "alice@example.com",
              role: "user",
              created_at: new Date().toISOString(),
            },
            token: "test-token",
            loading: false,
            isAuthenticated: true,
            isAdmin: false,
            login: vi.fn(),
            register: vi.fn(),
            logout: vi.fn(),
          }}
        >
          <MyBookingsPage />
        </AuthContext.Provider>
      </MemoryRouter>
    );

    const viewTicketBtn = await screen.findByRole("button", { name: /view ticket/i });
    await user.click(viewTicketBtn);

    expect(await screen.findByRole("dialog")).toHaveTextContent("EH-00011");
    expect(screen.getByRole("dialog")).toHaveTextContent("Future Jazz Fest");

    await user.click(screen.getByRole("button", { name: /close pass/i }));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });
});

