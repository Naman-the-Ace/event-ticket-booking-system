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

export interface EventItem {
  id: number;
  event_code: string;
  name: string;
  venue: string;
  category: string;
  starts_at: string;
  ticket_price: number;
  seats_available: number;
  created_at: string;
  updated_at: string;
}

export interface EventPayload {
  event_code: string;
  name: string;
  venue: string;
  category: string;
  starts_at: string;
  ticket_price: number;
  seats_available: number;
}

export interface BookingEventSummary {
  id: number;
  event_code: string;
  name: string;
  venue: string;
  category: string;
  starts_at: string;
  ticket_price: number;
}

export interface BookingItem {
  id: number;
  user_id: number;
  event_id: number;
  tickets: number;
  total_price: number;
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
  revenue: number;
  occupancy_rate: number;
}

export interface AdminAnalytics {
  total_events: number;
  upcoming_events: number;
  total_tickets_sold: number;
  total_revenue: number;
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

