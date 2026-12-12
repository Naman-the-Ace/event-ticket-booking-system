import { motion } from "framer-motion";
import { CalendarClock, MapPin, Minus, Plus, Tag, Users } from "lucide-react";
import { useState } from "react";

import type { EventItem } from "../types/api";
import { formatCents, formatMoney, multiplyPriceToCents } from "../utils/money";

interface EventCardProps {
  event: EventItem;
  index?: number;
  onBook: (eventId: number, tickets: number) => Promise<void>;
}

const CATEGORY_STYLES: Record<string, string> = {
  concert: "border-[#C084FC] bg-[#A855F7]/20 text-[#E9D5FF]",
  conference: "border-[#38BDF8] bg-[#0284C7]/20 text-[#BAE6FD]",
  sports: "border-[#A3E635] bg-[#A3E635]/20 text-[#D9F99D]",
  theatre: "border-[#FBBF24] bg-[#F59E0B]/20 text-[#FDE68A]",
};

export function EventCard({ event, index = 0, onBook }: EventCardProps) {
  const [isBookingOpen, setIsBookingOpen] = useState(false);
  const [tickets, setTickets] = useState("1");
  const [submitting, setSubmitting] = useState(false);

  const isStarted = new Date(event.starts_at).getTime() <= Date.now();
  const isSoldOut = event.seats_available <= 0;
  const isLowStock = !isStarted && event.seats_available > 0 && event.seats_available <= 5;
  const isDisabled = isStarted || isSoldOut;

  const badgeStyle =
    CATEGORY_STYLES[event.category.toLowerCase()] ??
    "border-[#2A2A3C] bg-[#1C1C29] text-[#A1A1AA]";

  const formattedDate = new Date(event.starts_at).toLocaleString(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  });

  const requestedTickets = Number.parseInt(tickets, 10);
  const ticketsError =
    tickets.trim() === "" || Number.isNaN(requestedTickets) || requestedTickets < 1
      ? "Enter at least 1 ticket"
      : requestedTickets > event.seats_available
        ? `Only ${event.seats_available} seat(s) available for this event`
        : null;
  const clampedTickets = Math.max(
    1,
    Math.min(event.seats_available || 1, Number.isNaN(requestedTickets) ? 1 : requestedTickets)
  );
  const totalCents = ticketsError
    ? null
    : multiplyPriceToCents(event.ticket_price, requestedTickets);

  const handleConfirm = async (e: React.FormEvent) => {
    e.preventDefault();
    if (ticketsError) return;
    setSubmitting(true);
    try {
      await onBook(event.id, requestedTickets);
      setIsBookingOpen(false);
      setTickets("1");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <motion.article
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.2, delay: Math.min(index * 0.04, 0.24) }}
      className="neo-card-interactive flex flex-col justify-between overflow-hidden p-5"
    >
      <div>
        <div className="mb-3 flex items-center justify-between gap-2">
          <span
            className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-0.5 font-mono text-[11px] font-bold uppercase tracking-wide ${badgeStyle}`}
          >
            <Tag className="h-3 w-3" />
            {event.category}
          </span>
          <span className="rounded-md border border-[#2A2A3C] bg-[#0B0B10] px-2 py-0.5 font-mono text-[11px] font-bold text-[#A1A1AA]">
            {event.event_code}
          </span>
        </div>

        <h3 className="font-display text-xl font-bold leading-snug text-white">{event.name}</h3>

        <div className="mt-3.5 space-y-2 text-sm text-[#A1A1AA]">
          <p className="flex items-center gap-2">
            <MapPin className="h-4 w-4 shrink-0 text-[#C084FC]" />
            <span>{event.venue}</span>
          </p>
          <p className="flex items-center gap-2">
            <CalendarClock className="h-4 w-4 shrink-0 text-[#A3E635]" />
            <span>{formattedDate}</span>
          </p>
          <p className="flex flex-wrap items-center gap-2">
            <Users className="h-4 w-4 shrink-0 text-[#71717A]" />
            <span
              className={`font-mono text-xs font-bold ${
                isSoldOut ? "text-[#FB7185]" : "text-[#E4E4E7]"
              }`}
            >
              {isSoldOut ? "Sold out" : `${event.seats_available} seats available`}
            </span>
            {isLowStock && (
              <span className="animate-pulse rounded-md border border-black bg-[#FBBF24] px-2 py-0.5 font-mono text-[11px] font-bold text-[#09090B]">
                Only {event.seats_available} left!
              </span>
            )}
          </p>
        </div>
      </div>

      <div>
        <div className="relative -mx-5 my-4 border-t-2 border-dashed border-[#2A2A3C]">
          <span className="absolute -left-3 -top-3 h-6 w-6 rounded-full border-2 border-[#2A2A3C] bg-[#0B0B10]" />
          <span className="absolute -right-3 -top-3 h-6 w-6 rounded-full border-2 border-[#2A2A3C] bg-[#0B0B10]" />
        </div>

        <div className="flex items-center justify-between gap-3">
          <div>
            <p className="font-mono text-[10px] font-bold uppercase tracking-widest text-[#71717A]">
              Ticket Price
            </p>
            <p className="font-mono text-2xl font-bold text-[#A3E635]">
              {formatMoney(event.ticket_price)}
            </p>
          </div>

          {!isBookingOpen && (
            <button
              type="button"
              disabled={isDisabled}
              onClick={() => setIsBookingOpen(true)}
              className="neo-btn-primary px-5 py-2 text-sm disabled:border-[#2A2A3C] disabled:bg-[#1C1C29] disabled:text-[#71717A] disabled:shadow-none"
            >
              Book
            </button>
          )}
        </div>

        {isStarted && (
          <p className="mt-2.5 font-mono text-xs font-bold text-[#FBBF24]">
            Event Started — Booking Closed
          </p>
        )}

        {isBookingOpen && !isDisabled && (
          <form
            onSubmit={handleConfirm}
            className="mt-4 space-y-3 rounded-xl border-2 border-[#2A2A3C] bg-[#0B0B10] p-3.5"
          >
            <div className="flex items-center justify-between gap-2">
              <label
                htmlFor={`tickets-${event.id}`}
                className="font-mono text-xs font-bold uppercase text-[#A1A1AA]"
              >
                Tickets
              </label>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  aria-label="Decrease quantity"
                  onClick={() => setTickets(String(Math.max(1, clampedTickets - 1)))}
                  className="flex h-8 w-8 items-center justify-center rounded-lg border-2 border-[#2A2A3C] bg-[#15151F] text-white hover:border-[#A3E635]"
                >
                  <Minus className="h-3.5 w-3.5" />
                </button>
                <input
                  id={`tickets-${event.id}`}
                  type="number"
                  min={1}
                  max={event.seats_available}
                  value={tickets}
                  onChange={(e) => setTickets(e.target.value)}
                  required
                  className="w-16 rounded-lg border-2 border-[#2A2A3C] bg-[#15151F] px-2 py-1 text-center font-mono text-sm font-bold text-white focus:border-[#A3E635] focus:outline-none"
                />
                <button
                  type="button"
                  aria-label="Increase quantity"
                  onClick={() =>
                    setTickets(String(Math.min(event.seats_available, clampedTickets + 1)))
                  }
                  className="flex h-8 w-8 items-center justify-center rounded-lg border-2 border-[#2A2A3C] bg-[#15151F] text-white hover:border-[#A3E635]"
                >
                  <Plus className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>

            <div className="flex items-center justify-between border-t border-dashed border-[#2A2A3C] pt-2 text-xs">
              <span className="font-mono uppercase text-[#A1A1AA]">Total</span>
              <span className="font-mono text-base font-bold text-[#A3E635]">
                {totalCents === null ? "—" : formatCents(totalCents)}
              </span>
            </div>

            {ticketsError && (
              <p role="alert" className="font-mono text-xs font-bold text-[#FB7185]">
                {ticketsError}
              </p>
            )}

            <div className="flex gap-2">
              <button
                type="submit"
                disabled={submitting || ticketsError !== null}
                className="neo-btn-primary flex-1 px-3 py-2 text-xs disabled:border-[#2A2A3C] disabled:bg-[#1C1C29] disabled:text-[#71717A] disabled:shadow-none"
              >
                {submitting ? "Booking..." : "Confirm Booking"}
              </button>
              <button
                type="button"
                onClick={() => setIsBookingOpen(false)}
                className="neo-btn-secondary px-3 py-2 text-xs"
              >
                Close
              </button>
            </div>
          </form>
        )}
      </div>
    </motion.article>
  );
}
