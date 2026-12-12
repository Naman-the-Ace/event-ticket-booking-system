import { motion } from "framer-motion";
import { Sparkles, Ticket } from "lucide-react";
import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";

import { extractApiError } from "../api/client";
import { useAuth } from "../context/AuthContext";

export function RegisterPage() {
  const { register } = useAuth();
  const navigate = useNavigate();

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      await register(name, email, password);
      navigate("/");
    } catch (err) {
      setError(extractApiError(err, "Registration failed"));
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
          <span className="flex h-12 w-12 items-center justify-center rounded-xl border-2 border-black bg-[#A855F7] text-white shadow-neo">
            <Ticket className="h-6 w-6" />
          </span>
          <div>
            <span className="inline-flex items-center gap-1 font-mono text-[11px] font-bold uppercase tracking-widest text-[#A3E635]">
              <Sparkles className="h-3 w-3" /> All-Access Pass
            </span>
            <h1 className="font-display text-2xl font-bold text-white">Create your account</h1>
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
              htmlFor="reg-name"
              className="mb-1.5 block font-mono text-xs font-bold uppercase tracking-wider text-[#A1A1AA]"
            >
              Full Name
            </label>
            <input
              id="reg-name"
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Alice Johnson"
              className="neo-input"
            />
          </div>

          <div>
            <label
              htmlFor="reg-email"
              className="mb-1.5 block font-mono text-xs font-bold uppercase tracking-wider text-[#A1A1AA]"
            >
              Email
            </label>
            <input
              id="reg-email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="alice@example.com"
              className="neo-input"
            />
          </div>

          <div>
            <label
              htmlFor="reg-password"
              className="mb-1.5 block font-mono text-xs font-bold uppercase tracking-wider text-[#A1A1AA]"
            >
              Password
            </label>
            <input
              id="reg-password"
              type="password"
              required
              minLength={6}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="At least 6 characters"
              className="neo-input"
            />
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="neo-btn-primary w-full py-2.5 text-sm font-bold"
          >
            {submitting ? "Creating account..." : "Create Account"}
          </button>
        </form>

        <p className="mt-6 text-center text-sm text-[#A1A1AA]">
          Already have an account?{" "}
          <Link to="/login" className="font-bold text-[#A3E635] hover:underline">
            Sign in
          </Link>
        </p>
      </motion.div>
    </div>
  );
}
