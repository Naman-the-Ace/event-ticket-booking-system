import { CalendarClock, MapPin, QrCode, Ticket } from "lucide-react";
import { useCallback, useEffect, useState } from "react";

import { extractApiError } from "../api/client";
import { bookingsApi } from "../api/endpoints";
import { Navbar } from "../components/Navbar";
import { TicketPassModal } from "../components/TicketPassModal";
import { useAuth } from "../context/AuthContext";
import type { BookingItem } from "../types/api";

export function MyBookingsPage() {
  const { user } = useAuth();
  const [bookings, setBookings] = useState<BookingItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [cancellingId, setCancellingId] = useState<number | null>(null);
  const [selectedBooking, setSelectedBooking] = useState<BookingItem | null>(null);

  const loadBookings = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const items = await bookingsApi.myBookings();
      setBookings(items);
    } catch (err) {
      setError(extractApiError(err, "Unable to load your bookings"));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadBookings();
  }, [loadBookings]);

  const handleCancel = async (bookingId: number) => {
    setError(null);
    setCancellingId(bookingId);
    try {
      const updated = await bookingsApi.cancel(bookingId);
      setBookings((prev) => prev.map((b) => (b.id === bookingId ? updated : b)));
    } catch (err) {
      setError(extractApiError(err, "Unable to cancel booking"));
    } finally {
      setCancellingId(null);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50">
      <Navbar />

      <main className="mx-auto max-w-5xl px-4 py-8 sm:px-6">
        <div className="mb-6">
          <h1 className="text-2xl font-bold text-slate-900">My Bookings</h1>
          <p className="text-sm text-slate-500">
            Review your reservations, open digital passes, or cancel tickets before an event starts.
          </p>
        </div>

        {error && (
          <div
            role="alert"
            className="mb-6 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-700"
          >
            {error}
          </div>
        )}

        {loading ? (
          <div className="space-y-4">
            {[1, 2].map((n) => (
              <div
                key={n}
                className="h-32 animate-pulse rounded-2xl border border-slate-200 bg-white"
              />
            ))}
          </div>
        ) : bookings.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center">
            <Ticket className="mx-auto h-8 w-8 text-slate-400" />
            <p className="mt-3 text-base font-semibold text-slate-700">No bookings yet</p>
            <p className="mt-1 text-sm text-slate-500">
              Head over to Upcoming Events to reserve your first ticket.
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            {bookings.map((booking) => {
              const hasStarted = new Date(booking.event.starts_at).getTime() <= Date.now();
              const canCancel = booking.status === "confirmed" && !hasStarted;

              return (
                <article
                  key={booking.id}
                  className="flex flex-col justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:flex-row sm:items-center"
                >
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs font-semibold text-slate-500">
                        {booking.event.event_code}
                      </span>
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-xs font-semibold capitalize ${
                          booking.status === "confirmed"
                            ? "bg-emerald-100 text-emerald-800"
                            : "bg-slate-200 text-slate-700"
                        }`}
                      >
                        {booking.status}
                      </span>
                    </div>

                    <h2 className="text-lg font-bold text-slate-900">{booking.event.name}</h2>

                    <div className="flex flex-wrap gap-x-5 gap-y-1 text-sm text-slate-600">
                      <span className="flex items-center gap-1.5">
                        <MapPin className="h-4 w-4 text-slate-400" />
                        {booking.event.venue}
                      </span>
                      <span className="flex items-center gap-1.5">
                        <CalendarClock className="h-4 w-4 text-slate-400" />
                        {new Date(booking.event.starts_at).toLocaleString(undefined, {
                          dateStyle: "medium",
                          timeStyle: "short",
                        })}
                      </span>
                    </div>

                    <p className="text-xs text-slate-500">
                      Booked {new Date(booking.booked_at).toLocaleString()} •{" "}
                      <span className="font-semibold text-slate-800">
                        {booking.tickets} ticket(s)
                      </span>{" "}
                      • Total:{" "}
                      <span className="font-semibold text-slate-900">
                        ${booking.total_price.toFixed(2)}
                      </span>
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {booking.status === "confirmed" && (
                      <>
                        <button
                          type="button"
                          onClick={() => setSelectedBooking(booking)}
                          className="inline-flex items-center gap-1.5 rounded-xl border border-indigo-200 bg-indigo-50 px-3.5 py-2 text-sm font-semibold text-indigo-700 transition hover:bg-indigo-100"
                        >
                          <QrCode className="h-4 w-4" />
                          View Ticket
                        </button>
                        <button
                          type="button"
                          disabled={!canCancel || cancellingId === booking.id}
                          onClick={() => handleCancel(booking.id)}
                          className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-2 text-sm font-semibold text-rose-700 transition hover:bg-rose-100 disabled:cursor-not-allowed disabled:border-slate-200 disabled:bg-slate-100 disabled:text-slate-400"
                        >
                          {cancellingId === booking.id ? "Cancelling..." : "Cancel"}
                        </button>
                      </>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </main>

      {selectedBooking && (
        <TicketPassModal
          booking={selectedBooking}
          holderName={user?.name ?? "Attendee"}
          onClose={() => setSelectedBooking(null)}
        />
      )}
    </div>
  );
}
