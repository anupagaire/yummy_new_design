"use client";

import { useEffect, useState, useMemo } from "react";
import {
  createVacancy,
  getAdminVacancies,
  deleteVacancy,
  updateVacancy,
  updateVacancyStatus,
} from "@/lib/career/api";
import { Vacancy, VacancyStatus } from "@/lib/career/types";
import {
  Plus, Pencil, Check, Briefcase, MapPin, Clock, Users, Search, X, Loader2,
  Trash2, Power, RotateCcw, Building2, Calendar,
  CheckCircle2, AlertCircle, Wallet, FileText, BadgePercent,
  ChevronLeft, ChevronRight,   // ← ADDED
} from "lucide-react";
import Swal from "sweetalert2";

const JOB_TYPES = [
  { value: "full-time", label: "Full Time" },
  { value: "part-time", label: "Part Time" },
  { value: "contract", label: "Contract" },
  { value: "internship", label: "Internship" },
];

const ITEMS_PER_PAGE = 6;      // ← ADDED — 3 rows × 2 cards

interface FormData {
  title: string;
  department: string;
  description: string;
  jobType: string;
  location: string;
  openings: number;
  deadline: string;
  requirements: string;
  salaryMin: string;
  salaryMax: string;
  salaryNegotiable: boolean;
  status: "draft" | "open";
}

const EMPTY_FORM: FormData = {
  title: "",
  department: "",
  description: "",
  jobType: "full-time",
  location: "Kathmandu",
  openings: 1,
  deadline: "2026-12-31",
  requirements: "",
  salaryMin: "",
  salaryMax: "",
  salaryNegotiable: false,
  status: "open",
};

