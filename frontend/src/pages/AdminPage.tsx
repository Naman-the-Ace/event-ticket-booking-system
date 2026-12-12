import { BarChart3, DollarSign, Pencil, Plus, Ticket, Trash2, TrendingUp } from "lucide-react";
import { useCallback, useEffect, useState } from "react";

import { extractApiError } from "../api/client";
import { analyticsApi, bookingsApi, eventsApi } from "../api/endpoints";
import { Navbar } from "../components/Navbar";
import { useDelayedFlag } from "../hooks/useDelayedFlag";
import type {
  AdminAnalytics,
  EventCreatePayload,
  EventItem,
  EventUpdatePayload,
} from "../types/api";
import { formatMoney } from "../utils/money";

function defaultStartsAtLocal(): string {
  const future = new Date(Date.now() + 7 * 24 * 3600 * 1000);
  future.setMinutes(0, 0, 0);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${future.getFullYear()}-${pad(future.getMonth() + 1)}-${pad(future.getDate())}T${pad(
    future.getHours()
  )}:${pad(future.getMinutes())}`;
}

function toDatetimeLocalValue(iso: string): string {
  const d = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(
    d.getHours()
  )}:${pad(d.getMinutes())}`;
}

export function AdminPage() {
  const [events, setEvents] = useState<EventItem[]>([]);
  const [analytics, setAnalytics] = useState<AdminAnalytics | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  const [editingId, setEditingId] = useState<number | null>(null);
  const [eventCode, setEventCode] = useState("");
  const [name, setName] = useState("");
  const [venue, setVenue] = useState("");
  const [category, setCategory] = useState("concert");
  const [startsAt, setStartsAt] = useState(defaultStartsAtLocal);
  const [ticketPrice, setTicketPrice] = useState("");
  const [seatsAvailable, setSeatsAvailable] = useState("");
  const [saving, setSaving] = useState(false);

  const [addingSeatsId, setAddingSeatsId] = useState<number | null>(null);
  const [seatsToAdd, setSeatsToAdd] = useState("20");
  const slowLoad = useDelayedFlag(loading);

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    try {
      const [list, stats] = await Promise.all([
        eventsApi.list(true),
        analyticsApi.get().catch(() => null),
      ]);
      setEvents(list);
      setAnalytics(stats);
    } catch (err) {
      setError(extractApiError(err, "Unable to load events"));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadDashboard();
  }, [loadDashboard]);

  const resetForm = () => {
    setEditingId(null);
    setEventCode("");
    setName("");
    setVenue("");
    setCategory("concert");
    setStartsAt(defaultStartsAtLocal());
    setTicketPrice("");
    setSeatsAvailable("");
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setFeedback(null);
    setSaving(true);

    try {
      if (editingId !== null) {
        // Updates never send seats_available; inventory changes go through add-seats.
        const payload: EventUpdatePayload = {
          event_code: eventCode,
          name,
          venue,
          category,
          starts_at: new Date(startsAt).toISOString(),
          ticket_price: ticketPrice,
        };
        const updated = await eventsApi.update(editingId, payload);
        setFeedback(`Updated event ${updated.event_code}.`);
      } else {
        const payload: EventCreatePayload = {
          event_code: eventCode,
          name,
          venue,
          category,
          starts_at: new Date(startsAt).toISOString(),
          ticket_price: ticketPrice,
          seats_available: Number.parseInt(seatsAvailable, 10),
        };
        const created = await eventsApi.create(payload);
        setFeedback(`Created event ${created.event_code}.`);
      }
      resetForm();
      await loadDashboard();
    } catch (err) {
      setError(extractApiError(err, "Failed to save event"));
    } finally {
      setSaving(false);
    }
  };

  const startEdit = (ev: EventItem) => {
    setEditingId(ev.id);
    setEventCode(ev.event_code);
    setName(ev.name);
    setVenue(ev.venue);
    setCategory(ev.category);
    setStartsAt(toDatetimeLocalValue(ev.starts_at));
    setTicketPrice(ev.ticket_price);
    setSeatsAvailable(String(ev.seats_available));
  };

  const handleDelete = async (ev: EventItem) => {
    if (
      !window.confirm(
        `Delete event "${ev.event_code}" (${ev.name})? This cannot be undone. Events with confirmed bookings are rejected by the server.`
      )
    ) {
      return;
    }
    setError(null);
    setFeedback(null);
    try {
      await eventsApi.remove(ev.id);
      setFeedback(`Deleted event ${ev.event_code}.`);
      await loadDashboard();
    } catch (err) {
      setError(extractApiError(err, "Failed to delete event"));
    }
  };

  const handleAddSeats = async (e: React.FormEvent, eventId: number) => {
    e.preventDefault();
    setError(null);
    setFeedback(null);
    try {
      const updated = await bookingsApi.addSeats(eventId, Number.parseInt(seatsToAdd, 10));
      setFeedback(`Added seats to ${updated.event_code}. Available: ${updated.seats_available}.`);
      setAddingSeatsId(null);
      setSeatsToAdd("20");
      await loadDashboard();
    } catch (err) {
      setError(extractApiError(err, "Failed to add seats"));
    }
  };

  const analyticsById = new Map(analytics?.events.map((item) => [item.event_id, item]) ?? []);

  return (
    <div className="min-h-screen">
      <Navbar />

      <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
        <div className="mb-6">
          <h1 className="font-display text-3xl font-bold text-white">Admin Studio</h1>
          <p className="mt-1 text-sm text-[#A1A1AA]">
            Monitor confirmed revenue, occupancy rates, schedules, pricing, and seat inventory.
          </p>
        </div>

        {analytics && (
          <section
            aria-label="Revenue and Occupancy Analytics"
            className="mb-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4"
          >
            <div className="neo-card p-5">
              <div className="flex items-center justify-between font-mono text-xs font-bold uppercase tracking-wider text-[#A1A1AA]">
                <span>Confirmed Revenue</span>
                <DollarSign className="h-4 w-4 text-[#A3E635]" />
              </div>
              <p className="mt-2 font-mono text-2xl font-bold text-[#A3E635]">
                {formatMoney(analytics.total_revenue)}
              </p>
            </div>

            <div className="neo-card p-5">
              <div className="flex items-center justify-between font-mono text-xs font-bold uppercase tracking-wider text-[#A1A1AA]">
                <span>Tickets Sold</span>
                <Ticket className="h-4 w-4 text-[#C084FC]" />
              </div>
              <p className="mt-2 font-mono text-2xl font-bold text-white">
                {analytics.total_tickets_sold}
              </p>
            </div>

            <div className="neo-card p-5">
              <div className="flex items-center justify-between font-mono text-xs font-bold uppercase tracking-wider text-[#A1A1AA]">
                <span>Upcoming Events</span>
                <TrendingUp className="h-4 w-4 text-[#38BDF8]" />
              </div>
              <p className="mt-2 font-mono text-2xl font-bold text-white">
                {analytics.upcoming_events} / {analytics.total_events}
              </p>
            </div>

            <div className="neo-card p-5">
              <div className="flex items-center justify-between font-mono text-xs font-bold uppercase tracking-wider text-[#A1A1AA]">
                <span>Cancelled Bookings</span>
                <BarChart3 className="h-4 w-4 text-[#FBBF24]" />
              </div>
              <p className="mt-2 font-mono text-2xl font-bold text-[#FBBF24]">
                {analytics.cancelled_bookings}
              </p>
            </div>
          </section>
        )}

        {feedback && (
          <div
            role="status"
            className="mb-5 rounded-xl border-2 border-[#A3E635] bg-[#A3E635]/15 px-4 py-3 text-sm font-semibold text-[#D9F99D]"
          >
            {feedback}
          </div>
        )}

        {error && (
          <div
            role="alert"
            className="mb-5 rounded-xl border-2 border-[#FB7185] bg-[#FB7185]/15 px-4 py-3 text-sm font-semibold text-[#FDA4AF]"
          >
            {error}
          </div>
        )}

        <div className="grid gap-8 lg:grid-cols-3">
          <section className="neo-card p-6 lg:col-span-1">
            <h2 className="mb-4 font-display text-xl font-bold text-white">
              {editingId !== null ? "Edit Event" : "Create New Event"}
            </h2>

            <form onSubmit={handleSubmit} className="space-y-3.5">
              <div>
                <label
                  htmlFor="admin-code"
                  className="mb-1 block font-mono text-xs font-bold uppercase tracking-wider text-[#A1A1AA]"
                >
                  Event Code
                </label>
                <input
                  id="admin-code"
                  type="text"
                  required
                  value={eventCode}
                  onChange={(e) => setEventCode(e.target.value)}
                  placeholder="EVT-2026-01"
                  className="neo-input"
                />
              </div>

              <div>
                <label
                  htmlFor="admin-name"
                  className="mb-1 block font-mono text-xs font-bold uppercase tracking-wider text-[#A1A1AA]"
                >
                  Event Name
                </label>
                <input
                  id="admin-name"
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Summer Indie Fest"
                  className="neo-input"
                />
              </div>

              <div>
                <label
                  htmlFor="admin-venue"
                  className="mb-1 block font-mono text-xs font-bold uppercase tracking-wider text-[#A1A1AA]"
                >
                  Venue
                </label>
                <input
                  id="admin-venue"
                  type="text"
                  required
                  value={venue}
                  onChange={(e) => setVenue(e.target.value)}
                  placeholder="Grand Civic Arena"
                  className="neo-input"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label
                    htmlFor="admin-category"
                    className="mb-1 block font-mono text-xs font-bold uppercase tracking-wider text-[#A1A1AA]"
                  >
                    Category
                  </label>
                  <select
                    id="admin-category"
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    className="neo-input"
                  >
                    <option value="concert">Concert</option>
                    <option value="conference">Conference</option>
                    <option value="sports">Sports</option>
                    <option value="theatre">Theatre</option>
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="admin-starts"
                    className="mb-1 block font-mono text-xs font-bold uppercase tracking-wider text-[#A1A1AA]"
                  >
                    Date & Time
                  </label>
                  <input
                    id="admin-starts"
                    type="datetime-local"
                    required
                    value={startsAt}
                    onChange={(e) => setStartsAt(e.target.value)}
                    className="neo-input"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label
                    htmlFor="admin-price"
                    className="mb-1 block font-mono text-xs font-bold uppercase tracking-wider text-[#A1A1AA]"
                  >
                    Ticket Price ($)
                  </label>
                  <input
                    id="admin-price"
                    type="number"
                    min={0}
                    step="0.01"
                    required
                    value={ticketPrice}
                    onChange={(e) => setTicketPrice(e.target.value)}
                    placeholder="49.50"
                    className="neo-input"
                  />
                </div>

                <div>
                  <label
                    htmlFor="admin-seats"
                    className="mb-1 block font-mono text-xs font-bold uppercase tracking-wider text-[#A1A1AA]"
                  >
                    Seats Available
                  </label>
                  {editingId !== null ? (
                    <p className="rounded-lg border-2 border-dashed border-[#2A2A3C] bg-[#15151F] px-3 py-2 text-xs text-[#A1A1AA]">
                      Use the "+ Add Seats" button on the event card to change inventory — editing
                      never overwrites seats.
                    </p>
                  ) : (
                    <input
                      id="admin-seats"
                      type="number"
                      min={0}
                      required
                      value={seatsAvailable}
                      onChange={(e) => setSeatsAvailable(e.target.value)}
                      placeholder="100"
                      className="neo-input"
                    />
                  )}
                </div>
              </div>

              <div className="flex gap-2 pt-2">
                <button
                  type="submit"
                  disabled={saving}
                  className="neo-btn-primary flex-1 py-2.5 text-sm"
                >
                  {saving
                    ? "Saving..."
                    : editingId !== null
                      ? "Update Event"
                      : "Create Event"}
                </button>
                {editingId !== null && (
                  <button
                    type="button"
                    onClick={resetForm}
                    className="neo-btn-secondary px-4 py-2.5 text-sm"
                  >
                    Cancel
                  </button>
                )}
              </div>
            </form>
          </section>

          <section className="space-y-4 lg:col-span-2">
            <h2 className="font-display text-xl font-bold text-white">
              Manage Events ({events.length})
            </h2>

            {loading ? (
              <div>
                {slowLoad && (
                  <p
                    role="status"
                    className="mb-4 rounded-xl border-2 border-[#FBBF24] bg-[#FBBF24]/15 px-4 py-3 text-sm font-semibold text-[#FDE68A]"
                  >
                    The server may be waking up from a cold start — first load on Render can take
                    up to a minute. Hang tight!
                  </p>
                )}
                <div className="h-48 animate-pulse rounded-2xl border-2 border-[#2A2A3C] bg-[#15151F]" />
              </div>
            ) : events.length === 0 ? (
              <div className="rounded-2xl border-2 border-dashed border-[#2A2A3C] bg-[#15151F] p-10 text-center text-sm text-[#A1A1AA]">
                No events found. Create one using the form on the left.
              </div>
            ) : (
              events.map((ev) => {
                const stats = analyticsById.get(ev.id);

                return (
                  <article key={ev.id} className="neo-card p-5">
                    <div className="flex flex-wrap items-start justify-between gap-4">
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="rounded-md border border-[#2A2A3C] bg-[#0B0B10] px-2 py-0.5 font-mono text-xs font-bold text-[#A1A1AA]">
                            {ev.event_code}
                          </span>
                          <span className="rounded-md border border-[#C084FC]/50 bg-[#A855F7]/20 px-2 py-0.5 font-mono text-[11px] font-bold uppercase text-[#E9D5FF]">
                            {ev.category}
                          </span>
                          {stats && (
                            <span className="rounded-md border border-black bg-[#A3E635] px-2 py-0.5 font-mono text-[11px] font-bold text-[#09090B]">
                              {stats.occupancy_rate}% sold
                            </span>
                          )}
                        </div>
                        <h3 className="mt-1.5 font-display text-lg font-bold text-white">
                          {ev.name}
                        </h3>
                        <p className="text-sm text-[#A1A1AA]">
                          {ev.venue} • {new Date(ev.starts_at).toLocaleString()}
                        </p>
                        <p className="mt-1.5 font-mono text-xs font-bold text-[#E4E4E7]">
                          {formatMoney(ev.ticket_price)} • {ev.seats_available} seats available
                          {stats
                            ? ` • ${stats.tickets_sold} sold (${formatMoney(stats.revenue)})`
                            : ""}
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() =>
                            setAddingSeatsId((cur) => (cur === ev.id ? null : ev.id))
                          }
                          className="neo-btn-primary px-3 py-1.5 text-xs"
                        >
                          <Plus className="h-3.5 w-3.5" />+ Add Seats
                        </button>
                        <button
                          type="button"
                          onClick={() => startEdit(ev)}
                          className="neo-btn-secondary px-3 py-1.5 text-xs"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(ev)}
                          className="neo-btn-danger px-3 py-1.5 text-xs"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          Delete
                        </button>
                      </div>
                    </div>

                    {addingSeatsId === ev.id && (
                      <form
                        onSubmit={(e) => handleAddSeats(e, ev.id)}
                        className="mt-4 flex flex-wrap items-center gap-3 rounded-xl border-2 border-[#2A2A3C] bg-[#0B0B10] p-3"
                      >
                        <label
                          htmlFor={`add-seats-${ev.id}`}
                          className="font-mono text-xs font-bold uppercase text-[#A1A1AA]"
                        >
                          Seats to Add
                        </label>
                        <input
                          id={`add-seats-${ev.id}`}
                          type="number"
                          min={1}
                          required
                          value={seatsToAdd}
                          onChange={(e) => setSeatsToAdd(e.target.value)}
                          className="w-24 rounded-lg border-2 border-[#2A2A3C] bg-[#15151F] px-2.5 py-1.5 font-mono text-sm font-bold text-white focus:border-[#A3E635] focus:outline-none"
                        />
                        <button type="submit" className="neo-btn-primary px-3.5 py-1.5 text-xs">
                          Confirm Seats
                        </button>
                      </form>
                    )}
                  </article>
                );
              })
            )}
          </section>
        </div>
      </main>
    </div>
  );
}
