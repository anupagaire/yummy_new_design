"use client";

import { useEffect, useMemo, useState } from "react";
import {
  getApplicationsByRestaurant,
  updateApplicationStatus,
} from "@/lib/career/api";
import { Application, ApplicationStatus } from "@/lib/career/types";
import {
  Search, X, Users, Briefcase, Phone, Mail, FileText,
  Calendar, ChevronDown,  Sparkles, CheckCircle2, UserCheck, UserX, Loader2, 
  MessageSquare, TrendingUp,
} from "lucide-react";
import Swal from "sweetalert2";

// Demo: login bhayeko restaurant. Pachhi auth/session bata aaunchha.
const CURRENT = { slug: "himalayan-kitchen" };

// ─── Status Config ───
const STATUS_CONFIG: Record<
  ApplicationStatus,
  { label: string; color: string; bg: string; border: string; icon: any }
> = {
  new: {
    label: "New",
    color: "#0369a1",
    bg: "#f0f9ff",
    border: "#bae6fd",
    icon: Sparkles,
  },
  shortlisted: {
    label: "Shortlisted",
    color: "#b45309",
    bg: "#fef9ec",
    border: "#fde68a",
    icon: UserCheck,
  },
  hired: {
    label: "Hired",
    color: "#15803d",
    bg: "#f0faf4",
    border: "#bbf7d0",
    icon: CheckCircle2,
  },
  rejected: {
    label: "Rejected",
    color: "#b91c1c",
    bg: "#fef2f2",
    border: "#fecaca",
    icon: UserX,
  },
};

const ALL_STATUSES: ApplicationStatus[] = [
  "new",
  "shortlisted",
  "hired",
  "rejected",
];