export default function AdminCareers() {
  const [items, setItems] = useState<Vacancy[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState<FormData>(EMPTY_FORM);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [actionLoading, setActionLoading] = useState<number | null>(null);
  const [editingId, setEditingId] = useState<number | null>(null);

  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | "draft" | "open" | "closed">("all");
  const [currentPage, setCurrentPage] = useState(1);   // ← ADDED

  const load = async () => {
    setLoading(true);
    try {
      const data = await getAdminVacancies();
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

  const filtered = useMemo(() => {
    return items.filter((v) => {
      const matchesSearch =
        !searchQuery ||
        v.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
        v.department.toLowerCase().includes(searchQuery.toLowerCase());
      const matchesStatus =
        statusFilter === "all" || v.status === statusFilter;
      return matchesSearch && matchesStatus;
    });
  }, [items, searchQuery, statusFilter]);

  // ─── Pagination ─── ← ADDED
  const totalPages = Math.max(1, Math.ceil(filtered.length / ITEMS_PER_PAGE));
  const startIdx = (currentPage - 1) * ITEMS_PER_PAGE;
  const paginated = filtered.slice(startIdx, startIdx + ITEMS_PER_PAGE);

  // Reset page when filters change
  useEffect(() => {
    setCurrentPage(1);
  }, [searchQuery, statusFilter]);

  // Clamp page if list shrinks
  useEffect(() => {
    if (currentPage > totalPages) setCurrentPage(totalPages);
  }, [totalPages, currentPage]);

  const goToPage = (page: number) => {
    setCurrentPage(page);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const stats = useMemo(
    () => ({
      total: items.length,
      draft: items.filter((v) => v.status === "draft").length,
      open: items.filter((v) => v.status === "open").length,
      closed: items.filter((v) => v.status === "closed").length,
      totalOpenings: items.reduce((sum, v) => sum + (v.openings || 0), 0),
    }),
    [items]
  );

  // ─── Form open helpers ───
  const openCreate = () => {
    setEditingId(null);
    setForm(EMPTY_FORM);
    setError("");
    setShowForm(true);
  };

  const openEdit = (v: Vacancy) => {
    setEditingId(v.id);
    setForm({
      title: v.title,
      department: v.department,
      description: v.description,
      jobType: v.jobType,
      location: v.location,
      openings: v.openings,
      deadline: v.deadline ?? "",
      requirements: (v.requirements ?? []).join("\n"),
      salaryMin: v.salaryMin?.toString() ?? "",
      salaryMax: v.salaryMax?.toString() ?? "",
      salaryNegotiable: !v.salaryMin && !v.salaryMax,
      status: v.status === "closed" ? "open" : v.status,
    });
    setError("");
    setShowForm(true);

    setTimeout(() => {
      document.getElementById("vacancy-form")?.scrollIntoView({
        behavior: "smooth",
        block: "start",
      });
    }, 50);
  };

  const closeForm = () => {
    setShowForm(false);
    setEditingId(null);
    setForm(EMPTY_FORM);
    setError("");
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.title.trim() || !form.department.trim() || !form.description.trim()) {
      setError("Please fill all required fields");
      return;
    }

    const min = form.salaryMin ? Number(form.salaryMin) : null;
    const max = form.salaryMax ? Number(form.salaryMax) : null;

    if (min !== null && max !== null && max < min) {
      setError("Maximum salary cannot be lower than minimum.");
      return;
    }

    setSubmitting(true);
    setError("");

    const payload = {
      title: form.title.trim(),
      department: form.department.trim(),
      description: form.description.trim(),
      jobType: form.jobType as any,
      location: form.location.trim(),
      requirements: form.requirements
        .split("\n")
        .map((r) => r.trim())
        .filter(Boolean),
      openings: form.openings,
      deadline: form.deadline,
      salaryMin: form.salaryNegotiable ? null : min,
      salaryMax: form.salaryNegotiable ? null : max,
      status: form.status,
    };

    const isEdit = editingId !== null;

    try {
      if (isEdit) {
        await updateVacancy(editingId, payload);
      } else {
        await createVacancy(payload);
      }

      closeForm();

      Swal.fire({
        icon: "success",
        title: isEdit
          ? "Vacancy Updated"
          : form.status === "draft"
          ? "Saved as Draft"
          : "Vacancy Posted!",
        text: isEdit
          ? "Your changes are live."
          : form.status === "draft"
          ? "You can publish it later from the list."
          : "Your job opening is now live.",
        timer: 2000,
        showConfirmButton: false,
        customClass: { popup: "rounded-2xl" },
      });

      load();
    } catch (err: any) {
      setError(err?.message ?? "Failed to save vacancy. Please try again.");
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
    } catch (err: any) {
      Swal.fire({
        icon: "error",
        title: "Oops...",
        text: err?.message ?? "Failed to update status.",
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
    } catch (err: any) {
      Swal.fire({
        icon: "error",
        title: "Cannot delete",
        text: err?.message ?? "Failed to delete vacancy. Try closing it instead.",
        confirmButtonColor: "#513012",
        customClass: { popup: "rounded-2xl" },
      });
    } finally {
      setActionLoading(null);
    }
  };

  const formatDate = (date?: string | null) => {
    if (!date) return "—";
    return new Date(date).toLocaleDateString("en-US", {
      year: "numeric",
      month: "short",
      day: "numeric",
    });
  };

  const isEdit = editingId !== null;

  return (
    <div className="min-h-screen bg-[#FAF9F6] px-4 sm:px-6 py-6 sm:py-8">
      <div className="mx-auto max-w-6xl space-y-6">   {/* ← max-w-6xl for 2-col */}

        {/* ─── Header ─── */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h1 className="text-2xl sm:text-3xl font-bold text-[#513012] flex items-center gap-2">
              <Briefcase className="w-6 h-6 sm:w-7 sm:h-7" />
              Careers
            </h1>
            <p className="text-sm text-gray-500 mt-1">
              Manage your job openings
            </p>
          </div>
          <button
            onClick={() => (showForm ? closeForm() : openCreate())}
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-[#513012] text-white text-sm font-semibold rounded-xl hover:bg-[#3f250e] transition-colors shadow-sm"
          >
            {showForm ? <X className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
            {showForm ? "Cancel" : "Post New Vacancy"}
          </button>
        </div>

        {/* ─── Stats ─── */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
          <StatCard icon={Briefcase} label="Total" value={stats.total} color="#513012" bg="#f4ead9" />
          <StatCard icon={CheckCircle2} label="Open" value={stats.open} color="#16a34a" bg="#f0faf4" />
          <StatCard icon={AlertCircle} label="Closed" value={stats.closed} color="#b45309" bg="#fef9ec" />
          <StatCard icon={Users} label="Total Openings" value={stats.totalOpenings} color="#7c3aed" bg="#f5f3ff" />
        </div>

        {/* ─── Form ─── */}
        {showForm && (
          <div
            id="vacancy-form"
            className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden animate-in slide-in-from-top-4 duration-300 scroll-mt-4"
          >
            <div className="px-5 sm:px-6 py-4 border-b border-gray-100 bg-gradient-to-r from-[#513012] to-[#3f250e]">
              <h2 className="font-bold text-white flex items-center gap-2">
                {isEdit ? <Pencil className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
                {isEdit ? "Edit Vacancy" : "Post New Vacancy"}
              </h2>
              <p className="text-xs text-white/70 mt-0.5">
                {isEdit
                  ? "Update the details and save your changes"
                  : "Fill in the details below to create a job listing"}
              </p>
            </div>

            <form onSubmit={handleSubmit} className="p-5 sm:p-6 space-y-5">
              <SectionLabel icon={Briefcase} label="Role" />

              <div className="grid sm:grid-cols-2 gap-4">
                <FormField label="Job Title" required>
                  <input
                    type="text"
                    value={form.title}
                    onChange={(e) => setForm({ ...form, title: e.target.value })}
                    placeholder="e.g. Head Chef"
                    className={inputCls}
                    required
                  />
                </FormField>

                <FormField label="Department" required>
                  <input
                    type="text"
                    value={form.department}
                    onChange={(e) => setForm({ ...form, department: e.target.value })}
                    placeholder="e.g. Kitchen, Front of House"
                    className={inputCls}
                    required
                  />
                </FormField>
              </div>

              <FormField label="Description" required>
                <textarea
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                  placeholder="Describe the role, responsibilities, and what you're looking for..."
                  rows={4}
                  className={`${inputCls} resize-none`}
                  required
                />
              </FormField>

              <FormField label="Requirements (one per line)">
                <textarea
                  value={form.requirements}
                  onChange={(e) => setForm({ ...form, requirements: e.target.value })}
                  placeholder={"3+ years experience\nNepali & Indian cuisine\nTeam leadership"}
                  rows={3}
                  className={`${inputCls} resize-none font-mono text-xs`}
                />
              </FormField>

              <SectionLabel icon={Clock} label="Details" />

              <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <FormField label="Job Type">
                  <select
                    value={form.jobType}
                    onChange={(e) => setForm({ ...form, jobType: e.target.value })}
                    className={`${inputCls} bg-white`}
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
                    className={inputCls}
                  />
                </FormField>

                <FormField label="Openings">
                  <input
                    type="number"
                    min={1}
                    value={form.openings}
                    onChange={(e) => setForm({ ...form, openings: parseInt(e.target.value) || 1 })}
                    className={inputCls}
                  />
                </FormField>

                <FormField label="Deadline">
                  <input
                    type="date"
                    value={form.deadline}
                    onChange={(e) => setForm({ ...form, deadline: e.target.value })}
                    className={inputCls}
                  />
                </FormField>
              </div>

              <div className="flex items-center justify-between">
                <SectionLabel icon={Wallet} label="Salary (Rs. per month)" />
                <label className="flex items-center gap-2 text-xs font-medium text-gray-600 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={form.salaryNegotiable}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        salaryNegotiable: e.target.checked,
                        salaryMin: e.target.checked ? "" : form.salaryMin,
                        salaryMax: e.target.checked ? "" : form.salaryMax,
                      })
                    }
                    className="w-4 h-4 rounded border-gray-300 text-[#513012] focus:ring-[#513012]/30"
                  />
                  Negotiable / don't show
                </label>
              </div>

              <div className="grid sm:grid-cols-2 gap-4">
                <FormField label="Minimum">
                  <input
                    type="number"
                    min={0}
                    disabled={form.salaryNegotiable}
                    value={form.salaryMin}
                    onChange={(e) => setForm({ ...form, salaryMin: e.target.value })}
                    placeholder="e.g. 20000"
                    className={`${inputCls} disabled:bg-gray-50 disabled:text-gray-400 disabled:cursor-not-allowed`}
                  />
                </FormField>
                <FormField label="Maximum">
                  <input
                    type="number"
                    min={0}
                    disabled={form.salaryNegotiable}
                    value={form.salaryMax}
                    onChange={(e) => setForm({ ...form, salaryMax: e.target.value })}
                    placeholder="e.g. 35000"
                    className={`${inputCls} disabled:bg-gray-50 disabled:text-gray-400 disabled:cursor-not-allowed`}
                  />
                </FormField>
              </div>

              {form.salaryNegotiable && (
                <p className="text-xs text-gray-400 flex items-center gap-1.5 -mt-2">
                  <BadgePercent className="w-3.5 h-3.5" />
                  Salary will show as "Negotiable" on the public listing.
                </p>
              )}

              <SectionLabel icon={CheckCircle2} label="Publish" />

              <div className="grid sm:grid-cols-2 gap-4">
                <FormField label="Status">
                  <select
                    value={form.status}
                    onChange={(e) =>
                      setForm({ ...form, status: e.target.value as "draft" | "open" })
                    }
                    className={`${inputCls} bg-white`}
                  >
                    <option value="open">Open — publish now</option>
                    <option value="draft">Draft — save without publishing</option>
                  </select>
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

              <div className="flex flex-col-reverse sm:flex-row justify-end gap-2 pt-3 border-t border-gray-100">
                <button
                  type="button"
                  onClick={closeForm}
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
                    <><Loader2 className="w-4 h-4 animate-spin" /> {isEdit ? "Saving..." : "Posting..."}</>
                  ) : isEdit ? (
                    <><Check className="w-4 h-4" /> Save Changes</>
                  ) : form.status === "draft" ? (
                    <><FileText className="w-4 h-4" /> Save as Draft</>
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

            <div className="flex gap-2 overflow-x-auto">
              {(["all", "draft", "open", "closed"] as const).map((s) => {
                const count =
                  s === "all"
                    ? items.length
                    : s === "draft"
                    ? stats.draft
                    : s === "open"
                    ? stats.open
                    : stats.closed;
                return (
                  <button
                    key={s}
                    onClick={() => setStatusFilter(s)}
                    className={`px-4 py-2.5 rounded-xl text-sm font-medium transition-all whitespace-nowrap capitalize ${
                      statusFilter === s
                        ? "bg-[#513012] text-white shadow-sm"
                        : "bg-white text-gray-600 border border-gray-200 hover:bg-gray-50"
                    }`}
                  >
                    {s} ({count})
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* ─── Results count ─── ← ADDED */}
        {!loading && filtered.length > 0 && (
          <div className="flex items-center justify-between text-sm text-gray-600">
            <p>
              Showing{" "}
              <span className="font-bold text-[#513012]">
                {startIdx + 1}–{Math.min(startIdx + ITEMS_PER_PAGE, filtered.length)}
              </span>{" "}
              of{" "}
              <span className="font-bold text-[#513012]">{filtered.length}</span>{" "}
              {filtered.length === 1 ? "vacancy" : "vacancies"}
            </p>
            {totalPages > 1 && (
              <p className="text-xs text-gray-400 hidden sm:block">
                Page {currentPage} of {totalPages}
              </p>
            )}
          </div>
        )}

        {/* ─── Vacancy List ─── */}
        {loading ? (
          <div className="grid gap-4 sm:grid-cols-2">
            {[1, 2, 3, 4].map((i) => (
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
                onClick={openCreate}
                className="inline-flex items-center gap-2 px-4 py-2.5 bg-[#513012] text-white text-sm font-semibold rounded-xl hover:bg-[#3f250e] transition-colors"
              >
                <Plus className="w-4 h-4" />
                Post First Vacancy
              </button>
            )}
          </div>
        ) : (
          <>
            {/* 2-column grid */}
            <div className="grid gap-4 sm:grid-cols-2">
              {paginated.map((v) => (
                <VacancyCard
                  key={v.id}
                  vacancy={v}
                  onToggleStatus={handleToggleStatus}
                  onEdit={openEdit}
                  onDelete={handleDelete}
                  isLoading={actionLoading === v.id}
                  formatDate={formatDate}
                />
              ))}
            </div>

            {/* Pagination */}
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

// ─── Shared input class ───
const inputCls =
  "w-full px-3 py-2.5 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-[#513012]/20 focus:border-[#513012]/40 transition-all";

// ─── Section Label ───
function SectionLabel({ icon: Icon, label }: { icon: any; label: string }) {
  return (
    <div className="flex items-center gap-2 pt-1">
      <span className="w-6 h-6 rounded-lg bg-[#513012]/8 flex items-center justify-center">
        <Icon className="w-3.5 h-3.5 text-[#513012]" />
      </span>
      <span className="text-xs font-bold uppercase tracking-wider text-gray-500">
        {label}
      </span>
      <div className="flex-1 h-px bg-gray-100" />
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
function FormField({
  label,
  required,
  children,
}: {
  label: string;
  required?: boolean;
  children: React.ReactNode;
}) {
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
  vacancy,
  onToggleStatus,
  onEdit,
  onDelete,
  isLoading,
  formatDate,
}: {
  vacancy: Vacancy;
  onToggleStatus: (v: Vacancy) => void;
  onEdit: (v: Vacancy) => void;
  onDelete: (v: Vacancy) => void;
  isLoading: boolean;
  formatDate: (d?: string | null) => string;
}) {
  const isOpen = vacancy.status === "open";
  const isDraft = vacancy.status === "draft";

  const badgeCls = isOpen
    ? "bg-green-100 text-green-700"
    : isDraft
    ? "bg-blue-100 text-blue-700"
    : "bg-gray-100 text-gray-500";

  const badgeLabel = isOpen ? "Open" : isDraft ? "Draft" : "Closed";

  const salaryText =
    vacancy.salaryRange && vacancy.salaryRange.length > 0
      ? vacancy.salaryRange
      : vacancy.salaryMin || vacancy.salaryMax
      ? `Rs. ${vacancy.salaryMin?.toLocaleString() ?? "—"} – ${
          vacancy.salaryMax?.toLocaleString() ?? "—"
        }`
      : "Negotiable";

  return (
    <div
      className={`bg-white rounded-2xl border transition-all hover:shadow-md overflow-hidden flex flex-col h-full ${
        isOpen ? "border-gray-100" : "border-gray-200 opacity-90"
      }`}
    >
      <div className="p-5 flex flex-col h-full">
        <div className="flex items-start justify-between gap-4 mb-3">
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 flex-wrap mb-1">
              <h3 className="font-bold text-gray-900 text-base sm:text-lg truncate">
                {vacancy.title}
              </h3>
              <span className={`text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full shrink-0 ${badgeCls}`}>
                {badgeLabel}
              </span>
            </div>
            <p className="text-sm text-gray-500 flex items-center gap-1.5">
              <Building2 className="w-3.5 h-3.5" />
              {vacancy.department}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs text-gray-500 mb-4">
          <MetaChip icon={MapPin} label={vacancy.location || "—"} />
          <MetaChip icon={Clock} label={vacancy.jobType || "full-time"} />
          <MetaChip
            icon={Users}
            label={`${vacancy.openings || 1} opening${(vacancy.openings || 1) > 1 ? "s" : ""}`}
          />
          <MetaChip
            icon={Calendar}
            label={`Deadline: ${vacancy.deadline ? formatDate(vacancy.deadline) : "—"}`}
          />
          <MetaChip icon={Wallet} label={salaryText} />
        </div>

        {vacancy.description && (
          <p className="text-sm text-gray-600 line-clamp-2 mb-4">
            {vacancy.description}
          </p>
        )}

        {vacancy.requirements && vacancy.requirements.length > 0 && (
          <ul className="mb-4 space-y-0.5">
            {vacancy.requirements.slice(0, 2).map((r) => (
              <li key={r} className="text-xs text-gray-500 flex items-start gap-1.5">
                <CheckCircle2 className="w-3 h-3 mt-0.5 text-green-500 shrink-0" />
                <span className="line-clamp-1">{r}</span>
              </li>
            ))}
            {vacancy.requirements.length > 2 && (
              <li className="text-xs text-gray-400 pl-[18px]">
                +{vacancy.requirements.length - 2} more
              </li>
            )}
          </ul>
        )}

        {/* Actions pinned to bottom */}
        <div className="mt-auto flex flex-wrap gap-2 pt-3 border-t border-gray-100">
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
            {isOpen ? "Close" : "Reopen"}
          </button>

          <button
            onClick={() => onEdit(vacancy)}
            disabled={isLoading}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-gray-700 bg-gray-100 rounded-xl hover:bg-gray-200 transition-colors disabled:opacity-50"
          >
            <Pencil className="w-3.5 h-3.5" />
            Edit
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

// ─── Pagination ─── ← ADDED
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
        {[1, 2, 3, 4].map((i) => (
          <div key={i} className="h-6 bg-gray-100 rounded-lg w-20" />
        ))}
      </div>
      <div className="h-3 bg-gray-100 rounded w-full mb-2" />
      <div className="h-3 bg-gray-100 rounded w-2/3" />
    </div>
  );
}