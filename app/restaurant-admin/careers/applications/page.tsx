"use client";

import { useEffect, useMemo, useState } from "react";
import {
  getApplicationsByRestaurant,
  updateApplicationStatus,
} from "@/lib/career/api";
import { Application, ApplicationStatus } from "@/lib/career/types";
import {
  Search, X, Users, Briefcase, Phone, Mail, FileText,
  Calendar, ChevronDown, ChevronLeft, ChevronRight,
  Sparkles, CheckCircle2, UserCheck, UserX, Loader2,
  MessageSquare, TrendingUp, Building2, ArrowUpDown, UserCircle2,
} from "lucide-react";
import Swal from "sweetalert2";

const ITEMS_PER_PAGE = 10;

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

type SortKey = "newest" | "oldest" | "name";

export default function Applications() {
  const [apps, setApps] = useState<Application[]>([]);
  const [loading, setLoading] = useState(true);
  const [vacancy, setVacancy] = useState("all");
  const [status, setStatus] = useState<"all" | ApplicationStatus>("all");
  const [search, setSearch] = useState("");
  const [sortBy, setSortBy] = useState<SortKey>("newest");
  const [updatingId, setUpdatingId] = useState<number | null>(null);
  const [currentPage, setCurrentPage] = useState(1);

  const load = async () => {
    try {
      const data = await getApplicationsByRestaurant();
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
  // Use vacancy id (not title) so duplicates across branches don't collide
  const vacancies = useMemo(() => {
    const map = new Map<number, { id: number; title: string; count: number }>();
    apps.forEach((a) => {
      const cur = map.get(a.vacancyId);
      map.set(a.vacancyId, {
        id: a.vacancyId,
        title: a.vacancyTitle,
        count: (cur?.count ?? 0) + 1,
      });
    });
    return Array.from(map.values()).sort((a, b) =>
      a.title.localeCompare(b.title)
    );
  }, [apps]);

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
    const list = apps.filter((a) => {
      if (vacancy !== "all" && String(a.vacancyId) !== vacancy) return false;
      if (status !== "all" && a.status !== status) return false;
      if (!q) return true;
      return [
        a.fullName,
        a.vacancyTitle,
        a.email,
        a.phone,
        a.coverNote,
        a.restaurantName,
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase()
        .includes(q);
    });

    // Sort
    if (sortBy === "newest") {
      list.sort(
        (a, b) =>
          new Date(b.appliedAt).getTime() - new Date(a.appliedAt).getTime()
      );
    } else if (sortBy === "oldest") {
      list.sort(
        (a, b) =>
          new Date(a.appliedAt).getTime() - new Date(b.appliedAt).getTime()
      );
    } else {
      list.sort((a, b) => a.fullName.localeCompare(b.fullName));
    }

    return list;
  }, [apps, vacancy, status, search, sortBy]);

  // ─── Pagination ───
  const totalPages = Math.max(1, Math.ceil(filtered.length / ITEMS_PER_PAGE));
  const startIdx = (currentPage - 1) * ITEMS_PER_PAGE;
  const paginated = filtered.slice(startIdx, startIdx + ITEMS_PER_PAGE);

  useEffect(() => {
    setCurrentPage(1);
  }, [search, vacancy, status, sortBy]);

  useEffect(() => {
    if (currentPage > totalPages) setCurrentPage(totalPages);
  }, [totalPages, currentPage]);

  const goToPage = (page: number) => {
    setCurrentPage(page);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const hasFilters =
    search !== "" || vacancy !== "all" || status !== "all";

  const resetFilters = () => {
    setSearch("");
    setVacancy("all");
    setStatus("all");
    setSortBy("newest");
  };

  // ─── Status Update ───
  const handleStatusChange = async (
    app: Application,
    newStatus: ApplicationStatus
  ) => {
    if (app.status === newStatus) return;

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
    } catch (err: any) {
      Swal.fire({
        icon: "error",
        title: "Oops...",
        text: err?.message ?? "Failed to update status. Please try again.",
        confirmButtonColor: "#513012",
        customClass: { popup: "rounded-2xl" },
      });
    } finally {
      setUpdatingId(null);
    }
  };

  const formatDate = (date?: string | null) => {
    if (!date) return "—";
    return new Date(date).toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
    });
  };

  const formatDateTime = (date?: string | null) => {
    if (!date) return "—";
    return new Date(date).toLocaleString("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
      hour: "numeric",
      minute: "2-digit",
    });
  };

  return (
    <div className="min-h-screen bg-[#FAF9F6] px-4 sm:px-6 py-6 sm:py-8">
      <div className="mx-auto max-w-6xl space-y-6">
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
                <option value="all">All vacancies ({vacancies.length})</option>
                {vacancies.map((v) => (
                  <option key={v.id} value={String(v.id)}>
                    {v.title} ({v.count})
                  </option>
                ))}
              </select>
              <ChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400 pointer-events-none" />
            </div>

            {/* Sort */}
            <div className="relative lg:w-48">
              <ArrowUpDown className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400 pointer-events-none" />
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as SortKey)}
                className="appearance-none w-full pl-10 pr-10 py-3 border border-gray-200 rounded-xl text-sm bg-white focus:outline-none focus:ring-2 focus:ring-[#513012]/20 focus:border-[#513012]/40 font-medium text-gray-700 cursor-pointer"
              >
                <option value="newest">Newest first</option>
                <option value="oldest">Oldest first</option>
                <option value="name">Name (A–Z)</option>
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
        {!loading && filtered.length > 0 && (
          <div className="flex items-center justify-between">
            <p className="text-sm text-gray-600">
              Showing{" "}
              <span className="font-bold text-[#513012]">
                {startIdx + 1}–{Math.min(startIdx + ITEMS_PER_PAGE, filtered.length)}
              </span>{" "}
              of{" "}
              <span className="font-bold text-[#513012]">{filtered.length}</span>{" "}
              application{filtered.length !== 1 ? "s" : ""}
            </p>
            <div className="flex items-center gap-3">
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
              {totalPages > 1 && (
                <span className="text-xs text-gray-400 hidden sm:block">
                  Page {currentPage} of {totalPages}
                </span>
              )}
            </div>
          </div>
        )}

        {/* ─── Applications Grid ─── */}
        {loading ? (
          <div className="grid gap-4 sm:grid-cols-2">
            {[0, 1, 2, 3, 4, 5].map((i) => (
              <SkeletonCard key={i} />
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <EmptyState hasFilters={hasFilters} onClear={resetFilters} />
        ) : (
          <>
            <div className="grid gap-4 sm:grid-cols-2">
              {paginated.map((a) => (
                <ApplicationCard
                  key={a.id}
                  app={a}
                  formatDate={formatDate}
                  formatDateTime={formatDateTime}
                  onStatusChange={handleStatusChange}
                  isUpdating={updatingId === a.id}
                />
              ))}
            </div>

            {totalPages > 1 && (
              <Pagination
                currentPage={currentPage}
                totalPages={totalPages}
                onPageChange={goToPage}
              />
            )}
          </>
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
  formatDateTime,
  onStatusChange,
  isUpdating,
}: {
  app: Application;
  formatDate: (d?: string | null) => string;
  formatDateTime: (d?: string | null) => string;
  onStatusChange: (app: Application, status: ApplicationStatus) => void;
  isUpdating: boolean;
}) {
  const cfg = STATUS_CONFIG[app.status];
  const StatusIcon = cfg.icon;

  // Prefer backend's status_label if present, fall back to config
  const statusLabel = app.statusLabel || cfg.label;

  return (
    <div className="bg-white rounded-2xl border border-gray-100 p-5 hover:shadow-lg hover:border-gray-200 transition-all flex flex-col">
      {/* Header */}
      <div className="flex items-start justify-between gap-3 mb-3">
        <div className="flex items-start gap-3 min-w-0 flex-1">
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
            {app.restaurantName && (
              <p className="text-[11px] text-gray-400 truncate flex items-center gap-1 mt-0.5">
                <Building2 className="w-3 h-3 shrink-0" />
                {app.restaurantName}
              </p>
            )}
          </div>
        </div>

        <span
          className="shrink-0 inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider border"
          style={{
            background: cfg.bg,
            color: cfg.color,
            borderColor: cfg.border,
          }}
        >
          <StatusIcon className="w-3 h-3" />
          {statusLabel}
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
          <a
            href={app.cvUrl ?? "#"}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center gap-2 text-gray-600 hover:text-[#513012] transition-colors group"
          >
            <div className="w-7 h-7 rounded-lg bg-gray-50 flex items-center justify-center shrink-0 group-hover:bg-[#513012]/10 transition-colors">
              <FileText className="w-3.5 h-3.5 text-gray-500 group-hover:text-[#513012]" />
            </div>
            <span className="truncate font-medium text-xs underline decoration-dotted">
              {app.cvFileName}
            </span>
          </a>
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

      {/* Reviewer attribution — only when reviewed */}
      {app.reviewedAt && (
        <div className="mb-3 px-3 py-2 rounded-lg bg-blue-50 border border-blue-100 flex items-center gap-2">
          <UserCircle2 className="w-3.5 h-3.5 text-blue-600 shrink-0" />
          <p className="text-[11px] text-blue-800">
            Reviewed by{" "}
            <span className="font-semibold">
              {app.reviewedByName || "team"}
            </span>{" "}
            on {formatDateTime(app.reviewedAt)}
          </p>
        </div>
      )}

      {/* Footer */}
      <div className="mt-auto pt-3 border-t border-gray-100 flex items-center justify-between gap-3">
        <div className="flex flex-col gap-0.5 shrink-0">
          <span className="text-xs text-gray-400 flex items-center gap-1">
            <Calendar className="w-3.5 h-3.5" />
            Applied {formatDate(app.appliedAt)}
          </span>
        </div>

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

// ─── Pagination ───
function Pagination({
  currentPage,
  totalPages,
  onPageChange,
}: {
  currentPage: number;
  totalPages: number;
  onPageChange: (page: number) => void;
}) {
  const pages = useMemo(() => {
    const result: (number | "...")[] = [];
    const maxVisible = 5;

    if (totalPages <= maxVisible + 2) {
      for (let i = 1; i <= totalPages; i++) result.push(i);
      return result;
    }

    result.push(1);
    let start = Math.max(2, currentPage - 1);
    let end = Math.min(totalPages - 1, currentPage + 1);

    if (currentPage <= 3) {
      start = 2;
      end = Math.min(maxVisible, totalPages - 1);
    }
    if (currentPage >= totalPages - 2) {
      start = Math.max(2, totalPages - maxVisible + 1);
      end = totalPages - 1;
    }

    if (start > 2) result.push("...");
    for (let i = start; i <= end; i++) result.push(i);
    if (end < totalPages - 1) result.push("...");

    result.push(totalPages);
    return result;
  }, [currentPage, totalPages]);

  return (
    <div className="flex items-center justify-center gap-1.5 pt-6">
      <button
        onClick={() => onPageChange(currentPage - 1)}
        disabled={currentPage === 1}
        className="inline-flex items-center justify-center w-10 h-10 rounded-xl border border-gray-200 bg-white text-gray-600 hover:bg-gray-50 hover:border-gray-300 disabled:opacity-40 disabled:cursor-not-allowed transition-all"
        aria-label="Previous page"
      >
        <ChevronLeft className="w-4 h-4" />
      </button>

      {pages.map((p, i) =>
        p === "..." ? (
          <span key={`ellipsis-${i}`} className="px-2 text-gray-400 select-none">
            …
          </span>
        ) : (
          <button
            key={p}
            onClick={() => onPageChange(p)}
            className={`inline-flex items-center justify-center min-w-[40px] h-10 px-3 rounded-xl text-sm font-semibold transition-all ${
              currentPage === p
                ? "bg-[#513012] text-white shadow-md"
                : "bg-white text-gray-700 border border-gray-200 hover:bg-gray-50 hover:border-gray-300"
            }`}
          >
            {p}
          </button>
        )
      )}

      <button
        onClick={() => onPageChange(currentPage + 1)}
        disabled={currentPage === totalPages}
        className="inline-flex items-center justify-center w-10 h-10 rounded-xl border border-gray-200 bg-white text-gray-600 hover:bg-gray-50 hover:border-gray-300 disabled:opacity-40 disabled:cursor-not-allowed transition-all"
        aria-label="Next page"
      >
        <ChevronRight className="w-4 h-4" />
      </button>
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