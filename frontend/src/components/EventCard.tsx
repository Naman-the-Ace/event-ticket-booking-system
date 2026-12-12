import { CalendarClock, MapPin, Tag, Users } from "lucide-react";
import { useState } from "react";

import type { EventItem } from "../types/api";

interface EventCardProps {
  event: EventItem;
  onBook: (eventId: number, tickets: number) => Promise<void>;
}

const CATEGORY_STYLES: Record<string, string> = {
  concert: "bg-fuchsia-100 text-fuchsia-800 border-fuchsia-200",
  conference: "bg-sky-100 text-sky-800 border-sky-200",
  sports: "bg-emerald-100 text-emerald-800 border-emerald-200",
  theatre: "bg-amber-100 text-amber-800 border-amber-200",
};

export function EventCard({ event, onBook }: EventCardProps) {
  const [isBookingOpen, setIsBookingOpen] = useState(false);
  const [tickets, setTickets] = useState("1");
  const [submitting, setSubmitting] = useState(false);

  const isStarted = new Date(event.starts_at).getTime() <= Date.now();
  const isSoldOut = event.seats_available <= 0;
  const isLowStock = !isStarted && event.seats_available > 0 && event.seats_available <= 10;
  const isDisabled = isStarted || isSoldOut;

  const badgeStyle =
    CATEGORY_STYLES[event.category.toLowerCase()] ?? "bg-slate-100 text-slate-700 border-slate-200";

  const formattedDate = new Date(event.starts_at).toLocaleString(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  });

  const parsedTickets = Math.max(1, Number.parseInt(tickets || "1", 10) || 1);

  const handleConfirm = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await onBook(event.id, parsedTickets);
      setIsBookingOpen(false);
      setTickets("1");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <article className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:shadow-md">
      <div>
        <div className="mb-3 flex items-center justify-between gap-2">
          <span
            className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-semibold capitalize ${badgeStyle}`}
          >
            <Tag className="h-3 w-3" />
            {event.category}
          </span>
          <span className="font-mono text-xs font-medium text-slate-500">{event.event_code}</span>
        </div>

        <h3 className="text-lg font-bold text-slate-900">{event.name}</h3>

        <div className="mt-3 space-y-1.5 text-sm text-slate-600">
          <p className="flex items-center gap-2">
            <MapPin className="h-4 w-4 shrink-0 text-slate-400" />
            <span>{event.venue}</span>
          </p>
          <p className="flex items-center gap-2">
            <CalendarClock className="h-4 w-4 shrink-0 text-slate-400" />
            <span>{formattedDate}</span>
          </p>
          <p className="flex items-center gap-2">
            <Users className="h-4 w-4 shrink-0 text-slate-400" />
            <span className={isSoldOut ? "font-semibold text-rose-600" : ""}>
              {isSoldOut ? "Sold out" : `${event.seats_available} seats available`}
            </span>
            {isLowStock && (
              <span className="rounded-full bg-amber-100 px-2 py-0.5 text-xs font-semibold text-amber-800">
                Only {event.seats_available} left!
              </span>
            )}
          </p>
        </div>
      </div>

      <div className="mt-5 border-t border-slate-100 pt-4">
        <div className="flex items-center justify-between gap-3">
          <div>
            <p className="text-xs uppercase tracking-wide text-slate-400">Ticket Price</p>
            <p className="text-xl font-bold text-slate-900">${event.ticket_price.toFixed(2)}</p>
          </div>

          {!isBookingOpen && (
            <button
              type="button"
              disabled={isDisabled}
              onClick={() => setIsBookingOpen(true)}
              className="rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-500"
            >
              Book
            </button>
          )}
        </div>

        {isStarted && (
          <p className="mt-2 text-xs font-medium text-amber-700">
            This event has already started.
          </p>
        )}

        {isBookingOpen && !isDisabled && (
          <form onSubmit={handleConfirm} className="mt-4 space-y-3 rounded-xl bg-slate-50 p-3">
            <div className="flex items-center justify-between gap-3">
              <label htmlFor={`tickets-${event.id}`} className="text-xs font-semibold text-slate-700">
                Tickets
              </label>
              <input
                id={`tickets-${event.id}`}
                type="number"
                min={1}
                max={event.seats_available}
                value={tickets}
                onChange={(e) => setTickets(e.target.value)}
                required
                className="w-24 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-sm font-medium text-slate-900 focus:border-indigo-500 focus:outline-none"
              />
            </div>

            <div className="flex items-center justify-between text-xs text-slate-600">
              <span>Total</span>
              <span className="font-bold text-slate-900">
                ${(event.ticket_price * parsedTickets).toFixed(2)}
              </span>
            </div>

            <div className="flex gap-2">
              <button
                type="submit"
                disabled={submitting}
                className="flex-1 rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-indigo-700 disabled:opacity-60"
              >
                {submitting ? "Booking..." : "Confirm Booking"}
              </button>
              <button
                type="button"
                onClick={() => setIsBookingOpen(false)}
                className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100"
              >
                Close
              </button>
            </div>
          </form>
        )}
      </div>
    </article>
  );
}

