import { BarChart3, DollarSign, Pencil, Plus, Ticket, Trash2, TrendingUp } from "lucide-react";
import { useCallback, useEffect, useState } from "react";

import { extractApiError } from "../api/client";
import { analyticsApi, bookingsApi, eventsApi } from "../api/endpoints";
import { Navbar } from "../components/Navbar";
import type { AdminAnalytics, EventItem, EventPayload } from "../types/api";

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

    const payload: EventPayload = {
      event_code: eventCode,
      name,
      venue,
      category,
      starts_at: new Date(startsAt).toISOString(),
      ticket_price: Number.parseFloat(ticketPrice),
      seats_available: Number.parseInt(seatsAvailable, 10),
    };

    try {
      if (editingId !== null) {
        const updated = await eventsApi.update(editingId, payload);
        setFeedback(`Updated event ${updated.event_code}.`);
      } else {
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
    setTicketPrice(String(ev.ticket_price));
    setSeatsAvailable(String(ev.seats_available));
  };

  const handleDelete = async (ev: EventItem) => {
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
    <div className="min-h-screen bg-slate-50">
      <Navbar />

      <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
        <div className="mb-6">
          <h1 className="text-2xl font-bold text-slate-900">Admin Studio</h1>
          <p className="text-sm text-slate-500">
            Track revenue and occupancy, create events, update schedules or pricing, and add seats.
          </p>
        </div>

        {analytics && (
          <section aria-label="Revenue and Occupancy Analytics" className="mb-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <div className="flex items-center justify-between text-xs font-semibold uppercase tracking-wide text-slate-500">
                <span>Confirmed Revenue</span>
                <DollarSign className="h-4 w-4 text-emerald-600" />
              </div>
              <p className="mt-2 text-2xl font-extrabold text-slate-900">
                ${analytics.total_revenue.toFixed(2)}
              </p>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <div className="flex items-center justify-between text-xs font-semibold uppercase tracking-wide text-slate-500">
                <span>Tickets Sold</span>
                <Ticket className="h-4 w-4 text-indigo-600" />
              </div>
              <p className="mt-2 text-2xl font-extrabold text-slate-900">
                {analytics.total_tickets_sold}
              </p>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <div className="flex items-center justify-between text-xs font-semibold uppercase tracking-wide text-slate-500">
                <span>Upcoming Events</span>
                <TrendingUp className="h-4 w-4 text-sky-600" />
              </div>
              <p className="mt-2 text-2xl font-extrabold text-slate-900">
                {analytics.upcoming_events} / {analytics.total_events}
              </p>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <div className="flex items-center justify-between text-xs font-semibold uppercase tracking-wide text-slate-500">
                <span>Cancelled Bookings</span>
                <BarChart3 className="h-4 w-4 text-amber-600" />
              </div>
              <p className="mt-2 text-2xl font-extrabold text-slate-900">
                {analytics.cancelled_bookings}
              </p>
            </div>
          </section>
        )}

        {feedback && (
          <div
            role="status"
            className="mb-5 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-800"
          >
            {feedback}
          </div>
        )}

        {error && (
          <div
            role="alert"
            className="mb-5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-700"
          >
            {error}
          </div>
        )}

        <div className="grid gap-8 lg:grid-cols-3">
          <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm lg:col-span-1">
            <h2 className="mb-4 text-lg font-bold text-slate-900">
              {editingId !== null ? "Edit Event" : "Create New Event"}
            </h2>

            <form onSubmit={handleSubmit} className="space-y-3.5">
              <div>
                <label
                  htmlFor="admin-code"
                  className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-600"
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
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="admin-name"
                  className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-600"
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
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="admin-venue"
                  className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-600"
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
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label
                    htmlFor="admin-category"
                    className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-600"
                  >
                    Category
                  </label>
                  <select
                    id="admin-category"
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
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
                    className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-600"
                  >
                    Date & Time
                  </label>
                  <input
                    id="admin-starts"
                    type="datetime-local"
                    required
                    value={startsAt}
                    onChange={(e) => setStartsAt(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label
                    htmlFor="admin-price"
                    className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-600"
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
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
                  />
                </div>

                <div>
                  <label
                    htmlFor="admin-seats"
                    className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-600"
                  >
                    Seats Available
                  </label>
                  <input
                    id="admin-seats"
                    type="number"
                    min={0}
                    required
                    value={seatsAvailable}
                    onChange={(e) => setSeatsAvailable(e.target.value)}
                    placeholder="100"
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
                  />
                </div>
              </div>

              <div className="flex gap-2 pt-2">
                <button
                  type="submit"
                  disabled={saving}
                  className="flex-1 rounded-xl bg-indigo-600 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-indigo-700 disabled:opacity-60"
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
                    className="rounded-xl border border-slate-300 px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    Cancel
                  </button>
                )}
              </div>
            </form>
          </section>

          <section className="space-y-4 lg:col-span-2">
            <h2 className="text-lg font-bold text-slate-900">Manage Events ({events.length})</h2>

            {loading ? (
              <div className="h-48 animate-pulse rounded-2xl border border-slate-200 bg-white" />
            ) : events.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center text-sm text-slate-500">
                No events found. Create one using the form on the left.
              </div>
            ) : (
              events.map((ev) => {
                const stats = analyticsById.get(ev.id);

                return (
                  <article
                    key={ev.id}
                    className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-4">
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-xs font-semibold text-slate-500">
                            {ev.event_code}
                          </span>
                          <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs font-semibold capitalize text-slate-700">
                            {ev.category}
                          </span>
                          {stats && (
                            <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-xs font-semibold text-emerald-700">
                              {stats.occupancy_rate}% sold
                            </span>
                          )}
                        </div>
                        <h3 className="mt-1 text-base font-bold text-slate-900">{ev.name}</h3>
                        <p className="text-sm text-slate-600">
                          {ev.venue} • {new Date(ev.starts_at).toLocaleString()}
                        </p>
                        <p className="mt-1 text-sm font-medium text-slate-800">
                          ${ev.ticket_price.toFixed(2)} • {ev.seats_available} seats available
                          {stats ? ` • ${stats.tickets_sold} sold ($${stats.revenue.toFixed(2)})` : ""}
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() =>
                            setAddingSeatsId((cur) => (cur === ev.id ? null : ev.id))
                          }
                          className="inline-flex items-center gap-1 rounded-lg border border-indigo-200 bg-indigo-50 px-3 py-1.5 text-xs font-semibold text-indigo-700 hover:bg-indigo-100"
                        >
                          <Plus className="h-3.5 w-3.5" />+ Add Seats
                        </button>
                        <button
                          type="button"
                          onClick={() => startEdit(ev)}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(ev)}
                          className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-100"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          Delete
                        </button>
                      </div>
                    </div>

                    {addingSeatsId === ev.id && (
                      <form
                        onSubmit={(e) => handleAddSeats(e, ev.id)}
                        className="mt-4 flex flex-wrap items-center gap-3 rounded-xl bg-slate-50 p-3"
                      >
                        <label
                          htmlFor={`add-seats-${ev.id}`}
                          className="text-xs font-semibold text-slate-700"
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
                          className="w-24 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-sm"
                        />
                        <button
                          type="submit"
                          className="rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700"
                        >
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
