import { motion } from "framer-motion";
import { CalendarClock, MapPin, Printer, Ticket, X } from "lucide-react";

import type { BookingItem } from "../types/api";
import { formatMoney } from "../utils/money";

interface TicketPassModalProps {
  booking: BookingItem;
  holderName: string;
  onClose: () => void;
}

function buildQrCells(seedText: string): boolean[] {
  let hash = 2166136261;
  for (let i = 0; i < seedText.length; i += 1) {
    hash ^= seedText.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  const cells: boolean[] = [];
  for (let r = 0; r < 7; r += 1) {
    for (let c = 0; c < 7; c += 1) {
      const inCorner = (r < 2 && c < 2) || (r < 2 && c > 4) || (r > 4 && c < 2);
      if (inCorner) {
        cells.push(true);
      } else {
        hash = Math.imul(hash ^ (r * 7 + c + 1), 16777619);
        cells.push((hash & 1) === 1);
      }
    }
  }
  return cells;
}

export function TicketPassModal({ booking, holderName, onClose }: TicketPassModalProps) {
  const passRef = `EH-${String(booking.id).padStart(5, "0")}`;
  const cells = buildQrCells(`${passRef}:${booking.event.event_code}:${booking.tickets}`);

  return (
    <motion.div
      role="dialog"
      aria-modal="true"
      aria-labelledby="ticket-pass-title"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.18 }}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.95, y: 10 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={{ duration: 0.2 }}
        className="w-full max-w-md overflow-hidden rounded-2xl border-2 border-[#A3E635] bg-[#15151F] shadow-neo-lime"
      >
        <div className="flex items-center justify-between border-b-2 border-black bg-[#A3E635] px-6 py-4 text-[#09090B]">
          <div className="flex items-center gap-2">
            <Ticket className="h-5 w-5" />
            <h2 id="ticket-pass-title" className="font-display text-base font-bold uppercase">
              Digital Event Pass
            </h2>
          </div>
          <button
            type="button"
            aria-label="Close pass"
            onClick={onClose}
            className="rounded-lg border-2 border-black bg-white p-1 text-[#09090B] transition hover:bg-[#09090B] hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-5 p-6">
          <div className="flex items-start justify-between gap-4">
            <div>
              <span className="inline-block rounded-md border border-[#C084FC]/50 bg-[#A855F7]/20 px-2 py-0.5 font-mono text-xs font-bold text-[#C084FC]">
                {booking.event.event_code}
              </span>
              <h3 className="mt-1.5 font-display text-xl font-bold text-white">
                {booking.event.name}
              </h3>
              <p className="mt-1.5 flex items-center gap-1.5 text-sm text-[#A1A1AA]">
                <MapPin className="h-4 w-4 text-[#A3E635]" />
                {booking.event.venue}
              </p>
              <p className="mt-1 flex items-center gap-1.5 text-sm text-[#A1A1AA]">
                <CalendarClock className="h-4 w-4 text-[#C084FC]" />
                {new Date(booking.event.starts_at).toLocaleString(undefined, {
                  dateStyle: "medium",
                  timeStyle: "short",
                })}
              </p>
            </div>

            <svg
              aria-label={`QR code for ${passRef}`}
              viewBox="0 0 70 70"
              className="h-20 w-20 shrink-0 rounded-xl border-2 border-black bg-[#A3E635] p-1.5 shadow-neo"
            >
              {cells.map((filled, idx) =>
                filled ? (
                  <rect
                    key={idx}
                    x={(idx % 7) * 10}
                    y={Math.floor(idx / 7) * 10}
                    width="9"
                    height="9"
                    rx="1.5"
                    fill="#09090B"
                  />
                ) : null
              )}
            </svg>
          </div>

          <div className="relative -mx-6 border-t-2 border-dashed border-[#2A2A3C]">
            <span className="absolute -left-3 -top-3 h-6 w-6 rounded-full border-2 border-[#2A2A3C] bg-[#0B0B10]" />
            <span className="absolute -right-3 -top-3 h-6 w-6 rounded-full border-2 border-[#2A2A3C] bg-[#0B0B10]" />
          </div>

          <div className="grid grid-cols-3 gap-3 rounded-xl border-2 border-[#2A2A3C] bg-[#0B0B10] p-4 text-center">
            <div>
              <p className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#71717A]">
                Pass ID
              </p>
              <p className="mt-0.5 font-mono text-sm font-bold text-white">{passRef}</p>
            </div>
            <div>
              <p className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#71717A]">
                Tickets
              </p>
              <p className="mt-0.5 font-mono text-sm font-bold text-[#C084FC]">{booking.tickets}</p>
            </div>
            <div>
              <p className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#71717A]">
                Total Paid
              </p>
              <p className="mt-0.5 font-mono text-sm font-bold text-[#A3E635]">
                {formatMoney(booking.total_price)}
              </p>
            </div>
          </div>

          <div className="flex items-center justify-between text-xs text-[#A1A1AA]">
            <span>
              Attendee: <strong className="text-white">{holderName}</strong>
            </span>
            <span className="rounded-md border border-black bg-[#A3E635] px-2.5 py-0.5 font-mono text-[11px] font-bold uppercase text-[#09090B]">
              {booking.status}
            </span>
          </div>

          <div className="flex gap-2.5 print:hidden">
            <button
              type="button"
              onClick={() => window.print()}
              className="neo-btn-primary flex-1 px-4 py-2 text-sm"
            >
              <Printer className="h-4 w-4" />
              Print / Save PDF
            </button>
            <button
              type="button"
              onClick={onClose}
              className="neo-btn-secondary px-4 py-2 text-sm"
            >
              Close
            </button>
          </div>
        </div>
      </motion.div>
    </motion.div>
  );
}
