"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { Vacancy } from "@/lib/career/types";
import { createApplication } from "@/lib/career/api";
import { getCaptchaToken, clearCaptchaSession } from "@/lib/captcha";
import CaptchaField from "@/components/captcha/CaptchaField";
import { getErrorMessage } from "@/lib/errors";
import {
  X, User, Phone, Mail, Briefcase, FileText, Upload,
  CheckCircle2, Loader2, AlertCircle, Building2, MapPin,
} from "lucide-react";

// ─── File validation constants ───
const ACCEPTED_TYPES = [
  "application/pdf",
  "application/msword",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
];
const MAX_SIZE = 5 * 1024 * 1024; // 5 MB

const input =
  "w-full rounded-xl border border-gray-200 bg-white px-4 py-2.5 text-sm outline-none transition focus:border-[#513012] focus:ring-2 focus:ring-[#513012]/20";

export default function ApplyModal({
  vacancy,
  onClose,
}: {
  vacancy: Vacancy;
  onClose: () => void;
}) {
  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [experience, setExperience] = useState("0");
  const [note, setNote] = useState("");
  const [cv, setCv] = useState<File | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [done, setDone] = useState(false);

  // Esc to close + scroll lock
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [onClose]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");

    if (!/^9[78]\d{8}$/.test(phone)) {
      return setError("Please enter a valid Nepali mobile number (98XXXXXXXX).");
    }
    if (cv && cv.size > MAX_SIZE) {
      return setError("CV must be smaller than 5MB.");
    }
    if (cv && !ACCEPTED_TYPES.includes(cv.type)) {
      return setError("Only PDF, DOC, or DOCX files are allowed.");
    }

    setLoading(true);

    // ─── CAPTCHA flow ───
    const submitApplication = async (captchaToken: string) => {
      // Attach the token as a header (matches the register page pattern).
      // The api layer builds FormData internally; we override headers via a
      // small wrapper: fetch here directly so we can set the captcha header.
      const API_BASE = process.env.NEXT_PUBLIC_API_URL ?? "";

      const form = new FormData();
      form.append("vacancy", String(vacancy.id));
      form.append("full_name", fullName.trim());
      form.append("phone", phone);
      if (email.trim()) form.append("email", email.trim());
      form.append("experience_years", String(Number(experience)));
      if (note.trim()) form.append("cover_note", note.trim());
      if (cv) form.append("cv", cv);

      const res = await fetch(`${API_BASE}/api/v1/careers/applications/`, {
        method: "POST",
        headers: {
          "X-Captcha-Token": captchaToken, // sent via header, same as register
        },
        body: form,
        // Do NOT set Content-Type — the browser adds the multipart boundary
      });

      if (res.status === 403) {
        clearCaptchaSession();
        throw new Error("Captcha expired");
      }

      if (!res.ok) {
        let errBody: any = null;
        try {
          errBody = await res.json();
        } catch {
          throw new Error("Failed to submit application. Please try again.");
        }
        throw new Error(
          getErrorMessage(errBody) ||
            "Failed to submit application. Please try again."
        );
      }
    };

    try {
      const captchaToken = await getCaptchaToken("apply");
      await submitApplication(captchaToken);
      setDone(true);
    } catch (err: unknown) {
      const msg = getErrorMessage(err) ?? "";
      if (msg === "Captcha expired" || msg.includes("expired")) {
        try {
          const freshToken = await getCaptchaToken("apply");
          await submitApplication(freshToken);
          setDone(true);
        } catch (retryErr: unknown) {
          setError(
            getErrorMessage(retryErr) || "Something went wrong. Please try again."
          );
        }
      } else {
        setError(msg || "Something went wrong. Please try again.");
      }
    } finally {
      setLoading(false);
    }
  };

  const removeFile = () => setCv(null);

  return createPortal(
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 backdrop-blur-sm p-0 sm:items-center sm:p-4"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={`Apply for ${vacancy.title}`}
        onClick={(e) => e.stopPropagation()}
        className="max-h-[92vh] w-full overflow-y-auto rounded-t-3xl bg-white shadow-2xl sm:max-w-xl sm:rounded-2xl"
      >
        {done ? (
          /* ─── Success State ─── */
          <div className="relative px-6 py-12 sm:py-16 text-center">
            <button
              onClick={onClose}
              className="absolute top-4 right-4 w-9 h-9 rounded-full flex items-center justify-center hover:bg-gray-100 transition-colors"
              aria-label="Close"
            >
              <X className="w-5 h-5 text-gray-400" />
            </button>

            <div className="w-20 h-20 rounded-full bg-gradient-to-br from-green-400 to-emerald-500 flex items-center justify-center mx-auto mb-6 shadow-lg shadow-green-500/20">
              <CheckCircle2 className="w-10 h-10 text-white" />
            </div>

            <h3 className="text-2xl font-bold text-gray-900 mb-2">
              Application Sent!
            </h3>
            <p className="text-sm text-gray-500 max-w-sm mx-auto leading-relaxed">
              Your application for{" "}
              <span className="font-semibold text-[#513012]">{vacancy.title}</span>{" "}
              has been submitted.{" "}
              <span className="font-medium text-[#513012]">{vacancy.restaurantName}</span>{" "}
              will contact you soon.
            </p>

            <button
              onClick={onClose}
              className="mt-8 inline-flex items-center gap-2 px-6 py-3 bg-[#513012] text-white text-sm font-semibold rounded-xl hover:bg-[#3f250e] transition-colors shadow-sm"
            >
              <CheckCircle2 className="w-4 h-4" />
              Got it
            </button>
          </div>
        ) : (
          /* ─── Form State ─── */
          <>
            {/* Header */}
            <div className="sticky top-0 z-10 bg-white border-b border-gray-100 px-6 py-4">
              <div className="flex items-start justify-between gap-4">
                <div className="flex items-start gap-3 min-w-0">
                  <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-[#513012] to-[#3f250e] flex items-center justify-center shrink-0">
                    <Briefcase className="w-5 h-5 text-white" />
                  </div>
                  <div className="min-w-0">
                    <h3 className="text-lg font-bold text-gray-900 truncate">
                      {vacancy.title}
                    </h3>
                    <p className="text-xs text-gray-500 flex items-center gap-1.5 mt-0.5 truncate">
                      <Building2 className="w-3 h-3 shrink-0" />
                      {vacancy.restaurantName}
                      {vacancy.location && (
                        <>
                          <span className="w-1 h-1 rounded-full bg-gray-300" />
                          <MapPin className="w-3 h-3 shrink-0" />
                          {vacancy.location}
                        </>
                      )}
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Close"
                  className="w-9 h-9 rounded-full flex items-center justify-center hover:bg-gray-100 transition-colors shrink-0"
                >
                  <X className="w-5 h-5 text-gray-400" />
                </button>
              </div>
            </div>

            {/* Form */}
            <form onSubmit={submit} className="px-6 py-5 space-y-4">
              {/* Full Name */}
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-gray-500">
                  Full Name <span className="text-red-500">*</span>
                </label>
                <div className="relative">
                  <User className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                  <input
                    className={`${input} pl-10`}
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="Ram Bahadur"
                  />
                </div>
              </div>

              {/* Phone + Email */}
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-gray-500">
                    Phone <span className="text-red-500">*</span>
                  </label>
                  <div className="relative">
                    <Phone className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                    <input
                      className={`${input} pl-10`}
                      required
                      inputMode="numeric"
                      maxLength={10}
                      value={phone}
                      onChange={(e) => setPhone(e.target.value.replace(/\D/g, ""))}
                      placeholder="98XXXXXXXX"
                    />
                  </div>
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-gray-500">
                    Email
                  </label>
                  <div className="relative">
                    <Mail className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                    <input
                      className={`${input} pl-10`}
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="optional"
                    />
                  </div>
                </div>
              </div>

              {/* Experience */}
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-gray-500">
                  Experience
                </label>
                <select
                  className={input}
                  value={experience}
                  onChange={(e) => setExperience(e.target.value)}
                >
                  <option value="0">Fresher</option>
                  {[1, 2, 3, 4, 5, 7, 10].map((y) => (
                    <option key={y} value={y}>
                      {y}+ years
                    </option>
                  ))}
                </select>
              </div>

              {/* Cover Note */}
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-gray-500">
                  Why should we hire you?
                </label>
                <div className="relative">
                  <FileText className="absolute left-3.5 top-3 w-4 h-4 text-gray-400" />
                  <textarea
                    className={`${input} pl-10 resize-none`}
                    rows={3}
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                    placeholder="Tell us briefly about your experience and skills..."
                  />
                </div>
              </div>

              {/* CV Upload */}
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-gray-500">
                  CV (PDF / DOC, max 5MB)
                </label>
                {cv ? (
                  <div className="flex items-center gap-3 p-3 rounded-xl border border-green-200 bg-green-50">
                    <div className="w-10 h-10 rounded-lg bg-green-100 flex items-center justify-center shrink-0">
                      <FileText className="w-5 h-5 text-green-600" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium text-gray-800 truncate">
                        {cv.name}
                      </p>
                      <p className="text-xs text-gray-500">
                        {(cv.size / 1024 / 1024).toFixed(2)} MB
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={removeFile}
                      className="w-8 h-8 rounded-lg flex items-center justify-center hover:bg-green-100 transition-colors"
                    >
                      <X className="w-4 h-4 text-gray-500" />
                    </button>
                  </div>
                ) : (
                  <label className="flex flex-col items-center justify-center gap-2 w-full px-4 py-6 border-2 border-dashed border-gray-200 rounded-xl cursor-pointer hover:border-[#513012]/40 hover:bg-gray-50 transition-all">
                    <Upload className="w-6 h-6 text-gray-400" />
                    <span className="text-sm font-medium text-gray-600">
                      Click to upload your CV
                    </span>
                    <span className="text-xs text-gray-400">
                      PDF, DOC, DOCX — max 5MB
                    </span>
                    <input
                      type="file"
                      accept=".pdf,.doc,.docx,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
                      onChange={(e) => {
                        const f = e.target.files?.[0] ?? null;
                        if (!f) {
                          setCv(null);
                          return;
                        }
                        if (f.size > MAX_SIZE) {
                          setError("CV must be smaller than 5MB.");
                          setCv(null);
                          return;
                        }
                        if (!ACCEPTED_TYPES.includes(f.type)) {
                          setError("Only PDF, DOC, or DOCX files are allowed.");
                          setCv(null);
                          return;
                        }
                        setError("");
                        setCv(f);
                      }}
                      className="hidden"
                    />
                  </label>
                )}
              </div>

              {/* reCAPTCHA notice — same wording as the register page */}
              <p className="text-[11px] text-gray-500 mt-1 mb-1 text-center leading-relaxed">
                Protected by reCAPTCHA —{" "}
                <a
                  href="https://policies.google.com/privacy"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="underline hover:text-gray-700"
                >
                  Privacy
                </a>{" "}
                &amp;{" "}
                <a
                  href="https://policies.google.com/terms"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="underline hover:text-gray-700"
                >
                  Terms
                </a>{" "}
                apply.
              </p>

              {/* Captcha widget — visible so users can solve it before submit */}
              <CaptchaField action="apply" className="items-center" />

              {/* Error */}
              {error && (
                <div className="animate-in slide-in-from-top-2 duration-300">
                  <div className="relative px-4 py-3 rounded-xl border-2 border-red-500/50 bg-red-50">
                    <div className="flex items-start gap-3">
                      <div className="w-5 h-5 rounded-full bg-red-500 flex items-center justify-center shrink-0 mt-0.5">
                        <AlertCircle className="w-3 h-3 text-white" />
                      </div>
                      <p className="flex-1 text-sm font-medium text-red-800">
                        {error}
                      </p>
                    </div>
                  </div>
                </div>
              )}

              {/* Submit */}
              <button
                type="submit"
                disabled={loading}
                className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#513012] py-3.5 text-sm font-bold text-white transition hover:bg-[#3f250e] disabled:opacity-60 disabled:cursor-not-allowed shadow-sm"
              >
                {loading ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Submitting...
                  </>
                ) : (
                  <>
                    <CheckCircle2 className="w-4 h-4" />
                    Submit Application
                  </>
                )}
              </button>

              <p className="text-[11px] text-center text-gray-400 leading-relaxed">
                By submitting, you agree that your information will be shared with{" "}
                <span className="font-medium text-gray-500">
                  {vacancy.restaurantName}
                </span>{" "}
                for recruitment purposes.
              </p>
            </form>
          </>
        )}
      </div>
    </div>,
    document.body
  );
}