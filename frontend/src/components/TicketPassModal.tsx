import { CalendarClock, MapPin, Printer, Ticket, X } from "lucide-react";

import type { BookingItem } from "../types/api";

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
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="ticket-pass-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-sm"
    >
      <div className="w-full max-w-md overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-2xl">
        <div className="flex items-center justify-between bg-gradient-to-r from-indigo-600 to-violet-600 px-6 py-4 text-white">
          <div className="flex items-center gap-2">
            <Ticket className="h-5 w-5" />
            <h2 id="ticket-pass-title" className="text-base font-bold">
              Digital Event Pass
            </h2>
          </div>
          <button
            type="button"
            aria-label="Close pass"
            onClick={onClose}
            className="rounded-lg p-1 text-indigo-100 hover:bg-white/15 hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="space-y-5 p-6">
          <div className="flex items-start justify-between gap-4">
            <div>
              <span className="font-mono text-xs font-semibold text-indigo-600">
                {booking.event.event_code}
              </span>
              <h3 className="mt-0.5 text-xl font-extrabold text-slate-900">{booking.event.name}</h3>
              <p className="mt-1 flex items-center gap-1.5 text-sm text-slate-600">
                <MapPin className="h-4 w-4 text-slate-400" />
                {booking.event.venue}
              </p>
              <p className="mt-1 flex items-center gap-1.5 text-sm text-slate-600">
                <CalendarClock className="h-4 w-4 text-slate-400" />
                {new Date(booking.event.starts_at).toLocaleString(undefined, {
                  dateStyle: "medium",
                  timeStyle: "short",
                })}
              </p>
            </div>

            <svg
              aria-label={`QR code for ${passRef}`}
              viewBox="0 0 70 70"
              className="h-20 w-20 shrink-0 rounded-xl border border-slate-200 bg-white p-1.5"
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
                    fill="#1e1b4b"
                  />
                ) : null
              )}
            </svg>
          </div>

          <div className="grid grid-cols-3 gap-3 rounded-2xl border border-dashed border-slate-300 bg-slate-50 p-4 text-center">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">
                Pass ID
              </p>
              <p className="mt-0.5 font-mono text-sm font-bold text-slate-900">{passRef}</p>
            </div>
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">
                Tickets
              </p>
              <p className="mt-0.5 text-sm font-bold text-slate-900">{booking.tickets}</p>
            </div>
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">
                Total Paid
              </p>
              <p className="mt-0.5 text-sm font-bold text-emerald-700">
                ${booking.total_price.toFixed(2)}
              </p>
            </div>
          </div>

          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>
              Attendee: <strong className="text-slate-700">{holderName}</strong>
            </span>
            <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 font-semibold capitalize text-emerald-800">
              {booking.status}
            </span>
          </div>

          <div className="flex gap-2 print:hidden">
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white shadow-sm hover:bg-indigo-700"
            >
              <Printer className="h-4 w-4" />
              Print / Save PDF
            </button>
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
            >
              Close
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
