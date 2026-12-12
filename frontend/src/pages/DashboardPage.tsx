import { RotateCcw, Search, Zap } from "lucide-react";
import { useCallback, useEffect, useState } from "react";

import { extractApiError } from "../api/client";
import { bookingsApi, eventsApi } from "../api/endpoints";
import { EventCard } from "../components/EventCard";
import { Navbar } from "../components/Navbar";
import { useDelayedFlag } from "../hooks/useDelayedFlag";
import type { EventItem, EventSortOption, SearchFilters } from "../types/api";
import { formatMoney } from "../utils/money";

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

const CATEGORY_CHIPS = [
  { label: "All", value: "" },
  { label: "Concert", value: "concert" },
  { label: "Conference", value: "conference" },
  { label: "Sports", value: "sports" },
  { label: "Theatre", value: "theatre" },
];

export function DashboardPage() {
  const [events, setEvents] = useState<EventItem[]>([]);
  const [filters, setFilters] = useState<SearchFilters>(INITIAL_FILTERS);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const slowLoad = useDelayedFlag(loading);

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

  const runSearch = async (nextFilters: SearchFilters) => {
    setLoading(true);
    setError(null);
    try {
      const results = await eventsApi.search(nextFilters);
      setEvents(results);
    } catch (err) {
      setError(extractApiError(err, "Search failed"));
    } finally {
      setLoading(false);
    }
  };

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    await runSearch(filters);
  };

  const handleChipClick = async (categoryValue: string) => {
    const nextFilters = { ...filters, category: categoryValue };
    setFilters(nextFilters);
    await runSearch(nextFilters);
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
        `Booked ${booking.tickets} ticket(s) for ${booking.event.name} (${formatMoney(booking.total_price)}).`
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
    <div className="min-h-screen">
      <Navbar />

      <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
        <section className="mb-8 rounded-2xl border-2 border-black bg-[#A855F7] p-7 text-white shadow-neo-lg">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <span className="inline-flex items-center gap-1.5 rounded-lg border-2 border-black bg-[#A3E635] px-2.5 py-1 font-mono text-xs font-bold uppercase text-[#09090B]">
                <Zap className="h-3.5 w-3.5" /> Live Box Office
              </span>
              <h1 className="mt-3 font-display text-3xl font-bold tracking-tight sm:text-4xl">
                Discover Upcoming Events
              </h1>
              <p className="mt-2 max-w-2xl text-sm text-purple-100">
                Browse live concerts, tech conferences, championship sports, and theatre shows.
                Filter by venue, category, date, or price and lock in your pass instantly.
              </p>
            </div>
            <div className="rounded-2xl border-2 border-black bg-[#0B0B10] px-5 py-3 text-center shadow-neo">
              <p className="font-mono text-[11px] font-bold uppercase tracking-wider text-[#A1A1AA]">
                Showing
              </p>
              <p className="font-mono text-2xl font-bold text-[#A3E635]">{events.length}</p>
            </div>
          </div>
        </section>

        <section className="neo-card mb-8 p-5">
          <div className="mb-4 flex flex-wrap items-center gap-2">
            {CATEGORY_CHIPS.map((chip) => {
              const active = (filters.category ?? "") === chip.value;
              return (
                <button
                  key={chip.label}
                  type="button"
                  onClick={() => void handleChipClick(chip.value)}
                  className={`rounded-xl border-2 px-3.5 py-1.5 font-mono text-xs font-bold uppercase transition-all ${
                    active
                      ? "border-black bg-[#A3E635] text-[#09090B] shadow-neo"
                      : "border-[#2A2A3C] bg-[#0B0B10] text-[#A1A1AA] hover:border-[#C084FC] hover:text-white"
                  }`}
                >
                  {chip.label}
                </button>
              );
            })}
          </div>

          <form onSubmit={handleSearch} className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <input
              type="text"
              value={filters.name ?? ""}
              onChange={(e) => setFilters((f) => ({ ...f, name: e.target.value }))}
              placeholder="Search by event name..."
              className="neo-input"
            />
            <input
              type="text"
              value={filters.venue ?? ""}
              onChange={(e) => setFilters((f) => ({ ...f, venue: e.target.value }))}
              placeholder="Venue"
              className="neo-input"
            />
            <select
              aria-label="Category"
              value={filters.category ?? ""}
              onChange={(e) => setFilters((f) => ({ ...f, category: e.target.value }))}
              className="neo-input"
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
                className="neo-input w-1/2"
              />
              <input
                type="number"
                min={0}
                step="0.01"
                value={filters.max_price ?? ""}
                onChange={(e) => setFilters((f) => ({ ...f, max_price: e.target.value }))}
                placeholder="Max $"
                className="neo-input w-1/2"
              />
            </div>

            <div className="flex items-center gap-2 sm:col-span-2">
              <input
                type="date"
                aria-label="Date from"
                value={filters.date_from ?? ""}
                onChange={(e) => setFilters((f) => ({ ...f, date_from: e.target.value }))}
                className="neo-input w-1/2"
              />
              <input
                type="date"
                aria-label="Date to"
                value={filters.date_to ?? ""}
                onChange={(e) => setFilters((f) => ({ ...f, date_to: e.target.value }))}
                className="neo-input w-1/2"
              />
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <select
                aria-label="Sort by"
                value={filters.sort_by ?? "soonest"}
                onChange={(e) =>
                  setFilters((f) => ({ ...f, sort_by: e.target.value as EventSortOption }))
                }
                className="neo-input flex-1"
              >
                <option value="soonest">Sort: Soonest</option>
                <option value="price_asc">Price: Low to High</option>
                <option value="price_desc">Price: High to Low</option>
                <option value="seats_desc">Most Seats</option>
              </select>
              <label className="inline-flex cursor-pointer items-center gap-2 text-sm font-semibold text-[#E4E4E7]">
                <input
                  type="checkbox"
                  checked={Boolean(filters.available_only)}
                  onChange={(e) =>
                    setFilters((f) => ({ ...f, available_only: e.target.checked }))
                  }
                  className="h-4 w-4 rounded border-2 border-[#2A2A3C] bg-[#0B0B10] accent-[#A3E635]"
                />
                <span>Hide sold out</span>
              </label>
            </div>

            <div className="flex items-center gap-2 lg:justify-end">
              <button
                type="button"
                onClick={handleReset}
                className="neo-btn-secondary px-4 py-2.5 text-sm"
              >
                <RotateCcw className="h-4 w-4" />
                Reset
              </button>
              <button type="submit" className="neo-btn-primary px-5 py-2.5 text-sm">
                <Search className="h-4 w-4" />
                Search
              </button>
            </div>
          </form>
        </section>

        {feedback && (
          <div
            role="status"
            className="mb-6 rounded-xl border-2 border-[#A3E635] bg-[#A3E635]/15 px-4 py-3 text-sm font-semibold text-[#D9F99D]"
          >
            {feedback}
          </div>
        )}

        {error && (
          <div
            role="alert"
            className="mb-6 rounded-xl border-2 border-[#FB7185] bg-[#FB7185]/15 px-4 py-3 text-sm font-semibold text-[#FDA4AF]"
          >
            {error}
          </div>
        )}

        {loading ? (
          <div>
            {slowLoad && (
              <p
                role="status"
                className="mb-4 rounded-xl border-2 border-[#FBBF24] bg-[#FBBF24]/15 px-4 py-3 text-sm font-semibold text-[#FDE68A]"
              >
                The server may be waking up from a cold start — first load on Render can take up
                to a minute. Hang tight!
              </p>
            )}
            <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {[1, 2, 3].map((n) => (
                <div
                  key={n}
                  className="h-72 animate-pulse rounded-2xl border-2 border-[#2A2A3C] bg-[#15151F] p-5"
                />
              ))}
            </div>
          </div>
        ) : events.length === 0 ? (
          <div className="rounded-2xl border-2 border-dashed border-[#2A2A3C] bg-[#15151F] p-12 text-center">
            <p className="font-display text-lg font-bold text-white">
              No matching upcoming events found.
            </p>
            <p className="mt-1 text-sm text-[#A1A1AA]">
              Try clearing your filters to view all scheduled events.
            </p>
          </div>
        ) : (
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {events.map((event, index) => (
              <EventCard key={event.id} event={event} index={index} onBook={handleBook} />
            ))}
          </div>
        )}
      </main>
    </div>
  );
}
