import { apiClient } from "./client";
import type {
  AdminAnalytics,
  AuthResponse,
  BookingItem,
  EventCreatePayload,
  EventItem,
  EventUpdatePayload,
  SearchFilters,
  User,
} from "../types/api";

export const authApi = {
  async login(payload: { email: string; password: string }): Promise<AuthResponse> {
    const { data } = await apiClient.post<AuthResponse>("/api/auth/login", payload);
    return data;
  },

  async register(payload: {
    name: string;
    email: string;
    password: string;
  }): Promise<AuthResponse> {
    const { data } = await apiClient.post<AuthResponse>("/api/auth/register", payload);
    return data;
  },

  async me(): Promise<User> {
    const { data } = await apiClient.get<User>("/api/auth/me");
    return data;
  },
};

export const eventsApi = {
  async list(includePast = false): Promise<EventItem[]> {
    const { data } = await apiClient.get<EventItem[]>("/api/events", {
      params: includePast ? { include_past: true } : undefined,
    });
    return data;
  },

  async search(filters: SearchFilters): Promise<EventItem[]> {
    const params: Record<string, string> = {};
    if (filters.name?.trim()) params.name = filters.name.trim();
    if (filters.venue?.trim()) params.venue = filters.venue.trim();
    if (filters.category?.trim()) params.category = filters.category.trim();
    if (filters.date_from?.trim()) params.date_from = filters.date_from.trim();
    if (filters.date_to?.trim()) params.date_to = filters.date_to.trim();
    if (filters.min_price?.trim()) params.min_price = filters.min_price.trim();
    if (filters.max_price?.trim()) params.max_price = filters.max_price.trim();
    if (filters.available_only) params.available_only = "true";
    if (filters.sort_by && filters.sort_by !== "soonest") params.sort_by = filters.sort_by;

    const { data } = await apiClient.get<EventItem[]>("/api/events/search", { params });
    return data;
  },

  async create(payload: EventCreatePayload): Promise<EventItem> {
    const { data } = await apiClient.post<EventItem>("/api/events", payload);
    return data;
  },

  async update(eventId: number, payload: EventUpdatePayload): Promise<EventItem> {
    const { data } = await apiClient.put<EventItem>(`/api/events/${eventId}`, payload);
    return data;
  },

  async remove(eventId: number): Promise<void> {
    await apiClient.delete(`/api/events/${eventId}`);
  },
};

export const bookingsApi = {
  async book(eventId: number, tickets: number): Promise<BookingItem> {
    const { data } = await apiClient.post<BookingItem>(`/api/events/${eventId}/book`, {
      tickets,
    });
    return data;
  },

  async addSeats(eventId: number, seats: number): Promise<EventItem> {
    const { data } = await apiClient.post<EventItem>(`/api/events/${eventId}/add-seats`, {
      seats,
    });
    return data;
  },

  async myBookings(): Promise<BookingItem[]> {
    const { data } = await apiClient.get<BookingItem[]>("/api/bookings/me");
    return data;
  },

  async cancel(bookingId: number): Promise<BookingItem> {
    const { data } = await apiClient.post<BookingItem>(`/api/bookings/${bookingId}/cancel`);
    return data;
  },
};

export const analyticsApi = {
  async get(): Promise<AdminAnalytics> {
    const { data } = await apiClient.get<AdminAnalytics>("/api/admin/analytics");
    return data;
  },
};

