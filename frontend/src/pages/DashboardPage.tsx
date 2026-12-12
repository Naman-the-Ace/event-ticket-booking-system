import { RotateCcw, Search } from "lucide-react";
import { useCallback, useEffect, useState } from "react";

import { extractApiError } from "../api/client";
import { bookingsApi, eventsApi } from "../api/endpoints";
import { EventCard } from "../components/EventCard";
import { Navbar } from "../components/Navbar";
import type { EventItem, EventSortOption, SearchFilters } from "../types/api";

const INITIAL_FILTERS: SearchFilters = {
  name: "",
  venue: "",
  category: "",
  date_from: "",
  date_to: "",
  min_price: "",
  max_price: "",
  available_only: false,
  sort_by: "soonest",
};

export function DashboardPage() {
  const [events, setEvents] = useState<EventItem[]>([]);
  const [filters, setFilters] = useState<SearchFilters>(INITIAL_FILTERS);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  const loadUpcoming = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const list = await eventsApi.list();
      setEvents(list);
    } catch (err) {
      setError(extractApiError(err, "Unable to load events"));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadUpcoming();
  }, [loadUpcoming]);

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const results = await eventsApi.search(filters);
      setEvents(results);
    } catch (err) {
      setError(extractApiError(err, "Search failed"));
    } finally {
      setLoading(false);
    }
  };

  const handleReset = () => {
    setFilters(INITIAL_FILTERS);
    void loadUpcoming();
  };

  const handleBook = async (eventId: number, tickets: number) => {
    setError(null);
    setFeedback(null);
    try {
      const booking = await bookingsApi.book(eventId, tickets);
      setFeedback(
        `Booked ${booking.tickets} ticket(s) for ${booking.event.name} ($${booking.total_price.toFixed(2)}).`
      );
      await loadUpcoming();
    } catch (err) {
      setError(extractApiError(err, "Could not complete booking"));
      try {
        const refreshed = await eventsApi.list();
        setEvents(refreshed);
      } catch {
        // Keep the original booking error message visible
      }
    }
  };

  return (
    <div className="min-h-screen bg-slate-50">
      <Navbar />

      <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
        <section className="mb-8 rounded-3xl bg-gradient-to-r from-indigo-600 via-indigo-700 to-violet-700 p-7 text-white shadow-lg">
          <h1 className="text-3xl font-extrabold tracking-tight">Discover Upcoming Events</h1>
          <p className="mt-2 max-w-2xl text-sm text-indigo-100">
            Browse live concerts, tech conferences, championship sports, and theatre shows. Filter
            by venue, category, date, or price and lock in your tickets instantly.
          </p>
        </section>

        <section className="mb-8 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <form onSubmit={handleSearch} className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <input
              type="text"
              value={filters.name ?? ""}
              onChange={(e) => setFilters((f) => ({ ...f, name: e.target.value }))}
              placeholder="Search by event name..."
              className="rounded-xl border border-slate-300 px-3.5 py-2 text-sm focus:border-indigo-500 focus:outline-none"
            />
            <input
              type="text"
              value={filters.venue ?? ""}
              onChange={(e) => setFilters((f) => ({ ...f, venue: e.target.value }))}
              placeholder="Venue"
              className="rounded-xl border border-slate-300 px-3.5 py-2 text-sm focus:border-indigo-500 focus:outline-none"
            />
            <select
              aria-label="Category"
              value={filters.category ?? ""}
              onChange={(e) => setFilters((f) => ({ ...f, category: e.target.value }))}
              className="rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm focus:border-indigo-500 focus:outline-none"
            >
              <option value="">All Categories</option>
              <option value="concert">Concert</option>
              <option value="conference">Conference</option>
              <option value="sports">Sports</option>
              <option value="theatre">Theatre</option>
            </select>
            <div className="flex gap-2">
              <input
                type="number"
                min={0}
                step="0.01"
                value={filters.min_price ?? ""}
                onChange={(e) => setFilters((f) => ({ ...f, min_price: e.target.value }))}
                placeholder="Min $"
                className="w-1/2 rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
              />
              <input
                type="number"
                min={0}
                step="0.01"
                value={filters.max_price ?? ""}
                onChange={(e) => setFilters((f) => ({ ...f, max_price: e.target.value }))}
                placeholder="Max $"
                className="w-1/2 rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
              />
            </div>

            <div className="flex items-center gap-2 sm:col-span-2">
              <input
                type="date"
                aria-label="Date from"
                value={filters.date_from ?? ""}
                onChange={(e) => setFilters((f) => ({ ...f, date_from: e.target.value }))}
                className="w-1/2 rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
              />
              <input
                type="date"
                aria-label="Date to"
                value={filters.date_to ?? ""}
                onChange={(e) => setFilters((f) => ({ ...f, date_to: e.target.value }))}
                className="w-1/2 rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
              />
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <select
                aria-label="Sort by"
                value={filters.sort_by ?? "soonest"}
                onChange={(e) =>
                  setFilters((f) => ({ ...f, sort_by: e.target.value as EventSortOption }))
                }
                className="flex-1 rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
              >
                <option value="soonest">Sort: Soonest</option>
                <option value="price_asc">Price: Low to High</option>
                <option value="price_desc">Price: High to Low</option>
                <option value="seats_desc">Most Seats</option>
              </select>
              <label className="inline-flex cursor-pointer items-center gap-1.5 text-sm font-medium text-slate-700">
                <input
                  type="checkbox"
                  checked={Boolean(filters.available_only)}
                  onChange={(e) =>
                    setFilters((f) => ({ ...f, available_only: e.target.checked }))
                  }
                  className="h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                />
                <span>Hide sold out</span>
              </label>
            </div>

            <div className="flex items-center gap-2 lg:justify-end">
              <button
                type="button"
                onClick={handleReset}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
              >
                <RotateCcw className="h-4 w-4" />
                Reset
              </button>
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-5 py-2 text-sm font-semibold text-white shadow-sm hover:bg-indigo-700"
              >
                <Search className="h-4 w-4" />
                Search
              </button>
            </div>
          </form>
        </section>

        {feedback && (
          <div
            role="status"
            className="mb-6 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-800"
          >
            {feedback}
          </div>
        )}

        {error && (
          <div
            role="alert"
            className="mb-6 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-700"
          >
            {error}
          </div>
        )}

        {loading ? (
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {[1, 2, 3].map((n) => (
              <div
                key={n}
                className="h-64 animate-pulse rounded-2xl border border-slate-200 bg-white p-5"
              />
            ))}
          </div>
        ) : events.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center">
            <p className="text-base font-semibold text-slate-700">No matching upcoming events found.</p>
            <p className="mt-1 text-sm text-slate-500">Try clearing your filters to view all events.</p>
          </div>
        ) : (
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {events.map((event) => (
              <EventCard key={event.id} event={event} onBook={handleBook} />
            ))}
          </div>
        )}
      </main>
    </div>
  );
}
