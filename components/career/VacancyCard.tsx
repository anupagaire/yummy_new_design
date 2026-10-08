"use client";

import { useState } from "react";
import Link from "next/link";
import { Vacancy } from "@/lib/career/types";
import ApplyModal from "./ApplyModal";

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

const isNew = (createdAt?: string | null) => {
  if (!createdAt) return false;
  return Date.now() - new Date(createdAt).getTime() < 7 * 24 * 60 * 60 * 1000;
};

const formatDate = (iso?: string | null) => {
  if (!iso) return "—";
  return new Date(iso).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
};

export default function VacancyCard({
  vacancy,
  showRestaurant = false,
}: {
  vacancy: Vacancy;
  showRestaurant?: boolean;
}) {
  const [open, setOpen] = useState(false);

  // Prefer the backend's isExpired (timezone-correct); fall back to computing it.
  const expired =
    typeof vacancy.isExpired === "boolean"
      ? vacancy.isExpired
      : vacancy.deadline
      ? new Date(`${vacancy.deadline}T23:59:59`) < new Date()
      : false;

  // Prefer the backend's preformatted salary range.
  const pay =
    vacancy.salaryRange && vacancy.salaryRange.length > 0
      ? vacancy.salaryRange
      : vacancy.salaryMin || vacancy.salaryMax
      ? `Rs. ${(vacancy.salaryMin ?? 0).toLocaleString()}${
          vacancy.salaryMax ? ` – ${vacancy.salaryMax.toLocaleString()}` : ""
        }`
      : "Stipend provided";

  const requirements = vacancy.requirements ?? [];

  return (
    <article className="flex flex-col rounded-2xl border border-stone-200 bg-white p-5 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md dark:border-stone-800 dark:bg-stone-900">
      {showRestaurant && (
        <Link
          href={`/r/${vacancy.restaurantSlug}`}
          className="mb-1 text-sm font-medium text-primary hover:underline"
        >
          {vacancy.restaurantName}
        </Link>
      )}

      <div className="flex items-start justify-between gap-3">
        <h3 className="text-lg font-semibold leading-tight">{vacancy.title}</h3>
        {isNew(vacancy.createdAt) && (
          <span className="shrink-0 rounded-full bg-emerald-100 px-2 py-0.5 text-xs font-semibold text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300">
            New
          </span>
        )}
      </div>

      <div className="mt-3 flex flex-wrap gap-2 text-xs font-medium">
        <span
          className={`rounded-full px-2.5 py-1 ${
            deptColor[vacancy.department] ??
            "bg-stone-100 text-stone-600 dark:bg-stone-800 dark:text-stone-300"
          }`}
        >
          {vacancy.department}
        </span>
        <span className="rounded-full bg-stone-100 px-2.5 py-1 text-stone-600 dark:bg-stone-800 dark:text-stone-300">
          {jobTypeLabel[vacancy.jobType]}
        </span>
        <span className="rounded-full bg-stone-100 px-2.5 py-1 text-stone-600 dark:bg-stone-800 dark:text-stone-300">
          📍 {vacancy.location}
        </span>
      </div>

      <p className="mt-3 text-base font-bold text-primary">
        {pay}
        {!vacancy.salaryRange &&
          (vacancy.salaryMin || vacancy.salaryMax) && (
            <span className="text-xs font-normal text-stone-400"> /month</span>
          )}
      </p>

      <p className="mt-2 text-sm text-stone-600 dark:text-stone-300">
        {vacancy.description}
      </p>

      {requirements.length > 0 && (
        <ul className="mt-3 space-y-1 text-sm text-stone-600 dark:text-stone-300">
          {requirements.map((r) => (
            <li key={r} className="flex gap-2">
              <span className="text-secondary">✓</span>
              {r}
            </li>
          ))}
        </ul>
      )}

      <div className="mt-auto flex items-center justify-between gap-3 pt-5">
        <p className="text-xs text-stone-400">
          {vacancy.openings} opening{vacancy.openings > 1 ? "s" : ""} · Apply by{" "}
          {formatDate(vacancy.deadline)}
        </p>
        <button
          type="button"
          disabled={expired}
          onClick={() => setOpen(true)}
          className="rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-white transition hover:bg-primary-dark disabled:cursor-not-allowed disabled:bg-stone-300 dark:disabled:bg-stone-700"
        >
          {expired ? "Closed" : "Apply now"}
        </button>
      </div>

      {open && <ApplyModal vacancy={vacancy} onClose={() => setOpen(false)} />}
    </article>
  );
}