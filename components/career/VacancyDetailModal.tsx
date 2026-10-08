"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { Vacancy } from "@/lib/career/types";
import ApplyModal from "./ApplyModal";
import {
  X, Briefcase, MapPin, Clock, Users, Calendar, Wallet,
  Building2, CheckCircle2, FileText, ArrowRight,
} from "lucide-react";

const deptColor: Record<string, string> = {
  Kitchen: "bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-300",
  Service: "bg-sky-100 text-sky-700 dark:bg-sky-950 dark:text-sky-300",
  Delivery: "bg-violet-100 text-violet-700 dark:bg-violet-950 dark:text-violet-300",
};

const jobTypeLabel: Record<Vacancy["jobType"], string> = {
  "full-time": "Full-time",
  "part-time": "Part-time",
  contract: "Contract",
  internship: "Internship",
};

const formatDate = (iso?: string | null) => {
  if (!iso) return "—";
  return new Date(iso).toLocaleDateString("en-US", {
    month: "long",
    day: "numeric",
    year: "numeric",
  });
};

export default function VacancyDetailModal({
  vacancy,
  showRestaurant = false,
  onClose,
}: {
  vacancy: Vacancy;
  showRestaurant?: boolean;
  onClose: () => void;
}) {
  const [applyOpen, setApplyOpen] = useState(false);

  const expired =
    typeof vacancy.isExpired === "boolean"
      ? vacancy.isExpired
      : vacancy.deadline
      ? new Date(`${vacancy.deadline}T23:59:59`) < new Date()
      : false;

  const pay =
    vacancy.salaryRange && vacancy.salaryRange.length > 0
      ? vacancy.salaryRange
      : vacancy.salaryMin || vacancy.salaryMax
      ? `Rs. ${(vacancy.salaryMin ?? 0).toLocaleString()}${
          vacancy.salaryMax ? ` – ${vacancy.salaryMax.toLocaleString()}` : ""
        }`
      : "Negotiable";

  const requirements = vacancy.requirements ?? [];

  // Esc to close + scroll lock (only when ApplyModal is not open)
  useEffect(() => {
    if (applyOpen) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", onKey);
    const old = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = old;
    };
  }, [onClose, applyOpen]);

  return createPortal(
    <>
      <div
        className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 backdrop-blur-sm p-0 sm:items-center sm:p-4"
        onClick={onClose}
      >
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`${vacancy.title} details`}
          onClick={(e) => e.stopPropagation()}
          className="max-h-[92vh] w-full overflow-y-auto rounded-t-3xl bg-white shadow-2xl sm:max-w-2xl sm:rounded-2xl"
        >
          {/* Header */}
          <div className="sticky top-0 z-10 bg-white border-b border-gray-100 px-6 py-5">
            <div className="flex items-start justify-between gap-4">
              <div className="flex items-start gap-3 min-w-0 flex-1">
                <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-[#513012] to-[#3f250e] flex items-center justify-center shrink-0">
                  <Briefcase className="w-6 h-6 text-white" />
                </div>
                <div className="min-w-0 flex-1">
                  {showRestaurant && (
                    <Link
                      href={`/r/${vacancy.restaurantSlug}`}
                      className="text-xs font-medium text-[#513012] hover:underline flex items-center gap-1 mb-0.5"
                    >
                      <Building2 className="w-3 h-3" />
                      {vacancy.restaurantName}
                    </Link>
                  )}
                  <h2 className="text-xl sm:text-2xl font-bold text-gray-900 leading-tight">
                    {vacancy.title}
                  </h2>
                  <p className="text-xs text-gray-500 mt-1 flex items-center flex-wrap gap-x-2 gap-y-1">
                    <span className="flex items-center gap-1">
                      <MapPin className="w-3 h-3" />
                      {vacancy.location}
                    </span>
                    <span className="flex items-center gap-1">
                      <Clock className="w-3 h-3" />
                      {jobTypeLabel[vacancy.jobType]}
                    </span>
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

          {/* Body */}
          <div className="px-6 py-6 space-y-6">
            {/* Quick chips */}
            <div className="flex flex-wrap gap-2 text-xs font-medium">
              <span
                className={`rounded-full px-2.5 py-1 ${
                  deptColor[vacancy.department] ??
                  "bg-stone-100 text-stone-600"
                }`}
              >
                {vacancy.department}
              </span>
              <span className="rounded-full bg-stone-100 px-2.5 py-1 text-stone-600 flex items-center gap-1">
                <Users className="w-3 h-3" />
                {vacancy.openings} opening{vacancy.openings > 1 ? "s" : ""}
              </span>
              <span className="rounded-full bg-stone-100 px-2.5 py-1 text-stone-600 flex items-center gap-1">
                <Calendar className="w-3 h-3" />
                Apply by {formatDate(vacancy.deadline)}
              </span>
              <span className="rounded-full bg-emerald-50 text-emerald-700 px-2.5 py-1 flex items-center gap-1 font-semibold">
                <Wallet className="w-3 h-3" />
                {pay}
              </span>
            </div>

            {/* Description */}
            <section>
              <h3 className="text-sm font-bold uppercase tracking-wider text-gray-500 mb-3 flex items-center gap-2">
                <FileText className="w-4 h-4" />
                About the role
              </h3>
              <div className="text-sm text-gray-700 leading-relaxed whitespace-pre-line">
                {vacancy.description}
              </div>
            </section>

            {/* Requirements */}
            {requirements.length > 0 && (
              <section>
                <h3 className="text-sm font-bold uppercase tracking-wider text-gray-500 mb-3 flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4" />
                  What we&apos;re looking for
                </h3>
                <ul className="space-y-2">
                  {requirements.map((r) => (
                    <li
                      key={r}
                      className="flex items-start gap-2.5 text-sm text-gray-700"
                    >
                      <span className="w-1.5 h-1.5 rounded-full bg-[#513012] mt-2 shrink-0" />
                      <span>{r}</span>
                    </li>
                  ))}
                </ul>
              </section>
            )}

            {/* Restaurant info (optional) */}
            {showRestaurant && (
              <section className="pt-2 border-t border-gray-100">
                <Link
                  href={`/restaurants/${vacancy.restaurantSlug}`}
                  className="inline-flex items-center gap-2 text-sm font-medium text-[#513012] hover:underline"
                >
                  <Building2 className="w-4 h-4" />
                  View {vacancy.restaurantName}&apos;s full profile
                  <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </section>
            )}

            {/* CTA row */}
            <div className="pt-2">
              {expired ? (
                <div className="text-center py-3 px-4 rounded-xl bg-stone-100 text-stone-500 text-sm font-medium">
                  This position is closed. Applications are no longer accepted.
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setApplyOpen(true)}
                  className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#513012] py-3.5 text-sm font-bold text-white transition hover:bg-[#3f250e] shadow-sm"
                >
                  Apply for this position
                  <ArrowRight className="w-4 h-4" />
                </button>
              )}
            </div>
          </div>
        </div>
      </div>

      {applyOpen && (
        <ApplyModal vacancy={vacancy} onClose={() => setApplyOpen(false)} />
      )}
    </>,
    document.body
  );
}