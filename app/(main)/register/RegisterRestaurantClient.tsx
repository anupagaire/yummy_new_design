"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { getCaptchaToken } from "@/lib/captcha";
import CaptchaField from "@/components/captcha/CaptchaField";
import { getErrorMessage } from '@/lib/errors';
const BASE_URL = process.env.NEXT_PUBLIC_API_URL;
import HelpCard from '@/components/HelpCard'

interface FormData {
  restaurant_name: string;
  cuisine_type: string;
  city: string;
  area: string;
  full_address: string;
  description: string;
  owner_name: string;
  phone: string;
  email: string;
  whatsapp: string;
}

const CUISINE_OPTIONS = ["Nepali", "Chinese", "Continental", "Indian", "Fusion", "Other"];

const INITIAL_FORM: FormData = {
  restaurant_name: "",
  cuisine_type: "Nepali",
  city: "",
  area: "",
  full_address: "",
  description: "",
  owner_name: "",
  phone: "+977 ",
  email: "",
  whatsapp: "",
};

const RegisterRestaurant = () => {
  const router = useRouter();
  const [form, setForm] = useState<FormData>(INITIAL_FORM);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  const handleChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>
  ) => {
    setForm((prev) => ({ ...prev, [e.target.name]: e.target.value }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);

    try {
      const captchaToken = await getCaptchaToken("register_restaurant");

      const res = await fetch(`${BASE_URL}/api/v1/register-restaurant/`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...form,
          captcha_token: captchaToken,
        }),
      });

    if (!res.ok) {
  const data = await res.json().catch(() => ({}));
  throw new Error(getErrorMessage(data) || "Something went wrong. Please try again.");
}
      setSuccess(true);
      setForm(INITIAL_FORM);
    } 
   catch (err: unknown) {
  setError(getErrorMessage(err) || "An unexpected error occurred.");
}finally {
      setLoading(false);
    }
  };

  if (success) {
    return (
      <div className="min-h-screen w-full bg-gradient-to-b from-[#faf8f5] to-white">
        <div className="min-h-[70vh] flex flex-col items-center justify-center text-center px-4">
          <div className="bg-white border border-[#e8e2da] rounded-3xl p-8 sm:p-10 max-w-md w-full shadow-lg shadow-[#2c2b28]/5">
            <div className="text-5xl mb-4">🎉</div>
            <h2 className="text-2xl sm:text-3xl font-bold text-[#2c2b28] mb-3">Application Submitted!</h2>
            <p className="text-[#4b4a47] mb-8 leading-relaxed">
              We&apos;ve received your venue details. Our team will review your application and get
              back to you within 2–3 business days.
            </p>
            <button
              onClick={() => router.push("/")}
              className="px-8 py-3 bg-[#b35f3a] text-white rounded-full text-sm font-semibold hover:bg-[#9b4f2e] transition-all duration-200 shadow-sm hover:shadow-md active:scale-95"
            >
              Back to Home
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen w-full bg-[#faf8f5] flex items-center justify-center p-7 py-20">
      <div className="w-full max-w-7xl mx-auto">
        <div className="mb-6 text-center">
          <h1 className="text-2xl sm:text-3xl md:text-4xl font-bold text-[#2c2b28] mb-2 py-3 tracking-tight">
            Register Your Venue
          </h1>
          <p className="text-sm sm:text-base text-[#4b4a47] leading-relaxed max-w-2xl mx-auto">
            Fill in the details below and our team will set up your digital menu and QR ordering system.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Left Column - Venue Details */}
          <div className="space-y-6">
            <Section title="Venue details">
              <div className="space-y-4">
                <Field label="Venue name" required>
                  <input
                    name="restaurant_name"
                    value={form.restaurant_name}
                    onChange={handleChange}
                    placeholder="e.g. Restaurant Name"
                    required
                    className={inputClass}
                  />
                </Field>

                <Field label="Cuisine type" required>
                  <select
                    name="cuisine_type"
                    value={form.cuisine_type}
                    onChange={handleChange}
                    className={inputClass}
                  >
                    {CUISINE_OPTIONS.map((c) => (
                      <option key={c} value={c}>{c}</option>
                    ))}
                  </select>
                </Field>

                <Field label="City" required>
                  <input
                    name="city"
                    value={form.city}
                    onChange={handleChange}
                    placeholder="e.g. Kathmandu"
                    required
                    className={inputClass}
                  />
                </Field>

                <Field label="Area / Locality" required>
                  <input
                    name="area"
                    value={form.area}
                    onChange={handleChange}
                    placeholder="e.g. Your Locality"
                    required
                    className={inputClass}
                  />
                </Field>

                <Field label="Full address">
                  <input
                    name="full_address"
                    value={form.full_address}
                    onChange={handleChange}
                    placeholder="Street address, landmark"
                    className={inputClass}
                  />
                </Field>

                <Field label="Short description">
                  <textarea
                    name="description"
                    value={form.description}
                    onChange={handleChange}
                    placeholder="Tell us a bit about your venue…"
                    rows={3}
                    className={inputClass}
                  />
                </Field>
              </div>
            </Section>
          </div>

          {/* Right Column - Owner Details & Actions */}
          <div className="space-y-6">
            <Section title="Owner / contact person">
              <div className="space-y-4">
                <Field label="Full name" required>
                  <input
                    name="owner_name"
                    value={form.owner_name}
                    onChange={handleChange}
                    placeholder="Owner name"
                    required
                    className={inputClass}
                  />
                </Field>

               <Field label="Phone number" required>
  <input
    name="phone"
    value={form.phone}
    onChange={(e) => {
      const val = e.target.value;
      if (!val.startsWith('+977 ')) {
        setForm((prev) => ({ ...prev, phone: '+977 ' }));
      } else {
        setForm((prev) => ({ ...prev, phone: val }));
      }
    }}
    onFocus={() => {
      if (!form.phone) setForm((prev) => ({ ...prev, phone: '+977 ' }));
    }}
    placeholder="+977 98XXXXXXXX"
    required
    className={inputClass}
  />
</Field>

                <Field label="Email address" required>
                  <input
                    name="email"
                    type="email"
                    value={form.email}
                    onChange={handleChange}
                    placeholder="owner@restaurant.com"
                    required
                    className={inputClass}
                  />
                </Field>

                <Field label="WhatsApp number">
                  <input
                    name="whatsapp"
                    value={form.whatsapp}
                    onChange={handleChange}
                    placeholder="Same or different from phone"
                    className={inputClass}
                  />
                </Field>
              </div>
            </Section>

            {/* Actions & Legal - Sticky on desktop */}
            <div className="space-y-4 lg:sticky lg:top-4">
              <p className="text-xs text-[#6f6b67] leading-relaxed">
                Protected by reCAPTCHA —{" "}
                <a 
                  href="https://policies.google.com/privacy" 
                  target="_blank" 
                  rel="noopener noreferrer" 
                  className="underline hover:text-[#b35f3a] transition-colors"
                >
                  Privacy Policy
                </a>{" "}
                &amp;{" "}
                <a 
                  href="https://policies.google.com/terms" 
                  target="_blank" 
                  rel="noopener noreferrer" 
                  className="underline hover:text-[#b35f3a] transition-colors"
                >
                  Terms
                </a>{" "}
                apply.
              </p>

           {error && (
  <div className="animate-in slide-in-from-top-2 duration-300">
    <div className="relative px-4 py-3 rounded-xl border-2 border-red-500/50 bg-red-50 shadow-lg shadow-red-500/10">
      <div className="flex items-center gap-3">
        <div className="flex-shrink-0">
          <div className="w-6 h-6 rounded-full bg-red-500 flex items-center justify-center">
            <svg className="w-4 h-4 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
          </div>
        </div>
        <p className="flex-1 text-sm font-medium text-red-800">{error}</p>
        <button 
          onClick={() => setError(null)}
          className="flex-shrink-0 p-1 rounded-lg hover:bg-red-100 transition-colors"
        >
          <svg className="w-4 h-4 text-red-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
          </svg>
        </button>
      </div>
    </div>
  </div>
)}

              {/* Visible widget beside the actions, so the applicant can solve
                  it before submitting instead of racing a hidden one. */}
              <CaptchaField action="register_restaurant" />

              <div className="flex flex-col-reverse sm:flex-row justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => router.back()}
                  className="px-6 py-3 text-sm font-medium text-[#2c2b28] border border-[#dcd6ce] rounded-full hover:bg-[#f5f0eb] transition-all duration-200 active:scale-95"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={loading}
                  className="px-8 py-3 text-sm font-semibold bg-[#b35f3a] text-white rounded-full hover:bg-[#9b4f2e] disabled:opacity-60 disabled:cursor-not-allowed transition-all duration-200 shadow-sm hover:shadow-md active:scale-95"
                >
                  {loading ? "Submitting…" : "Submit application"}
                </button>
              </div>
            </div>
          </div>
        </form>
     <HelpCard
  variant="compact"
  videoId="x9RMbKLDQfM"
  title="Not sure yet?"
  subtitle="Watch the tour, or read the guide"
/>
      </div>
    </div>
  );
};

const inputClass =
  "w-full px-4 py-3 text-sm border border-[#dcd6ce] rounded-2xl bg-white text-[#2c2b28] placeholder:text-[#9a9490] focus:outline-none focus:border-[#b35f3a] focus:ring-2 focus:ring-[#b35f3a]/10 transition-all duration-200";

const Section = ({ title, children }: { title: string; children: React.ReactNode }) => (
  <div className="bg-white border border-[#e8e2da] rounded-2xl sm:rounded-3xl p-5 sm:p-7 shadow-sm shadow-[#2c2b28]/5 h-fit">
    <h3 className="text-xs font-bold uppercase tracking-wider text-[#4b4a47] mb-5 pb-4 border-b border-[#e8e2da]">
      {title}
    </h3>
    <div className="space-y-5">{children}</div>
  </div>
);

const Field = ({
  label,
  required,
  children,
}: {
  label: string;
  required?: boolean;
  children: React.ReactNode;
}) => (
  <div className="flex flex-col gap-2">
    <label className="text-xs font-semibold text-[#2c2b28] tracking-wide">
      {label} {required && <span className="text-[#b35f3a] ml-0.5">*</span>}
    </label>
    {children}
  </div>
);

export default RegisterRestaurant;