"use client";

import { useEffect, useState, useMemo } from "react";
import {
  createVacancy, getAdminVacancies, deleteVacancy, updateVacancyStatus,
} from "@/lib/career/api";
import { Vacancy } from "@/lib/career/types";
import {
  Plus, Briefcase, MapPin, Clock, Users, Search, X, Loader2,
  Trash2, Power, RotateCcw, Building2, Calendar, FileText,
  CheckCircle2, AlertCircle, ChevronDown, Filter, TrendingUp,
} from "lucide-react";
import Swal from "sweetalert2";

// Demo: login bhayeko restaurant. Pachhi auth/session bata aaunchha.
const CURRENT = { slug: "himalayan-kitchen", name: "Himalayan Kitchen" };

const JOB_TYPES = [
  { value: "full-time", label: "Full Time" },
  { value: "part-time", label: "Part Time" },
  { value: "contract", label: "Contract" },
  { value: "internship", label: "Internship" },
];

interface FormData {
  title: string;
  department: string;
  description: string;
  jobType: string;
  location: string;
  openings: number;
  deadline: string;
}

const EMPTY_FORM: FormData = {
  title: "",
  department: "",
  description: "",
  jobType: "full-time",
  location: "Kathmandu",
  openings: 1,
  deadline: "2026-12-31",
};