export default function Applications() {
  const [apps, setApps] = useState<Application[]>([]);
  const [loading, setLoading] = useState(true);
  const [vacancy, setVacancy] = useState("all");
  const [status, setStatus] = useState<"all" | ApplicationStatus>("all");
  const [search, setSearch] = useState("");
  const [showFilters, setShowFilters] = useState(false);
//   const [updatingId, setUpdatingId] = useState<number | null>(null);
  const [updatingId, setUpdatingId] = useState<string | null>(null);

  const load = async () => {
    try {
      const data = await getApplicationsByRestaurant(CURRENT.slug);
      setApps(data);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  // ─── Derived Data ───
  const titles = useMemo(
    () => Array.from(new Set(apps.map((a) => a.vacancyTitle))).sort(),
    [apps]
  );

  const stats = useMemo(
    () => ({
      total: apps.length,
      new: apps.filter((a) => a.status === "new").length,
      shortlisted: apps.filter((a) => a.status === "shortlisted").length,
      hired: apps.filter((a) => a.status === "hired").length,
      rejected: apps.filter((a) => a.status === "rejected").length,
    }),
    [apps]
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return apps.filter((a) => {
      if (vacancy !== "all" && a.vacancyTitle !== vacancy) return false;
      if (status !== "all" && a.status !== status) return false;
      if (!q) return true;
      return [
        a.fullName,
        a.vacancyTitle,
        a.email,
        a.phone,
        a.coverNote,
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase()
        .includes(q);
    });
  }, [apps, vacancy, status, search]);

  const hasFilters = search !== "" || vacancy !== "all" || status !== "all";

  const resetFilters = () => {
    setSearch("");
    setVacancy("all");
    setStatus("all");
  };

  // ─── Status Update ───
  const handleStatusChange = async (
    app: Application,
    newStatus: ApplicationStatus
  ) => {
    if (app.status === newStatus) return;

    // Confirmation for destructive actions
    if (newStatus === "rejected" || newStatus === "hired") {
      const result = await Swal.fire({
        title:
          newStatus === "rejected"
            ? "Reject this application?"
            : "Mark as Hired?",
        html: `
          <p style="color:#6b7280;font-size:14px;">
            <strong>${app.fullName}</strong> applied for
            <strong>${app.vacancyTitle}</strong>.
          </p>
        `,
        icon: newStatus === "rejected" ? "warning" : "success",
        showCancelButton: true,
        confirmButtonColor: newStatus === "rejected" ? "#dc2626" : "#16a34a",
        cancelButtonColor: "#6b7280",
        confirmButtonText:
          newStatus === "rejected" ? "Yes, Reject" : "Yes, Hire",
        cancelButtonText: "Cancel",
        reverseButtons: true,
        customClass: { popup: "rounded-2xl" },
      });
      if (!result.isConfirmed) return;
    }

    setUpdatingId(app.id);
    try {
      await updateApplicationStatus(app.id, newStatus);
      await load();

      Swal.fire({
        icon: "success",
        title: "Status Updated",
        text: `Application marked as ${STATUS_CONFIG[newStatus].label}.`,
        timer: 1800,
        showConfirmButton: false,
        customClass: { popup: "rounded-2xl" },
      });
    } catch {
      Swal.fire({
        icon: "error",
        title: "Oops...",
        text: "Failed to update status. Please try again.",
        confirmButtonColor: "#513012",
        customClass: { popup: "rounded-2xl" },
      });
    } finally {
      setUpdatingId(null);
    }
  };

  const formatDate = (date: string) =>
    new Date(date).toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
    });

  return (
    <div className="min-h-screen bg-[#FAF9F6] px-4 sm:px-6 py-6 sm:py-8">
      <div className="mx-auto max-w-7xl space-y-6">
        {/* ─── Header ─── */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h1 className="text-2xl sm:text-3xl font-bold text-[#513012] flex items-center gap-2">
              <Users className="w-6 h-6 sm:w-7 sm:h-7" />
              Applications
            </h1>
            <p className="text-sm text-gray-500 mt-1">
              Review and manage job applications from candidates
            </p>
          </div>
        </div>

        {/* ─── Stats ─── */}
        <div className="grid grid-cols-2 lg:grid-cols-5 gap-3 sm:gap-4">
          <StatCard
            icon={Users}
            label="Total"
            value={stats.total}
            color="#513012"
            bg="#f4ead9"
            active={status === "all"}
            onClick={() => setStatus("all")}
          />
          <StatCard
            icon={Sparkles}
            label="New"
            value={stats.new}
            color="#0369a1"
            bg="#f0f9ff"
            active={status === "new"}
            onClick={() => setStatus("new")}
          />
          <StatCard
            icon={UserCheck}
            label="Shortlisted"
            value={stats.shortlisted}
            color="#b45309"
            bg="#fef9ec"
            active={status === "shortlisted"}
            onClick={() => setStatus("shortlisted")}
          />
          <StatCard
            icon={CheckCircle2}
            label="Hired"
            value={stats.hired}
            color="#15803d"
            bg="#f0faf4"
            active={status === "hired"}
            onClick={() => setStatus("hired")}
          />
          <StatCard
            icon={UserX}
            label="Rejected"
            value={stats.rejected}
            color="#b91c1c"
            bg="#fef2f2"
            active={status === "rejected"}
            onClick={() => setStatus("rejected")}
          />
        </div>

        {/* ─── Search & Filter Bar ─── */}
        <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-4 sm:p-5">
          <div className="flex flex-col lg:flex-row gap-3">
            {/* Search */}
            <div className="relative flex-1">
              <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search by name, email, phone..."
                className="w-full pl-10 pr-9 py-3 border border-gray-200 rounded-xl text-sm bg-gray-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#513012]/20 focus:border-[#513012]/40 transition-all"
              />
              {search && (
                <button
                  onClick={() => setSearch("")}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>

            {/* Vacancy filter */}
            <div className="relative lg:w-64">
              <Briefcase className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400 pointer-events-none" />
              <select
                value={vacancy}
                onChange={(e) => setVacancy(e.target.value)}
                className="appearance-none w-full pl-10 pr-10 py-3 border border-gray-200 rounded-xl text-sm bg-white focus:outline-none focus:ring-2 focus:ring-[#513012]/20 focus:border-[#513012]/40 font-medium text-gray-700 cursor-pointer"
              >
                <option value="all">All vacancies ({titles.length})</option>
                {titles.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
              <ChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400 pointer-events-none" />
            </div>

            {/* Clear */}
            {hasFilters && (
              <button
                onClick={resetFilters}
                className="inline-flex items-center justify-center gap-1.5 px-4 py-3 text-sm font-semibold text-red-600 bg-red-50 rounded-xl hover:bg-red-100 transition-colors"
              >
                <X className="w-4 h-4" />
                Clear
              </button>
            )}
          </div>
        </div>

        {/* ─── Results Count ─── */}
        <div className="flex items-center justify-between">
          <p className="text-sm text-gray-600">
            Showing{" "}
            <span className="font-bold text-[#513012]">{filtered.length}</span>{" "}
            of{" "}
            <span className="font-bold text-[#513012]">{apps.length}</span>{" "}
            application{apps.length !== 1 ? "s" : ""}
          </p>
          {status !== "all" && (
            <span
              className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold"
              style={{
                background: STATUS_CONFIG[status as ApplicationStatus].bg,
                color: STATUS_CONFIG[status as ApplicationStatus].color,
              }}
            >
              Filtered: {STATUS_CONFIG[status as ApplicationStatus].label}
            </span>
          )}
        </div>

        {/* ─── Applications ─── */}
        {loading ? (
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {[0, 1, 2, 3, 4, 5].map((i) => (
              <SkeletonCard key={i} />
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <EmptyState hasFilters={hasFilters} onClear={resetFilters} />
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {filtered.map((a) => (
              <ApplicationCard
                key={a.id}
                app={a}
                formatDate={formatDate}
                onStatusChange={handleStatusChange}
                isUpdating={updatingId === a.id}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

// ─── Stat Card ───
function StatCard({
  icon: Icon,
  label,
  value,
  color,
  bg,
  active,
  onClick,
}: {
  icon: any;
  label: string;
  value: number;
  color: string;
  bg: string;
  active?: boolean;
  onClick?: () => void;
}) {
  return (
    <button
      onClick={onClick}
      className={`text-left bg-white rounded-xl border p-3 sm:p-4 transition-all hover:shadow-md ${
        active
          ? "border-[#513012] ring-2 ring-[#513012]/20 shadow-md"
          : "border-gray-100"
      }`}
    >
      <div className="flex items-center gap-2.5 sm:gap-3">
        <div
          className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl flex items-center justify-center shrink-0"
          style={{ background: bg, color }}
        >
          <Icon className="w-4 h-4 sm:w-5 sm:h-5" />
        </div>
        <div className="min-w-0">
          <p className="text-lg sm:text-2xl font-bold text-gray-900 leading-tight">
            {value}
          </p>
          <p className="text-[10px] sm:text-xs text-gray-500 truncate font-medium">
            {label}
          </p>
        </div>
      </div>
    </button>
  );
}

// ─── Application Card ───
function ApplicationCard({
  app,
  formatDate,
  onStatusChange,
  isUpdating,
}: {
  app: Application;
  formatDate: (d: string) => string;
  onStatusChange: (app: Application, status: ApplicationStatus) => void;
  isUpdating: boolean;
}) {
  const cfg = STATUS_CONFIG[app.status];
  const StatusIcon = cfg.icon;

  return (
    <div className="bg-white rounded-2xl border border-gray-100 p-5 hover:shadow-lg hover:border-gray-200 transition-all flex flex-col">
      {/* Header */}
      <div className="flex items-start justify-between gap-3 mb-3">
        <div className="flex items-start gap-3 min-w-0 flex-1">
          {/* Avatar */}
          <div
            className="w-11 h-11 rounded-xl flex items-center justify-center shrink-0 font-bold text-sm"
            style={{ background: cfg.bg, color: cfg.color }}
          >
            {app.fullName
              ?.split(" ")
              .map((n) => n[0])
              .slice(0, 2)
              .join("")
              .toUpperCase() || "?"}
          </div>
          <div className="min-w-0 flex-1">
            <p className="font-bold text-gray-900 text-base truncate">
              {app.fullName}
            </p>
            <p className="text-xs text-[#513012] font-medium truncate flex items-center gap-1">
              <Briefcase className="w-3 h-3 shrink-0" />
              {app.vacancyTitle}
            </p>
          </div>
        </div>

        {/* Status badge */}
        <span
          className="shrink-0 inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider border"
          style={{
            background: cfg.bg,
            color: cfg.color,
            borderColor: cfg.border,
          }}
        >
          <StatusIcon className="w-3 h-3" />
          {cfg.label}
        </span>
      </div>

      {/* Contact info */}
      <div className="space-y-2 text-sm mb-3">
        <a
          href={`tel:${app.phone}`}
          className="flex items-center gap-2 text-gray-600 hover:text-[#513012] transition-colors group"
        >
          <div className="w-7 h-7 rounded-lg bg-gray-50 flex items-center justify-center shrink-0 group-hover:bg-[#513012]/10 transition-colors">
            <Phone className="w-3.5 h-3.5 text-gray-500 group-hover:text-[#513012]" />
          </div>
          <span className="truncate font-medium">{app.phone}</span>
        </a>

        {app.email && (
          <a
            href={`mailto:${app.email}`}
            className="flex items-center gap-2 text-gray-600 hover:text-[#513012] transition-colors group"
          >
            <div className="w-7 h-7 rounded-lg bg-gray-50 flex items-center justify-center shrink-0 group-hover:bg-[#513012]/10 transition-colors">
              <Mail className="w-3.5 h-3.5 text-gray-500 group-hover:text-[#513012]" />
            </div>
            <span className="truncate font-medium">{app.email}</span>
          </a>
        )}

        <div className="flex items-center gap-2 text-gray-600">
          <div className="w-7 h-7 rounded-lg bg-gray-50 flex items-center justify-center shrink-0">
            <TrendingUp className="w-3.5 h-3.5 text-gray-500" />
          </div>
          <span className="font-medium">
            {app.experienceYears ? `${app.experienceYears}+ years` : "Fresher"}
          </span>
        </div>

        {app.cvFileName && (
          <div className="flex items-center gap-2 text-gray-600">
            <div className="w-7 h-7 rounded-lg bg-gray-50 flex items-center justify-center shrink-0">
              <FileText className="w-3.5 h-3.5 text-gray-500" />
            </div>
            <span className="truncate font-medium text-xs">
              {app.cvFileName}
            </span>
          </div>
        )}
      </div>

      {/* Cover note */}
      {app.coverNote && (
        <div className="mb-4 p-3 rounded-xl bg-gray-50 border border-gray-100">
          <div className="flex items-start gap-2">
            <MessageSquare className="w-3.5 h-3.5 text-gray-400 mt-0.5 shrink-0" />
            <p className="text-xs text-gray-600 italic leading-relaxed line-clamp-3">
              &ldquo;{app.coverNote}&rdquo;
            </p>
          </div>
        </div>
      )}

      {/* Footer */}
      <div className="mt-auto pt-3 border-t border-gray-100 flex items-center justify-between gap-3">
        <span className="text-xs text-gray-400 flex items-center gap-1 shrink-0">
          <Calendar className="w-3.5 h-3.5" />
          {formatDate(app.appliedAt)}
        </span>

        <div className="relative flex-1 max-w-[140px]">
          {isUpdating ? (
            <div className="flex items-center justify-center gap-2 py-2 px-3 text-xs font-medium text-gray-500">
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
              Updating...
            </div>
          ) : (
            <>
              <select
                value={app.status}
                onChange={(e) =>
                  onStatusChange(app, e.target.value as ApplicationStatus)
                }
                className="appearance-none w-full pl-3 pr-8 py-2 border border-gray-200 rounded-lg text-xs font-semibold bg-white hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-[#513012]/20 focus:border-[#513012]/40 transition-all cursor-pointer"
                style={{ color: cfg.color }}
              >
                {ALL_STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {STATUS_CONFIG[s].label}
                  </option>
                ))}
              </select>
              <ChevronDown
                className="absolute right-2.5 top-1/2 -translate-y-1/2 w-3 h-3 pointer-events-none"
                style={{ color: cfg.color }}
              />
            </>
          )}
        </div>
      </div>
    </div>
  );
}

// ─── Empty State ───
function EmptyState({
  hasFilters,
  onClear,
}: {
  hasFilters: boolean;
  onClear: () => void;
}) {
  return (
    <div className="bg-white rounded-2xl border border-dashed border-gray-200 p-12 sm:p-16 text-center">
      
      <h3 className="text-lg sm:text-xl font-bold text-gray-700 mb-2">
        {hasFilters ? "No matching applications" : "No applications yet"}
      </h3>
      <p className="text-sm text-gray-500 max-w-md mx-auto mb-6">
        {hasFilters
          ? "Try adjusting your search or filters to find more applicants."
          : "Applications will appear here once candidates start applying."}
      </p>
      {hasFilters && (
        <button
          onClick={onClear}
          className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#513012] text-white text-sm font-semibold rounded-xl hover:bg-[#3f250e] transition-colors"
        >
          <X className="w-4 h-4" />
          Clear all filters
        </button>
      )}
    </div>
  );
}

// ─── Skeleton Card ───
function SkeletonCard() {
  return (
    <div className="bg-white rounded-2xl border border-gray-100 p-5 animate-pulse">
      <div className="flex items-start justify-between mb-3">
        <div className="flex items-start gap-3 flex-1">
          <div className="w-11 h-11 rounded-xl bg-gray-200" />
          <div className="flex-1 space-y-2">
            <div className="h-4 bg-gray-200 rounded w-3/4" />
            <div className="h-3 bg-gray-100 rounded w-1/2" />
          </div>
        </div>
        <div className="h-6 w-16 bg-gray-100 rounded-full" />
      </div>
      <div className="space-y-2 mb-4">
        {[1, 2, 3].map((i) => (
          <div key={i} className="h-3 bg-gray-100 rounded w-full" />
        ))}
      </div>
      <div className="h-3 bg-gray-100 rounded w-2/3" />
    </div>
  );
}