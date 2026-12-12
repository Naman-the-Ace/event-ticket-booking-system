import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { analyticsApi, bookingsApi, eventsApi } from "../api/endpoints";
import { AuthContext } from "../context/AuthContext";
import { AdminPage } from "../pages/AdminPage";
import type { EventItem } from "../types/api";

vi.mock("../api/endpoints", () => ({
  authApi: { login: vi.fn(), register: vi.fn(), me: vi.fn() },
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
  analyticsApi: {
    get: vi.fn(),
  },
}));

const existingEvent: EventItem = {
  id: 5,
  event_code: "EVT-500",
  name: "Existing Gala",
  venue: "Town Hall",
  category: "theatre",
  starts_at: new Date(Date.now() + 72 * 3600 * 1000).toISOString(),
  ticket_price: "75.00",
  seats_available: 40,
  created_at: new Date().toISOString(),
  updated_at: new Date().toISOString(),
};

describe("AdminPage", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(eventsApi.list).mockResolvedValue([existingEvent]);
    vi.mocked(analyticsApi.get).mockResolvedValue({
      total_events: 1,
      upcoming_events: 1,
      total_tickets_sold: 10,
      total_revenue: "750.00",
      cancelled_bookings: 1,
      events: [
        {
          event_id: 5,
          event_code: "EVT-500",
          name: "Existing Gala",
          category: "theatre",
          starts_at: existingEvent.starts_at,
          seats_available: 40,
          tickets_sold: 10,
          revenue: "750.00",
          occupancy_rate: 20.0,
        },
      ],
    });
  });

  it("allows admin to create an event and add seats", async () => {
    const user = userEvent.setup();
    vi.mocked(eventsApi.create).mockResolvedValueOnce({
      ...existingEvent,
      id: 6,
      event_code: "EVT-600",
      name: "New Tech Expo",
    });
    vi.mocked(bookingsApi.addSeats).mockResolvedValueOnce({
      ...existingEvent,
      seats_available: 65,
    });

    render(
      <MemoryRouter>
        <AuthContext.Provider
          value={{
            user: {
              id: 1,
              name: "Admin",
              email: "admin@eventhub.demo",
              role: "admin",
              created_at: new Date().toISOString(),
            },
            token: "admin-token",
            loading: false,
            isAuthenticated: true,
            isAdmin: true,
            login: vi.fn(),
            register: vi.fn(),
            logout: vi.fn(),
          }}
        >
          <AdminPage />
        </AuthContext.Provider>
      </MemoryRouter>
    );

    expect(await screen.findByText("Existing Gala")).toBeInTheDocument();

    await user.type(screen.getByLabelText(/event code/i), "EVT-600");
    await user.type(screen.getByLabelText(/event name/i), "New Tech Expo");
    await user.type(screen.getByLabelText(/^venue$/i), "Expo Center");
    await user.type(screen.getByLabelText(/ticket price/i), "120");
    await user.type(screen.getByLabelText(/seats available/i), "50");
    await user.click(screen.getByRole("button", { name: /create event/i }));

    await waitFor(() => {
      expect(eventsApi.create).toHaveBeenCalledWith(
        expect.objectContaining({
          event_code: "EVT-600",
          name: "New Tech Expo",
          venue: "Expo Center",
        })
      );
    });

    await user.click(screen.getByRole("button", { name: /\+ add seats/i }));
    const seatsInput = screen.getByLabelText(/seats to add/i);
    await user.clear(seatsInput);
    await user.type(seatsInput, "25");
    await user.click(screen.getByRole("button", { name: /confirm seats/i }));

    await waitFor(() => {
      expect(bookingsApi.addSeats).toHaveBeenCalledWith(5, 25);
    });
  });

  it("renders analytics KPIs and supports editing and deleting an event", async () => {
    const user = userEvent.setup();
    const confirmSpy = vi.spyOn(window, "confirm").mockReturnValue(true);
    vi.mocked(eventsApi.update).mockResolvedValueOnce({
      ...existingEvent,
      name: "Updated Gala",
    });
    vi.mocked(eventsApi.remove).mockResolvedValueOnce();

    render(
      <MemoryRouter>
        <AuthContext.Provider
          value={{
            user: {
              id: 1,
              name: "Admin",
              email: "admin@eventhub.demo",
              role: "admin",
              created_at: new Date().toISOString(),
            },
            token: "admin-token",
            loading: false,
            isAuthenticated: true,
            isAdmin: true,
            login: vi.fn(),
            register: vi.fn(),
            logout: vi.fn(),
          }}
        >
          <AdminPage />
        </AuthContext.Provider>
      </MemoryRouter>
    );

    expect(await screen.findAllByText("$750.00")).not.toHaveLength(0);
    expect(screen.getByText("20% sold")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /^edit$/i }));
    const nameInput = screen.getByLabelText(/event name/i);
    await user.clear(nameInput);
    await user.type(nameInput, "Updated Gala");
    await user.click(screen.getByRole("button", { name: /update event/i }));

    await waitFor(() => {
      expect(eventsApi.update).toHaveBeenCalledWith(
        5,
        expect.objectContaining({ name: "Updated Gala" })
      );
    });
    // Updates must never carry seats_available (inventory changes go via add-seats)
    const updatePayload = vi.mocked(eventsApi.update).mock.calls[0][1];
    expect(updatePayload).not.toHaveProperty("seats_available");

    await user.click(screen.getByRole("button", { name: /^delete$/i }));
    expect(confirmSpy).toHaveBeenCalled();
    await waitFor(() => {
      expect(eventsApi.remove).toHaveBeenCalledWith(5);
    });
    confirmSpy.mockRestore();
  });

  it("does not delete an event when the confirmation dialog is declined", async () => {
    const user = userEvent.setup();
    const confirmSpy = vi.spyOn(window, "confirm").mockReturnValue(false);

    render(
      <MemoryRouter>
        <AuthContext.Provider
          value={{
            user: {
              id: 1,
              name: "Admin",
              email: "admin@eventhub.demo",
              role: "admin",
              created_at: new Date().toISOString(),
            },
            token: "admin-token",
            loading: false,
            isAuthenticated: true,
            isAdmin: true,
            login: vi.fn(),
            register: vi.fn(),
            logout: vi.fn(),
          }}
        >
          <AdminPage />
        </AuthContext.Provider>
      </MemoryRouter>
    );

    expect(await screen.findByText("Existing Gala")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: /^delete$/i }));

    expect(confirmSpy).toHaveBeenCalled();
    expect(eventsApi.remove).not.toHaveBeenCalled();
    confirmSpy.mockRestore();
  });
});