export default function AdminCareers() {
  const [items, setItems] = useState<Vacancy[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState<FormData>(EMPTY_FORM);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | "open" | "closed">("all");
  const [actionLoading, setActionLoading] = useState<string | null>(null);
  const load = async () => {
    setLoading(true);
    try {
      const data = await getAdminVacancies(CURRENT.slug);
      setItems(data);
    } catch (err) {
      console.error(err);
      setError("Failed to load vacancies");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  // Filtered vacancies
  const filtered = useMemo(() => {
    return items.filter((v) => {
      const matchesSearch = !searchQuery ||
        v.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
        v.department.toLowerCase().includes(searchQuery.toLowerCase());
      const matchesStatus = statusFilter === "all" || v.status === statusFilter;
      return matchesSearch && matchesStatus;
    });
  }, [items, searchQuery, statusFilter]);

  // Stats
  const stats = useMemo(() => ({
    total: items.length,
    open: items.filter((v) => v.status === "open").length,
    closed: items.filter((v) => v.status === "closed").length,
    totalOpenings: items.reduce((sum, v) => sum + (v.openings || 0), 0),
  }), [items]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.title.trim() || !form.department.trim() || !form.description.trim()) {
      setError("Please fill all required fields");
      return;
    }

    setSubmitting(true);
    setError("");

    try {
      await createVacancy({
        restaurantSlug: CURRENT.slug,
        restaurantName: CURRENT.name,
        title: form.title,
        department: form.department,
        description: form.description,
        jobType: form.jobType as any,
        location: form.location,
        requirements: [],
        openings: form.openings,
        deadline: form.deadline,
        status: "open",
      });

      setForm(EMPTY_FORM);
      setShowForm(false);

      Swal.fire({
        icon: "success",
        title: "Vacancy Posted!",
        text: "Your job opening is now live.",
        timer: 2000,
        showConfirmButton: false,
        customClass: { popup: "rounded-2xl" },
      });

      load();
    } catch (err) {
      setError("Failed to create vacancy. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggleStatus = async (v: Vacancy) => {
    const isOpen = v.status === "open";
    const result = await Swal.fire({
      title: isOpen ? "Close this vacancy?" : "Reopen this vacancy?",
      text: isOpen
        ? "It will no longer accept new applications."
        : "It will start accepting applications again.",
      icon: "question",
      showCancelButton: true,
      confirmButtonColor: isOpen ? "#b45309" : "#16a34a",
      cancelButtonColor: "#6b7280",
      confirmButtonText: isOpen ? "Yes, Close" : "Yes, Reopen",
      cancelButtonText: "Cancel",
      reverseButtons: true,
      customClass: { popup: "rounded-2xl" },
    });

    if (!result.isConfirmed) return;

    setActionLoading(v.id);
    try {
      await updateVacancyStatus(v.id, isOpen ? "closed" : "open");
      await load();
    } catch (err) {
      Swal.fire({
        icon: "error",
        title: "Oops...",
        text: "Failed to update status.",
        confirmButtonColor: "#513012",
        customClass: { popup: "rounded-2xl" },
      });
    } finally {
      setActionLoading(null);
    }
  };

  const handleDelete = async (v: Vacancy) => {
    const result = await Swal.fire({
      title: "Delete this vacancy?",
      text: `"${v.title}" will be permanently removed. This cannot be undone.`,
      icon: "warning",
      showCancelButton: true,
      confirmButtonColor: "#dc2626",
      cancelButtonColor: "#6b7280",
      confirmButtonText: "Yes, Delete",
      cancelButtonText: "Cancel",
      reverseButtons: true,
      customClass: { popup: "rounded-2xl" },
    });

    if (!result.isConfirmed) return;

    setActionLoading(v.id);
    try {
      await deleteVacancy(v.id);
      await load();

      Swal.fire({
        icon: "success",
        title: "Deleted!",
        text: "Vacancy removed successfully.",
        timer: 1500,
        showConfirmButton: false,
        customClass: { popup: "rounded-2xl" },
      });
    } catch (err) {
      Swal.fire({
        icon: "error",
        title: "Oops...",
        text: "Failed to delete vacancy.",
        confirmButtonColor: "#513012",
        customClass: { popup: "rounded-2xl" },
      });
    } finally {
      setActionLoading(null);
    }
  };

  const formatDate = (date?: string) => {
    if (!date) return "—";
    return new Date(date).toLocaleDateString("en-US", {
      year: "numeric",
      month: "short",
      day: "numeric",
    });
  };

  return (
    <div className="min-h-screen bg-[#FAF9F6] px-4 sm:px-6 py-6 sm:py-8">
      <div className="mx-auto max-w-5xl space-y-6">
        {/* ─── Header ─── */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h1 className="text-2xl sm:text-3xl font-bold text-[#513012] flex items-center gap-2">
              <Briefcase className="w-6 h-6 sm:w-7 sm:h-7" />
              Careers
            </h1>
            <p className="text-sm text-gray-500 mt-1">
              Manage job openings at <span className="font-semibold text-[#513012]">{CURRENT.name}</span>
            </p>
          </div>
          <button
            onClick={() => setShowForm(!showForm)}
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-[#513012] text-white text-sm font-semibold rounded-xl hover:bg-[#3f250e] transition-colors shadow-sm"
          >
            {showForm ? <X className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
            {showForm ? "Cancel" : "Post New Vacancy"}
          </button>
        </div>

        {/* ─── Stats ─── */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
          <StatCard
            icon={Briefcase}
            label="Total Vacancies"
            value={stats.total}
            color="#513012"
            bg="#f4ead9"
          />
          <StatCard
            icon={CheckCircle2}
            label="Open Positions"
            value={stats.open}
            color="#16a34a"
            bg="#f0faf4"
          />
          <StatCard
            icon={AlertCircle}
            label="Closed"
            value={stats.closed}
            color="#b45309"
            bg="#fef9ec"
          />
          <StatCard
            icon={Users}
            label="Total Openings"
            value={stats.totalOpenings}
            color="#7c3aed"
            bg="#f5f3ff"
          />
        </div>

        {/* ─── Form ─── */}
        {showForm && (
          <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden animate-in slide-in-from-top-4 duration-300">
            <div className="px-5 sm:px-6 py-4 border-b border-gray-100 bg-gradient-to-r from-[#513012] to-[#3f250e]">
              <h2 className="font-bold text-white flex items-center gap-2">
                <Plus className="w-4 h-4" />
                Post New Vacancy
              </h2>
              <p className="text-xs text-white/70 mt-0.5">
                Fill in the details below to create a job listing
              </p>
            </div>

            <form onSubmit={handleSubmit} className="p-5 sm:p-6 space-y-4">
              {/* Title & Department */}
              <div className="grid sm:grid-cols-2 gap-4">
                <FormField label="Job Title" required>
                  <input
                    type="text"
                    value={form.title}
                    onChange={(e) => setForm({ ...form, title: e.target.value })}
                    placeholder="e.g. Head Chef"
                    className="w-full px-3 py-2.5 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-[#513012]/20 focus:border-[#513012]/40 transition-all"
                    required
                  />
                </FormField>

                <FormField label="Department" required>
                  <input
                    type="text"
                    value={form.department}
                    onChange={(e) => setForm({ ...form, department: e.target.value })}
                    placeholder="e.g. Kitchen, Front of House"
                    className="w-full px-3 py-2.5 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-[#513012]/20 focus:border-[#513012]/40 transition-all"
                    required
                  />
                </FormField>
              </div>

              {/* Description */}
              <FormField label="Description" required>
                <textarea
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                  placeholder="Describe the role, responsibilities, and what you're looking for..."
                  rows={4}
                  className="w-full px-3 py-2.5 border border-gray-200 rounded-xl text-sm resize-none focus:outline-none focus:ring-2 focus:ring-[#513012]/20 focus:border-[#513012]/40 transition-all"
                  required
                />
              </FormField>

              {/* Job Type, Location, Openings, Deadline */}
              <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <FormField label="Job Type">
                  <select
                    value={form.jobType}
                    onChange={(e) => setForm({ ...form, jobType: e.target.value })}
                    className="w-full px-3 py-2.5 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-[#513012]/20 focus:border-[#513012]/40 bg-white"
                  >
                    {JOB_TYPES.map((t) => (
                      <option key={t.value} value={t.value}>{t.label}</option>
                    ))}
                  </select>
                </FormField>

                <FormField label="Location">
                  <input
                    type="text"
                    value={form.location}
                    onChange={(e) => setForm({ ...form, location: e.target.value })}
                    placeholder="e.g. Kathmandu"
                    className="w-full px-3 py-2.5 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-[#513012]/20 focus:border-[#513012]/40 transition-all"
                  />
                </FormField>

                <FormField label="Openings">
                  <input
                    type="number"
                    min={1}
                    value={form.openings}
                    onChange={(e) => setForm({ ...form, openings: parseInt(e.target.value) || 1 })}
                    className="w-full px-3 py-2.5 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-[#513012]/20 focus:border-[#513012]/40 transition-all"
                  />
                </FormField>

                <FormField label="Deadline">
                  <input
                    type="date"
                    value={form.deadline}
                    onChange={(e) => setForm({ ...form, deadline: e.target.value })}
                    className="w-full px-3 py-2.5 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-[#513012]/20 focus:border-[#513012]/40 transition-all"
                  />
                </FormField>
              </div>

              {error && (
                <div className="animate-in slide-in-from-top-2 duration-300">
                  <div className="relative px-4 py-3 rounded-xl border-2 border-red-500/50 bg-red-50">
                    <div className="flex items-center gap-3">
                      <div className="w-5 h-5 rounded-full bg-red-500 flex items-center justify-center shrink-0">
                        <X className="w-3 h-3 text-white" />
                      </div>
                      <p className="flex-1 text-sm font-medium text-red-800">{error}</p>
                    </div>
                  </div>
                </div>
              )}

              <div className="flex flex-col-reverse sm:flex-row justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => { setShowForm(false); setForm(EMPTY_FORM); setError(""); }}
                  disabled={submitting}
                  className="px-4 py-2.5 text-sm font-medium text-gray-600 bg-gray-100 rounded-xl hover:bg-gray-200 transition-colors disabled:opacity-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-[#513012] rounded-xl hover:bg-[#3f250e] transition-colors disabled:opacity-50"
                >
                  {submitting ? (
                    <><Loader2 className="w-4 h-4 animate-spin" /> Posting...</>
                  ) : (
                    <><Plus className="w-4 h-4" /> Post Vacancy</>
                  )}
                </button>
              </div>
            </form>
          </div>
        )}

        {/* ─── Search & Filter ─── */}
        {items.length > 0 && (
          <div className="flex flex-col sm:flex-row gap-3">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search by title or department..."
                className="w-full pl-10 pr-9 py-2.5 border border-gray-200 rounded-xl text-sm bg-white focus:outline-none focus:ring-2 focus:ring-[#513012]/20 focus:border-[#513012]/40"
              />
              {searchQuery && (
                <button
                  onClick={() => setSearchQuery("")}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>

            <div className="flex gap-2">
              {(["all", "open", "closed"] as const).map((s) => (
                <button
                  key={s}
                  onClick={() => setStatusFilter(s)}
                  className={`px-4 py-2.5 rounded-xl text-sm font-medium transition-all whitespace-nowrap ${
                    statusFilter === s
                      ? "bg-[#513012] text-white shadow-sm"
                      : "bg-white text-gray-600 border border-gray-200 hover:bg-gray-50"
                  }`}
                >
                  {s === "all" ? `All (${items.length})` : s === "open" ? `Open (${stats.open})` : `Closed (${stats.closed})`}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* ─── Vacancy List ─── */}
        {loading ? (
          <div className="space-y-3">
            {[1, 2, 3].map((i) => (
              <SkeletonCard key={i} />
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <div className="bg-white rounded-2xl border border-dashed border-gray-200 p-12 text-center">
            <div className="w-16 h-16 rounded-full bg-amber-50 flex items-center justify-center mx-auto mb-4">
              <Briefcase className="w-8 h-8 text-amber-600" />
            </div>
            <h3 className="text-lg font-semibold text-gray-700 mb-1">
              {items.length === 0 ? "No vacancies yet" : "No matching vacancies"}
            </h3>
            <p className="text-sm text-gray-400 mb-4">
              {items.length === 0
                ? "Post your first job opening to start attracting talent."
                : "Try adjusting your search or filter."}
            </p>
            {items.length === 0 && (
              <button
                onClick={() => setShowForm(true)}
                className="inline-flex items-center gap-2 px-4 py-2.5 bg-[#513012] text-white text-sm font-semibold rounded-xl hover:bg-[#3f250e] transition-colors"
              >
                <Plus className="w-4 h-4" />
                Post First Vacancy
              </button>
            )}
          </div>
        ) : (
          <div className="space-y-3">
            {filtered.map((v) => (
              <VacancyCard
                key={v.id}
                vacancy={v}
                onToggleStatus={handleToggleStatus}
                onDelete={handleDelete}
                isLoading={actionLoading === v.id}
                formatDate={formatDate}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

// ─── Stat Card ───
function StatCard({ icon: Icon, label, value, color, bg }: any) {
  return (
    <div className="bg-white rounded-xl border border-gray-100 p-4 hover:shadow-md transition-shadow">
      <div className="flex items-center gap-3">
        <div
          className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0"
          style={{ background: bg, color }}
        >
          <Icon className="w-5 h-5" />
        </div>
        <div className="min-w-0">
          <p className="text-2xl font-bold text-gray-900 leading-tight">{value}</p>
          <p className="text-xs text-gray-500 truncate">{label}</p>
        </div>
      </div>
    </div>
  );
}

// ─── Form Field ───
function FormField({ label, required, children }: { label: string; required?: boolean; children: React.ReactNode }) {
  return (
    <div>
      <label className="block text-xs font-semibold text-gray-500 mb-1.5">
        {label} {required && <span className="text-red-500">*</span>}
      </label>
      {children}
    </div>
  );
}

// ─── Vacancy Card ───
function VacancyCard({
  vacancy, onToggleStatus, onDelete, isLoading, formatDate,
}: {
  vacancy: Vacancy;
  onToggleStatus: (v: Vacancy) => void;
  onDelete: (v: Vacancy) => void;
  isLoading: boolean;
  formatDate: (d?: string) => string;
}) {
  const isOpen = vacancy.status === "open";

  return (
    <div className={`bg-white rounded-2xl border transition-all hover:shadow-md overflow-hidden ${
      isOpen ? "border-gray-100" : "border-gray-200 opacity-80"
    }`}>
      <div className="p-5">
        <div className="flex items-start justify-between gap-4 mb-3">
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 flex-wrap mb-1">
              <h3 className="font-bold text-gray-900 text-base sm:text-lg truncate">
                {vacancy.title}
              </h3>
              <span
                className={`text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full shrink-0 ${
                  isOpen
                    ? "bg-green-100 text-green-700"
                    : "bg-gray-100 text-gray-500"
                }`}
              >
                {isOpen ? "Open" : "Closed"}
              </span>
            </div>
            <p className="text-sm text-gray-500 flex items-center gap-1.5">
              <Building2 className="w-3.5 h-3.5" />
              {vacancy.department}
            </p>
          </div>
        </div>

        {/* Meta info */}
        <div className="flex flex-wrap items-center gap-2 text-xs text-gray-500 mb-4">
          <MetaChip icon={MapPin} label={vacancy.location || "—"} />
          <MetaChip icon={Clock} label={vacancy.jobType || "full-time"} />
          <MetaChip icon={Users} label={`${vacancy.openings || 1} opening${(vacancy.openings || 1) > 1 ? "s" : ""}`} />
          <MetaChip icon={Calendar} label={`Deadline: ${formatDate(vacancy.deadline)}`} />
        </div>

        {/* Description */}
        {vacancy.description && (
          <p className="text-sm text-gray-600 line-clamp-2 mb-4">
            {vacancy.description}
          </p>
        )}

        {/* Actions */}
        <div className="flex flex-wrap gap-2 pt-3 border-t border-gray-100">
          <button
            onClick={() => onToggleStatus(vacancy)}
            disabled={isLoading}
            className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-xl transition-colors disabled:opacity-50 ${
              isOpen
                ? "text-amber-700 bg-amber-50 hover:bg-amber-100"
                : "text-green-700 bg-green-50 hover:bg-green-100"
            }`}
          >
            {isLoading ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : isOpen ? (
              <Power className="w-3.5 h-3.5" />
            ) : (
              <RotateCcw className="w-3.5 h-3.5" />
            )}
            {isOpen ? "Close Vacancy" : "Reopen"}
          </button>

          <button
            onClick={() => onDelete(vacancy)}
            disabled={isLoading}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-red-600 bg-red-50 rounded-xl hover:bg-red-100 transition-colors disabled:opacity-50 ml-auto"
          >
            {isLoading ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Trash2 className="w-3.5 h-3.5" />
            )}
            Delete
          </button>
        </div>
      </div>
    </div>
  );
}

// ─── Meta Chip ───
function MetaChip({ icon: Icon, label }: { icon: any; label: string }) {
  return (
    <span className="inline-flex items-center gap-1 px-2 py-1 bg-gray-50 rounded-lg">
      <Icon className="w-3 h-3" />
      <span className="capitalize">{label}</span>
    </span>
  );
}

// ─── Skeleton ───
function SkeletonCard() {
  return (
    <div className="bg-white rounded-2xl border border-gray-100 p-5 animate-pulse">
      <div className="flex items-start justify-between mb-3">
        <div className="flex-1">
          <div className="h-5 bg-gray-200 rounded w-1/3 mb-2" />
          <div className="h-3 bg-gray-100 rounded w-1/4" />
        </div>
      </div>
      <div className="flex gap-2 mb-4">
        {[1, 2, 3].map((i) => (
          <div key={i} className="h-6 bg-gray-100 rounded-lg w-20" />
        ))}
      </div>
      <div className="h-3 bg-gray-100 rounded w-full mb-2" />
      <div className="h-3 bg-gray-100 rounded w-2/3" />
    </div>
  );
}