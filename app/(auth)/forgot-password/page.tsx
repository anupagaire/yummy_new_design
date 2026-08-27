"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

const Base_URL = process.env.NEXT_PUBLIC_API_URL;

export default function ForgotPasswordPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [sent, setSent] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);

    try {
      const res = await fetch(`${Base_URL}/api/v1/password-reset/`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.trim() }),
      });

      const data = await res.json();
      if (!res.ok) {
        setError(data?.detail || "Something went wrong. Please try again.");
        return;
      }

      setSent(true);
      // Redirect to verify page after a brief moment
      setTimeout(() => {
        router.push(`/forgot-password/verify?email=${encodeURIComponent(email.trim())}`);
      }, 1500);
    } catch {
      setError("Network error. Please check your connection and try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-[#FAF9F6] px-4 sm:px-6">
      <div className="bg-white p-6 sm:p-8 rounded-2xl shadow-md w-full max-w-md space-y-5 sm:space-y-6">
        <div className="text-center space-y-2">
          <h1 className="text-2xl sm:text-3xl font-bold text-primary">Forgot Password</h1>
          <p className="text-primary/60 text-sm">
            Enter your email address and we&apos;ll send you a code to reset your password.
          </p>
        </div>

        {sent ? (
          <div className="bg-green-50 border border-green-200 text-green-700 text-sm px-4 py-3 rounded-xl text-center font-medium">
            ✓ Code sent! Redirecting...
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-1.5">
              <label htmlFor="reset-email" className="text-xs sm:text-sm font-semibold text-primary/80">
                Email Address
              </label>
              <input
                id="reset-email"
                name="email"
                type="email"
                className="w-full border border-primary/10 p-2.5 sm:p-3 rounded-xl focus:outline-none focus:ring-2 focus:ring-accent/30 focus:border-accent transition-all text-primary text-sm sm:text-base placeholder:text-primary/30"
                placeholder="you@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                autoFocus
              />
            </div>

            {error && (
              <div className="bg-secondary/10 border border-secondary/30 text-secondary text-xs sm:text-sm px-3 sm:px-4 py-2.5 rounded-xl text-center font-medium">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={loading || !email.trim()}
              className="w-full bg-secondary text-white py-2.5 sm:py-3 rounded-xl font-semibold hover:bg-[#c9303c] transition-all disabled:opacity-60 disabled:cursor-not-allowed shadow-lg shadow-secondary/20 hover:shadow-secondary/40 text-sm sm:text-base"
            >
              {loading ? (
                <span className="flex items-center justify-center gap-2">
                  <span className="w-3.5 h-3.5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                  Sending...
                </span>
              ) : (
                "Send Reset Code"
              )}
            </button>
          </form>
        )}

        <p className="text-center text-xs sm:text-sm text-primary/60">
          Remember your password?{" "}
          <a
            href="/login"
            className="text-secondary font-semibold hover:text-[#c9303c] hover:underline transition-colors"
          >
            Log in
          </a>
        </p>
      </div>
    </div>
  );
}
