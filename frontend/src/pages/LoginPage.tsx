import { motion } from "framer-motion";
import { Sparkles, Ticket } from "lucide-react";
import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";

import { extractApiError } from "../api/client";
import { useAuth } from "../context/AuthContext";

export function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      await login(email, password);
      navigate("/");
    } catch (err) {
      setError(extractApiError(err, "Failed to sign in"));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center px-4 py-12">
      <motion.div
        initial={{ opacity: 0, y: 14 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.2 }}
        className="w-full max-w-md rounded-2xl border-2 border-[#2A2A3C] bg-[#15151F] p-8 shadow-neo-lg"
      >
        <div className="mb-6 flex items-center gap-3">
          <span className="flex h-12 w-12 items-center justify-center rounded-xl border-2 border-black bg-[#A3E635] text-[#09090B] shadow-neo">
            <Ticket className="h-6 w-6" />
          </span>
          <div>
            <span className="inline-flex items-center gap-1 font-mono text-[11px] font-bold uppercase tracking-widest text-[#C084FC]">
              <Sparkles className="h-3 w-3" /> Box Office Access
            </span>
            <h1 className="font-display text-2xl font-bold text-white">Sign in to EventHub</h1>
          </div>
        </div>

        {error && (
          <div
            role="alert"
            className="mb-4 rounded-xl border-2 border-[#FB7185] bg-[#FB7185]/15 px-4 py-3 text-sm font-semibold text-[#FDA4AF]"
          >
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label
              htmlFor="login-email"
              className="mb-1.5 block font-mono text-xs font-bold uppercase tracking-wider text-[#A1A1AA]"
            >
              Email
            </label>
            <input
              id="login-email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              className="neo-input"
            />
          </div>

          <div>
            <label
              htmlFor="login-password"
              className="mb-1.5 block font-mono text-xs font-bold uppercase tracking-wider text-[#A1A1AA]"
            >
              Password
            </label>
            <input
              id="login-password"
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              className="neo-input"
            />
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="neo-btn-primary w-full py-2.5 text-sm font-bold"
          >
            {submitting ? "Signing in..." : "Sign in"}
          </button>
        </form>

        <div className="my-5 border-t-2 border-dashed border-[#2A2A3C]" />

        <div className="space-y-2.5 rounded-xl border-2 border-[#2A2A3C] bg-[#0B0B10] p-3.5 text-xs text-[#A1A1AA]">
          <div className="flex items-center justify-between gap-2">
            <span>
              Demo User:{" "}
              <code className="font-mono font-bold text-[#A3E635]">user@eventhub.demo</code> /{" "}
              <code className="font-mono font-bold text-white">User@123</code>
            </span>
            <button
              type="button"
              onClick={() => {
                setEmail("user@eventhub.demo");
                setPassword("User@123");
              }}
              className="rounded-lg border border-[#A3E635]/50 bg-[#A3E635]/15 px-2.5 py-1 font-mono text-[11px] font-bold text-[#A3E635] transition hover:bg-[#A3E635] hover:text-[#09090B]"
            >
              Use Demo User
            </button>
          </div>
          <div className="flex items-center justify-between gap-2 border-t border-[#2A2A3C] pt-2.5">
            <span>
              Demo Admin:{" "}
              <code className="font-mono font-bold text-[#C084FC]">admin@eventhub.demo</code> /{" "}
              <code className="font-mono font-bold text-white">Admin@123</code>
            </span>
            <button
              type="button"
              onClick={() => {
                setEmail("admin@eventhub.demo");
                setPassword("Admin@123");
              }}
              className="rounded-lg border border-[#C084FC]/50 bg-[#A855F7]/15 px-2.5 py-1 font-mono text-[11px] font-bold text-[#C084FC] transition hover:bg-[#A855F7] hover:text-white"
            >
              Use Admin
            </button>
          </div>
        </div>

        <p className="mt-6 text-center text-sm text-[#A1A1AA]">
          New to EventHub?{" "}
          <Link to="/register" className="font-bold text-[#A3E635] hover:underline">
            Create an account
          </Link>
        </p>
      </motion.div>
    </div>
  );
}
