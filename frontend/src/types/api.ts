export type UserRole = "user" | "admin";

export interface User {
  id: number;
  name: string;
  email: string;
  role: UserRole;
  created_at: string;
}

export interface AuthResponse {
  access_token: string;
  token_type: string;
  user: User;
}

// Monetary values are serialized by the API as fixed 2-decimal strings
// (e.g. "49.50") so no binary float ever crosses the wire. Use the helpers
// in ../utils/money for display and arithmetic.
export interface EventItem {
  id: number;
  event_code: string;
  name: string;
  venue: string;
  category: string;
  starts_at: string;
  ticket_price: string;
  seats_available: number;
  created_at: string;
  updated_at: string;
}

export interface EventCreatePayload {
  event_code: string;
  name: string;
  venue: string;
  category: string;
  starts_at: string;
  ticket_price: string;
  seats_available: number;
}

// Updates never carry seats_available; use the add-seats endpoint instead.
export interface EventUpdatePayload {
  event_code: string;
  name: string;
  venue: string;
  category: string;
  starts_at: string;
  ticket_price: string;
}

export interface BookingEventSummary {
  id: number;
  event_code: string;
  name: string;
  venue: string;
  category: string;
  starts_at: string;
  ticket_price: string;
}

export interface BookingItem {
  id: number;
  user_id: number;
  event_id: number;
  tickets: number;
  unit_price: string;
  total_price: string;
  booked_at: string;
  status: "confirmed" | "cancelled";
  cancelled_at: string | null;
  event: BookingEventSummary;
}

export type EventSortOption = "soonest" | "price_asc" | "price_desc" | "seats_desc";

export interface SearchFilters {
  name?: string;
  venue?: string;
  category?: string;
  date_from?: string;
  date_to?: string;
  min_price?: string;
  max_price?: string;
  available_only?: boolean;
  sort_by?: EventSortOption;
}

export interface EventAnalyticsItem {
  event_id: number;
  event_code: string;
  name: string;
  category: string;
  starts_at: string;
  seats_available: number;
  tickets_sold: number;
  revenue: string;
  occupancy_rate: number;
}

export interface AdminAnalytics {
  total_events: number;
  upcoming_events: number;
  total_tickets_sold: number;
  total_revenue: string;
  cancelled_bookings: number;
  events: EventAnalyticsItem[];
}

export interface ApiErrorDetail {
  field?: string;
  message?: string;
  reason?: string;
}

export interface ApiErrorEnvelope {
  error: {
    code: string;
    message: string;
    details: ApiErrorDetail[];
  };
}
