import { motion } from "framer-motion";
import { CalendarClock, MapPin, QrCode, Ticket } from "lucide-react";
import { useCallback, useEffect, useState } from "react";

import { extractApiError } from "../api/client";
import { bookingsApi } from "../api/endpoints";
import { Navbar } from "../components/Navbar";
import { TicketPassModal } from "../components/TicketPassModal";
import { useAuth } from "../context/AuthContext";
import { useDelayedFlag } from "../hooks/useDelayedFlag";
import type { BookingItem } from "../types/api";
import { formatMoney } from "../utils/money";

export function MyBookingsPage() {
  const { user } = useAuth();
  const [bookings, setBookings] = useState<BookingItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [cancellingId, setCancellingId] = useState<number | null>(null);
  const [selectedBooking, setSelectedBooking] = useState<BookingItem | null>(null);
  const slowLoad = useDelayedFlag(loading);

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

  const handleCancel = async (booking: BookingItem) => {
    if (
      !window.confirm(
        `Cancel ${booking.tickets} ticket(s) for "${booking.event.name}"? This cannot be undone.`
      )
    ) {
      return;
    }
    setError(null);
    setCancellingId(booking.id);
    try {
      const updated = await bookingsApi.cancel(booking.id);
      setBookings((prev) => prev.map((b) => (b.id === booking.id ? updated : b)));
    } catch (err) {
      setError(extractApiError(err, "Unable to cancel booking"));
    } finally {
      setCancellingId(null);
    }
  };

  return (
    <div className="min-h-screen">
      <Navbar />

      <main className="mx-auto max-w-5xl px-4 py-8 sm:px-6">
        <div className="mb-6">
          <h1 className="font-display text-3xl font-bold text-white">My Bookings</h1>
          <p className="mt-1 text-sm text-[#A1A1AA]">
            Collectible passes for your reservations. Open QR passes or cancel before showtime.
          </p>
        </div>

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
            <div className="space-y-4">
              {[1, 2].map((n) => (
                <div
                  key={n}
                  className="h-32 animate-pulse rounded-2xl border-2 border-[#2A2A3C] bg-[#15151F]"
                />
              ))}
            </div>
          </div>
        ) : bookings.length === 0 ? (
          <div className="rounded-2xl border-2 border-dashed border-[#2A2A3C] bg-[#15151F] p-12 text-center">
            <Ticket className="mx-auto h-9 w-9 text-[#A3E635]" />
            <p className="mt-3 font-display text-lg font-bold text-white">No bookings yet</p>
            <p className="mt-1 text-sm text-[#A1A1AA]">
              Head over to Upcoming Events to reserve your first pass.
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            {bookings.map((booking, index) => {
              const hasStarted = new Date(booking.event.starts_at).getTime() <= Date.now();
              const canCancel = booking.status === "confirmed" && !hasStarted;

              return (
                <motion.article
                  key={booking.id}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.2, delay: Math.min(index * 0.04, 0.2) }}
                  className="neo-card flex flex-col justify-between gap-4 p-5 sm:flex-row sm:items-center"
                >
                  <div className="space-y-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded-md border border-[#2A2A3C] bg-[#0B0B10] px-2 py-0.5 font-mono text-xs font-bold text-[#A1A1AA]">
                        {booking.event.event_code}
                      </span>
                      <span
                        className={`rounded-md border border-black px-2.5 py-0.5 font-mono text-[11px] font-bold uppercase ${
                          booking.status === "confirmed"
                            ? "bg-[#A3E635] text-[#09090B]"
                            : "bg-[#FB7185] text-[#09090B]"
                        }`}
                      >
                        {booking.status}
                      </span>
                    </div>

                    <h2 className="font-display text-xl font-bold text-white">
                      {booking.event.name}
                    </h2>

                    <div className="flex flex-wrap gap-x-5 gap-y-1 text-sm text-[#A1A1AA]">
                      <span className="flex items-center gap-1.5">
                        <MapPin className="h-4 w-4 text-[#C084FC]" />
                        {booking.event.venue}
                      </span>
                      <span className="flex items-center gap-1.5">
                        <CalendarClock className="h-4 w-4 text-[#A3E635]" />
                        {new Date(booking.event.starts_at).toLocaleString(undefined, {
                          dateStyle: "medium",
                          timeStyle: "short",
                        })}
                      </span>
                    </div>

                    <p className="font-mono text-xs text-[#71717A]">
                      Booked {new Date(booking.booked_at).toLocaleString()} •{" "}
                      <span className="font-bold text-white">{booking.tickets} ticket(s)</span> •
                      Total:{" "}
                      <span className="font-bold text-[#A3E635]">
                        {formatMoney(booking.total_price)}
                      </span>{" "}
                      ({booking.tickets} × {formatMoney(booking.unit_price)})
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2.5">
                    {booking.status === "confirmed" && (
                      <>
                        <button
                          type="button"
                          onClick={() => setSelectedBooking(booking)}
                          className="neo-btn-primary px-4 py-2 text-sm"
                        >
                          <QrCode className="h-4 w-4" />
                          View Ticket
                        </button>
                        <button
                          type="button"
                          disabled={!canCancel || cancellingId === booking.id}
                          onClick={() => void handleCancel(booking)}
                          className="neo-btn-danger px-4 py-2 text-sm disabled:border-[#2A2A3C] disabled:bg-[#1C1C29] disabled:text-[#71717A] disabled:shadow-none"
                        >
                          {cancellingId === booking.id ? "Cancelling..." : "Cancel"}
                        </button>
                      </>
                    )}
                  </div>
                </motion.article>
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
