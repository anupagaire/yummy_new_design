"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Eye, EyeOff } from "lucide-react";
import { getCaptchaToken, clearCaptchaSession } from "@/lib/captcha";
import CaptchaField from "@/components/captcha/CaptchaField";
import { getErrorMessage } from '@/lib/errors';

const Base_URL = process.env.NEXT_PUBLIC_API_URL;

export default function RegisterPage() {
  const router = useRouter();
  const [form, setForm] = useState({
    first_name: "",
    email: "",
    contact_no: "",
    password: "",
    confirm_password: "",
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [showPw, setShowPw] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setForm((prev) => ({ ...prev, [e.target.name]: e.target.value }));
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");

    if (form.password !== form.confirm_password) {
      setError("Passwords do not match");
      return;
    }
    if (form.password.length < 8) {
      setError("Password must be at least 8 characters");
      return;
    }

    setLoading(true);

    const submitRegistration = async (captchaToken: string) => {
      const res = await fetch(`${Base_URL}/api/v1/user/register/`, {
        method: "POST",
        headers: { 
          "Content-Type": "application/json",
          "X-Captcha-Token": captchaToken // Sent via Header
        },
        body: JSON.stringify({
          first_name: form.first_name.trim() || "Guest",
          email: form.email.trim(),
          password1: form.password,
          password2: form.confirm_password,
          contact_no: form.contact_no.trim() || null,
          role: "customer",
        }),
      });

      if (res.status === 403) {
        clearCaptchaSession();
        throw new Error("Captcha expired");
      }

    if (!res.ok) {
  let err;
  try {
    err = await res.json();
  } catch {
    throw new Error("Registration failed. Please try again.");
  }
  throw new Error(getErrorMessage(err) || "Registration failed. Please try again.");
}
    };

    try {
      const captchaToken = await getCaptchaToken("register");
      await submitRegistration(captchaToken);
      router.push("/login?registered=1");
    } 
   catch (err: unknown) {
  const errorMessage = getErrorMessage(err);
  if (errorMessage === "Captcha expired" || errorMessage.includes("expired")) {
    try {
      const freshToken = await getCaptchaToken("register");
      await submitRegistration(freshToken);
      router.push("/login?registered=1");
    } catch (retryErr: unknown) {
      setError(getErrorMessage(retryErr) || "Network error. Please try again.");
    }
  } else {
    setError(getErrorMessage(err) || "Network error. Please try again.");
  }
} finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-50 px-4">
      <form
        onSubmit={handleRegister}
        className="bg-white p-8 rounded-2xl shadow-md w-full max-w-md space-y-4"
      >
        <div className="text-center mb-2">
          <h2 className="text-2xl font-bold text-secondary">Create Account</h2>
          <p className="text-secondary text-sm mt-1">Register as a customer</p>
        </div>

        <div className="space-y-1">
          <label className="text-sm font-medium text-gray-700">Full Name</label>
          <input
            name="first_name"
            className="w-full border border-gray-200 p-3 rounded-xl focus:outline-none focus:ring-2 focus:ring-secondary/30 focus:border-secondary transition-all"
            placeholder="John Doe"
            value={form.first_name}
            onChange={handleChange}
          />
        </div>

        <div className="space-y-1">
          <label className="text-sm font-medium text-gray-700">Email *</label>
          <input
            name="email"
            type="email"
            className="w-full border border-gray-200 p-3 rounded-xl focus:outline-none focus:ring-2 focus:ring-secondary/30 focus:border-secondary transition-all"
            placeholder="you@example.com"
            value={form.email}
            onChange={handleChange}
            required
          />
        </div>

        <div className="space-y-1">
          <label className="text-sm font-medium text-gray-700">Phone Number</label>
          <input
            name="contact_no"
            type="tel"
            className="w-full border border-gray-200 p-3 rounded-xl focus:outline-none focus:ring-2 focus:ring-secondary/30 focus:border-secondary transition-all"
            placeholder="+977XXXXXXXXXX"
            value={form.contact_no}
            onChange={handleChange}
          />
        </div>

        <div className="space-y-1">
          <label className="text-sm font-medium text-gray-700">Password *</label>
          <div className="relative">
            <input
              name="password"
              type={showPw ? "text" : "password"}
              className="w-full border border-gray-200 p-3 pr-11 rounded-xl focus:outline-none focus:ring-2 focus:ring-secondary/30 focus:border-secondary transition-all"
              placeholder="Min. 8 characters"
              value={form.password}
              onChange={handleChange}
              required
            />
            <button
              type="button"
              onClick={() => setShowPw((p) => !p)}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-secondary hover:text-gray-600 transition-colors"
            >
              {showPw ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
            </button>
          </div>
        </div>

        <div className="space-y-1">
          <label className="text-sm font-medium text-gray-700">Confirm Password *</label>
          <div className="relative">
            <input
              name="confirm_password"
              type={showConfirm ? "text" : "password"}
              className={`w-full border p-3 pr-11 rounded-xl focus:outline-none focus:ring-2 focus:ring-secondary/30 transition-all ${
                form.confirm_password && form.password !== form.confirm_password
                  ? "border-red-400 focus:border-red-400"
                  : "border-gray-200 focus:border-secondary"
              }`}
              placeholder="••••••••"
              value={form.confirm_password}
              onChange={handleChange}
              required
            />
            <button
              type="button"
              onClick={() => setShowConfirm((p) => !p)}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-secondary hover:text-gray-600 transition-colors"
            >
              {showConfirm ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
            </button>
          </div>
          {form.confirm_password && form.password !== form.confirm_password && (
            <p className="text-xs text-red-500 mt-1">Passwords don&apos;t match</p>
          )}
        </div>

        {error && (
          <div className="bg-red-50 border border-red-200 text-red-600 text-sm px-4 py-3 rounded-xl text-center">
            {error}
          </div>
        )}


<p className="text-[11px] text-gray-500 mt-3 mb-2 text-center leading-relaxed">
  Protected by reCAPTCHA —{" "}
  <a href="https://policies.google.com/privacy" target="_blank" rel="noopener noreferrer" className="underline hover:text-gray-700">Privacy</a>{" "}
  &amp;{" "}
  <a href="https://policies.google.com/terms" target="_blank" rel="noopener noreferrer" className="underline hover:text-gray-700">Terms</a> apply.
</p>
        {/* Visible on purpose: the visitor can see what is being asked and
            solve it before submitting (no invisible 15-second race). */}
        <CaptchaField action="register" className="items-center mt-2" />
        <button
          type="submit"
          disabled={loading}
          className="w-full bg-secondary text-white py-3 rounded-xl font-semibold transition-colors disabled:opacity-60 mt-2"
        >
          {loading ? "Registering..." : "Register"}
        </button>

        <p className="text-center text-sm text-gray-500">
          Already have an account?{" "}
          <a href="/login" className="text-secondary font-semibold hover:underline">
            Login
          </a>
        </p>
      </form>
    </div>
  );
}