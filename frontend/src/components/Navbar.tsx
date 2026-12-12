import { Calendar, LogOut, ShieldCheck, Ticket } from "lucide-react";
import { NavLink, useNavigate } from "react-router-dom";

import { useAuth } from "../context/AuthContext";

export function Navbar() {
  const { user, isAdmin, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate("/login");
  };

  const linkClass = ({ isActive }: { isActive: boolean }) =>
    `inline-flex items-center gap-1.5 rounded-xl border-2 px-3.5 py-2 text-sm font-semibold transition-all duration-150 ${
      isActive
        ? "border-black bg-[#A3E635] text-[#09090B] shadow-neo"
        : "border-transparent text-[#A1A1AA] hover:border-[#2A2A3C] hover:bg-[#1C1C29] hover:text-white"
    }`;

  return (
    <header className="sticky top-0 z-30 px-4 pt-3 sm:px-6 print:hidden">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 rounded-2xl border-2 border-[#2A2A3C] bg-[#15151F]/95 px-4 py-3 shadow-neo backdrop-blur">
        <div className="flex flex-wrap items-center gap-5">
          <NavLink
            to="/"
            className="flex items-center gap-2.5 font-display text-lg font-bold tracking-tight text-white"
          >
            <span className="flex h-9 w-9 items-center justify-center rounded-xl border-2 border-black bg-[#A3E635] text-[#09090B] shadow-neo">
              <Ticket className="h-5 w-5" />
            </span>
            <span>EventHub</span>
          </NavLink>

          <nav className="flex flex-wrap items-center gap-1.5">
            <NavLink to="/" end className={linkClass}>
              <Calendar className="h-4 w-4" />
              <span>Upcoming Events</span>
            </NavLink>
            <NavLink to="/bookings" className={linkClass}>
              <Ticket className="h-4 w-4" />
              <span>My Bookings</span>
            </NavLink>
            {isAdmin && (
              <NavLink to="/admin" className={linkClass}>
                <ShieldCheck className="h-4 w-4" />
                <span>Admin Studio</span>
              </NavLink>
            )}
          </nav>
        </div>

        <div className="flex items-center gap-3">
          {user && (
            <div className="hidden items-center gap-2 rounded-xl border-2 border-[#2A2A3C] bg-[#0B0B10] px-3 py-1.5 text-xs sm:flex">
              <span className="font-semibold text-[#F4F4F5]">{user.name}</span>
              <span
                className={`rounded-md border border-black px-2 py-0.5 font-mono text-[11px] font-bold uppercase ${
                  user.role === "admin"
                    ? "bg-[#A855F7] text-white"
                    : "bg-[#A3E635] text-[#09090B]"
                }`}
              >
                {user.role}
              </span>
            </div>
          )}
          <button
            type="button"
            onClick={handleLogout}
            className="neo-btn-secondary px-3.5 py-2 text-sm"
          >
            <LogOut className="h-4 w-4" />
            <span>Sign out</span>
          </button>
        </div>
      </div>
    </header>
  );
}
