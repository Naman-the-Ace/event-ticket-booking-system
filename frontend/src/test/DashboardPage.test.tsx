import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { bookingsApi, eventsApi } from "../api/endpoints";
import { AuthContext } from "../context/AuthContext";
import { DashboardPage } from "../pages/DashboardPage";
import type { EventItem } from "../types/api";

vi.mock("../api/endpoints", () => ({
  authApi: {
    login: vi.fn(),
    register: vi.fn(),
    me: vi.fn(),
  },
  eventsApi: {
    list: vi.fn(),
    search: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
    remove: vi.fn(),
  },
  bookingsApi: {
    book: vi.fn(),
    myBookings: vi.fn(),
    cancel: vi.fn(),
    addSeats: vi.fn(),
  },
}));

const sampleEvents: EventItem[] = [
  {
    id: 1,
    event_code: "CON-101",
    name: "Midnight Synthwave",
    venue: "Echo Arena",
    category: "concert",
    starts_at: new Date(Date.now() + 72 * 3600 * 1000).toISOString(),
    ticket_price: "50.00",
    seats_available: 12,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  },
  {
    id: 2,
    event_code: "SPT-102",
    name: "Sold Out Finals",
    venue: "National Stadium",
    category: "sports",
    starts_at: new Date(Date.now() + 96 * 3600 * 1000).toISOString(),
    ticket_price: "90.00",
    seats_available: 0,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  },
  {
    id: 3,
    event_code: "CNF-103",
    name: "Already Started Conf",
    venue: "Old Hall",
    category: "conference",
    starts_at: new Date(Date.now() - 3600 * 1000).toISOString(),
    ticket_price: "30.00",
    seats_available: 15,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  },
];

function renderDashboard() {
  return render(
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
        <DashboardPage />
      </AuthContext.Provider>
    </MemoryRouter>
  );
}

describe("DashboardPage", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(eventsApi.list).mockResolvedValue(sampleEvents);
  });

  it("renders events, disables book for sold-out or past events, and books tickets", async () => {
    const user = userEvent.setup();
    vi.mocked(bookingsApi.book).mockResolvedValueOnce({
      id: 10,
      user_id: 2,
      event_id: 1,
      tickets: 2,
      unit_price: "50.00",
      total_price: "100.00",
      booked_at: new Date().toISOString(),
      status: "confirmed",
      cancelled_at: null,
      event: sampleEvents[0],
    });

    renderDashboard();

    expect(await screen.findByText("Midnight Synthwave")).toBeInTheDocument();
    expect(screen.getByText("Sold Out Finals")).toBeInTheDocument();
    expect(screen.getByText("Already Started Conf")).toBeInTheDocument();

    const bookButtons = screen.getAllByRole("button", { name: /^book$/i });
    expect(bookButtons[0]).toBeEnabled();
    expect(bookButtons[1]).toBeDisabled();
    expect(bookButtons[2]).toBeDisabled();

    await user.click(bookButtons[0]);
    const qtyInput = screen.getByLabelText(/tickets/i);
    await user.clear(qtyInput);
    await user.type(qtyInput, "2");
    await user.click(screen.getByRole("button", { name: /confirm booking/i }));

    await waitFor(() => {
      expect(bookingsApi.book).toHaveBeenCalledWith(1, 2);
    });
  });

  it("calls search endpoint when search filters are applied", async () => {
    const user = userEvent.setup();
    vi.mocked(eventsApi.search).mockResolvedValueOnce([sampleEvents[0]]);

    renderDashboard();
    await screen.findByText("Midnight Synthwave");

    await user.type(screen.getByPlaceholderText(/search by event name/i), "Synthwave");
    await user.click(screen.getByRole("button", { name: /search/i }));

    await waitFor(() => {
      expect(eventsApi.search).toHaveBeenCalledWith(
        expect.objectContaining({ name: "Synthwave" })
      );
    });
  });

  it("shows low-stock badge, supports hide sold out + sort_by, and refreshes on 409 conflict", async () => {
    const user = userEvent.setup();
    const lowStockEvent: EventItem = {
      ...sampleEvents[0],
      id: 9,
      event_code: "LOW-9",
      name: "Intimate Jazz Club",
      seats_available: 4,
    };
    vi.mocked(eventsApi.list).mockResolvedValue([lowStockEvent, sampleEvents[1]]);
    vi.mocked(eventsApi.search).mockResolvedValueOnce([lowStockEvent]);
    vi.mocked(bookingsApi.book).mockRejectedValueOnce({
      response: {
        data: {
          error: {
            code: "INSUFFICIENT_SEATS",
            message: "Not enough seats available for the requested number of tickets",
            details: [],
          },
        },
      },
    });

    renderDashboard();

    expect(await screen.findByText(/only 4 left/i)).toBeInTheDocument();

    await user.click(screen.getByLabelText(/hide sold out/i));
    await user.selectOptions(screen.getByLabelText(/sort by/i), "price_asc");
    await user.click(screen.getByRole("button", { name: /search/i }));

    await waitFor(() => {
      expect(eventsApi.search).toHaveBeenCalledWith(
        expect.objectContaining({
          available_only: true,
          sort_by: "price_asc",
        })
      );
    });

    await user.click(screen.getByRole("button", { name: /^book$/i }));
    await user.click(screen.getByRole("button", { name: /confirm booking/i }));

    expect(await screen.findByRole("alert")).toHaveTextContent(/not enough seats available/i);
    await waitFor(() => {
      expect(eventsApi.list).toHaveBeenCalledTimes(2);
    });
  });

  it("rejects ticket counts above available seats instead of silently clamping", async () => {
    const user = userEvent.setup();
    renderDashboard();

    expect(await screen.findByText("Midnight Synthwave")).toBeInTheDocument();

    await user.click(screen.getAllByRole("button", { name: /^book$/i })[0]);
    const qtyInput = screen.getByLabelText(/tickets/i);
    await user.clear(qtyInput);
    await user.type(qtyInput, "50");

    expect(await screen.findByRole("alert")).toHaveTextContent(/only 12 seat\(s\) available/i);
    expect(screen.getByRole("button", { name: /confirm booking/i })).toBeDisabled();

    await user.click(screen.getByRole("button", { name: /confirm booking/i }));
    expect(bookingsApi.book).not.toHaveBeenCalled();
  });
});

