"use client";

import { useState, useEffect, useCallback } from "react";
import { apiFetch } from "@/lib/api";
import { useMarkNotificationsRead } from '@/hooks/useMarkNotificationsRead';
import { Skeleton } from '@/components/ui/skeleton'
import Swal from 'sweetalert2';

const Toast = Swal.mixin({
  toast: true,
  position: 'top-end',
  showConfirmButton: false,
  timer: 2500,
  timerProgressBar: true,
  didOpen: (t) => {
    t.addEventListener('mouseenter', Swal.stopTimer);
    t.addEventListener('mouseleave', Swal.resumeTimer);
  },
});
type Status = "pending" | "approved" | "rejected";

interface Application {
  id: number;
  created_on: string;
  updated_on: string;
  status: Status;
  is_checked: boolean;
  admin_note: string;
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

interface PaginatedResponse {
  count: number;
  next: string | null;
  previous: string | null;
  results: Application[];
}

const STATUS_OPTIONS: Status[] = ["pending", "approved", "rejected"];

const STATUS_STYLES: Record<Status, { badge: string; label: string }> = {
  pending: {
    badge: "bg-primary text-white border border-accent",
    label: "Pending",
  },
  approved: {
    badge: "bg-green-50 text-green-800 border border-green-200",
    label: "Approved",
  },
  rejected: {
    badge: "bg-red-50 text-red-800 border border-red-200",
    label: "Rejected",
  },
};

// Mobile Card Component
function ApplicationMobileCard({ 
  app, 
  index, 
  page, 
  pageSize, 
  onView, 
  onDelete 
}: { 
  app: Application; 
  index: number; 
  page: number; 
  pageSize: number; 
  onView: (app: Application) => void; 
  onDelete: (id: number) => void; 
}) {
  return (
    <div className="bg-white rounded-xl border border-gray-200 p-4 mb-3 shadow-sm hover:shadow-md transition-shadow">
      <div className="flex items-start justify-between mb-2">
        <div className="flex-1 min-w-0">
          <h3 className="font-semibold text-sm text-gray-900 truncate">{app.restaurant_name}</h3>
          <p className="text-xs text-gray-500">{app.cuisine_type}</p>
        </div>
        <span
          className={`inline-block px-2.5 py-0.5 rounded-full text-xs font-medium shrink-0 ${STATUS_STYLES[app.status]?.badge}`}
        >
          {STATUS_STYLES[app.status]?.label ?? app.status}
        </span>
      </div>

      <div className="grid grid-cols-2 gap-2 text-xs mb-2">
        <div>
          <span className="text-gray-500">Owner:</span>
          <span className="ml-1 text-gray-700">{app.owner_name}</span>
        </div>
        <div>
          <span className="text-gray-500">Phone:</span>
          <span className="ml-1 text-gray-700">{app.phone}</span>
        </div>
        <div className="col-span-2">
          <span className="text-gray-500">Location:</span>
          <span className="ml-1 text-gray-700">{app.city}{app.area ? `, ${app.area}` : ''}</span>
        </div>
        <div className="col-span-2">
          <span className="text-gray-500">Submitted:</span>
          <span className="ml-1 text-gray-700">{new Date(app.created_on).toLocaleDateString()}</span>
        </div>
      </div>

      <div className="flex gap-2 mt-2 pt-2 border-t border-gray-100">
        <button
          onClick={() => onView(app)}
          className="flex-1 px-3 py-1.5 text-xs text-primary border border-accent rounded-lg hover:bg-[#fdf5ec] transition"
        >
          View Details
        </button>
        <button
          onClick={() => onDelete(app.id)}
          className="flex-1 px-3 py-1.5 text-xs text-red-600 border border-red-200 rounded-lg hover:bg-red-50 transition"
        >
          Delete
        </button>
      </div>
    </div>
  );
}

const DetailModal = ({
  app,
  onClose,
  onStatusChange,
}: {
  app: Application;
  onClose: () => void;
  onStatusChange: (id: number, status: Status, note: string) => Promise<void>;
}) => {
  const [status, setStatus] = useState<Status>(app.status);
  const [adminNote, setAdminNote] = useState(app.admin_note || "");
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);

  const handleSave = async () => {
    setSaving(true);
    await onStatusChange(app.id, status, adminNote);
    setSaving(false);
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  };

  const inputClass =
    "w-full px-3 py-2 text-sm border border-accent rounded-lg bg-white text-primary placeholder:text-primary focus:outline-none focus:border-primary transition";

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-primary/40 px-2 sm:px-4"
      onClick={(e) => e.target === e.currentTarget && onClose()}
    >
      <div className="bg-[#faf8f5] rounded-2xl border border-accent w-full max-w-2xl max-h-[90vh] overflow-y-auto shadow-xl">
        {/* Header */}
        <div className="flex items-center justify-between px-4 sm:px-6 py-3 sm:py-4 border-b border-accent sticky top-0 bg-[#faf8f5] z-10">
          <div className="min-w-0">
            <h2 className="text-base sm:text-lg font-semibold text-primary truncate">{app.restaurant_name}</h2>
            <p className="text-xs text-primary">Application #{app.id}</p>
          </div>
          <button
            onClick={onClose}
            className="text-primary hover:text-primary transition text-xl leading-none shrink-0 ml-2"
          >
            ✕
          </button>
        </div>

        <div className="p-4 sm:p-6 space-y-4 sm:space-y-5">
          {/* Restaurant Info */}
          <Section title="Restaurant details">
            <InfoGrid>
              <InfoItem label="Cuisine" value={app.cuisine_type} />
              <InfoItem label="City" value={app.city} />
              <InfoItem label="Area" value={app.area} />
              <InfoItem label="Full address" value={app.full_address || "—"} />
            </InfoGrid>
            {app.description && (
              <p className="text-sm text-primary mt-2 pt-2 border-t border-accent">
                {app.description}
              </p>
            )}
          </Section>

          {/* Owner Info */}
          <Section title="Owner / contact">
            <InfoGrid>
              <InfoItem label="Owner" value={app.owner_name} />
              <InfoItem label="Phone" value={app.phone} />
              <InfoItem label="Email" value={app.email} />
              <InfoItem label="WhatsApp" value={app.whatsapp || "—"} />
            </InfoGrid>
          </Section>

          {/* Admin Controls */}
          <Section title="Admin action">
            <div className="grid grid-cols-1 gap-4">
              <div className="flex flex-col gap-1.5">
                <label className="text-xs font-medium text-primary">Status</label>
                <select
                  value={status}
                  onChange={(e) => setStatus(e.target.value as Status)}
                  className={inputClass}
                >
                  {STATUS_OPTIONS.map((s) => (
                    <option key={s} value={s}>
                      {STATUS_STYLES[s].label}
                    </option>
                  ))}
                </select>
              </div>
              <div className="flex flex-col gap-1.5">
                <label className="text-xs font-medium text-primary">Admin note</label>
                <textarea
                  value={adminNote}
                  onChange={(e) => setAdminNote(e.target.value)}
                  placeholder="Optional note for internal reference…"
                  rows={2}
                  className={inputClass}
                />
              </div>
            </div>
            <div className="flex justify-end pt-1">
              <button
                onClick={handleSave}
                disabled={saving}
                className="px-5 py-2 text-sm bg-primary text-white rounded-lg hover:bg-[#7a4b2a] disabled:opacity-60 transition"
              >
                {saved ? "Saved ✓" : saving ? "Saving…" : "Save changes"}
              </button>
            </div>
          </Section>

          {/* Meta */}
          <div className="text-xs text-primary pt-1 border-t border-accent">
            Submitted {new Date(app.created_on).toLocaleString()} · Last updated{" "}
            {new Date(app.updated_on).toLocaleString()}
          </div>
        </div>
      </div>
    </div>
  );
};

const RestaurantApplications = () => {
  // Mark registration/application notifications as read when visiting this page
  useMarkNotificationsRead([
    'new_registration', 'registration_approved', 'registration_rejected',
    'restaurant_created', 'enterprise_inquiry',
  ]);

  const [applications, setApplications] = useState<Application[]>([]);
  const [count, setCount] = useState(0);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [search, setSearch] = useState("");
  const [searchInput, setSearchInput] = useState("");
  const [statusFilter, setStatusFilter] = useState<Status | "">("");
  const [ordering, setOrdering] = useState<string>("-created_on");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedApp, setSelectedApp] = useState<Application | null>(null);

  const totalPages = Math.ceil(count / pageSize);

  const fetchApplications = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams();
      params.set("page", String(page));
      params.set("page_size", String(pageSize));
      if (search) params.set("search", search);
      if (ordering) params.set("ordering", ordering);
      if (statusFilter) params.set("status", statusFilter);

      const res = await apiFetch(`/api/v1/admin/register-restaurant/?${params.toString()}`);
      if (!res.ok) throw new Error("Failed to fetch applications.");
      const data: PaginatedResponse = await res.json();
      setApplications(data.results);
      setCount(data.count);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "An unexpected error occurred.");
    } finally {
      setLoading(false);
    }
  }, [page, pageSize, search, ordering, statusFilter]);

  useEffect(() => {
    fetchApplications();
  }, [fetchApplications]);

  const handleStatusChange = async (id: number, status: Status, admin_note: string) => {
    const res = await apiFetch(`/api/v1/admin/register-restaurant/${id}/`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status, admin_note, is_checked: true }),
    });
    if (!res.ok) throw new Error("Failed to update status.");
    const updated: Application = await res.json();
    setApplications((prev) => prev.map((a) => (a.id === id ? updated : a)));
    if (selectedApp?.id === id) setSelectedApp(updated);
  };

  function getPageNumbers(current: number, total: number): (number | "…")[] {
    if (total <= 7) return Array.from({ length: total }, (_, i) => i + 1);
    if (current <= 4) return [1, 2, 3, 4, 5, "…", total];
    if (current >= total - 3) return [1, "…", total - 4, total - 3, total - 2, total - 1, total];
    return [1, "…", current - 1, current, current + 1, "…", total];
  }

 const handleDelete = async (id: number) => {
  const result = await Swal.fire({
    title: 'Delete this application?',
    text: 'This action cannot be undone.',
    icon: 'warning',
    showCancelButton: true,
    confirmButtonText: 'Yes, delete',
    cancelButtonText: 'Cancel',
    confirmButtonColor: '#dc2626',
    cancelButtonColor: '#6b7280',
  });

  if (!result.isConfirmed) return;

  try {
    await apiFetch(`/api/v1/admin/register-restaurant/${id}/`, { method: "DELETE" });
    setApplications((prev) => prev.filter((a) => a.id !== id));
    setCount((c) => c - 1);
    if (selectedApp?.id === id) setSelectedApp(null);
    Toast.fire({ icon: 'success', title: 'Application deleted' });
  } catch (e: any) {
    Toast.fire({ icon: 'error', title: e.message || 'Delete failed' });
  }
};
  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    setSearch(searchInput);
    setPage(1);
  };

  return (
    <div className="min-h-screen w-full bg-[#faf8f5]">
      <div className="max-w-screen-7xl mx-auto px-3 sm:px-4 md:px-6 lg:px-8 py-4 sm:py-6 md:py-10">
        {/* Header */}
        <div className="mb-4 sm:mb-6">
          <h1 className="text-xl sm:text-2xl md:text-3xl font-bold text-primary">Restaurant Applications</h1>
          {loading ? (
            <Skeleton className="h-4 sm:h-5 w-32 sm:w-40 bg-gray-200 mt-1" />
          ) : (
            <p className="text-sm sm:text-base text-primary mt-0.5">
              {count} total application{count !== 1 ? "s" : ""}
            </p>
          )}
        </div>

        {/* Filters */}
        <div className="bg-white border border-accent rounded-xl p-3 sm:p-4 mb-4 sm:mb-6">
          <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-end">
            {/* Search */}
            <form onSubmit={handleSearch} className="flex gap-2 flex-1 min-w-0">
              <input
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="Search by name, city, owner…"
                className="flex-1 min-w-0 px-3 py-2 text-sm border border-accent rounded-lg bg-white text-primary placeholder:text-primary focus:outline-none focus:border-primary transition"
              />
              <button
                type="submit"
                className="px-4 py-2 text-sm bg-primary text-white rounded-lg hover:bg-[#7a4b2a] transition shrink-0"
              >
                Search
              </button>
              {search && (
                <button
                  type="button"
                  onClick={() => { setSearch(""); setSearchInput(""); setPage(1); }}
                  className="px-3 py-2 text-sm text-primary border border-accent rounded-lg hover:bg-[#fdf5ec] transition shrink-0"
                >
                  Clear
                </button>
              )}
            </form>

            {/* Ordering */}
            <div className="flex flex-col gap-1 sm:min-w-[160px]">
              <label className="text-xs font-medium text-primary">Sort by</label>
              <select
                value={ordering}
                onChange={(e) => { setOrdering(e.target.value); setPage(1); }}
                className="px-3 py-2 text-sm border border-accent rounded-lg bg-white text-primary focus:outline-none focus:border-primary transition"
              >
                <option value="-created_on">Newest first</option>
                <option value="created_on">Oldest first</option>
                <option value="restaurant_name">Name A–Z</option>
                <option value="-restaurant_name">Name Z–A</option>
                <option value="status">Status</option>
              </select>
            </div>
          </div>
        </div>

        {/* Table / Cards */}
        <div className="bg-white border border-accent rounded-xl overflow-hidden">
          {loading ? (
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-accent bg-[#fdf5ec]">
                    {['S.N.', 'Restaurant', 'Owner', 'Location', 'Status', 'Submitted', ''].map((h, i) => (
                      <th key={i} className="text-left px-4 py-3 text-xs font-semibold uppercase tracking-wider text-primary">
                        <Skeleton className="h-3 w-12 sm:w-16 bg-gray-200" />
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-accent">
                  {[...Array(5)].map((_, i) => (
                    <tr key={i} className="hover:bg-[#fdf5ec] transition cursor-pointer">
                      <td className="px-4 py-3">
                        <Skeleton className="h-4 w-6 sm:w-8 bg-gray-200" />
                      </td>
                      <td className="px-4 py-3">
                        <Skeleton className="h-4 w-24 sm:w-32 bg-gray-200" />
                        <Skeleton className="h-3 w-16 sm:w-24 mt-1 bg-gray-200" />
                      </td>
                      <td className="px-4 py-3 hidden md:table-cell">
                        <Skeleton className="h-4 w-20 sm:w-28 bg-gray-200" />
                        <Skeleton className="h-3 w-16 sm:w-20 mt-1 bg-gray-200" />
                      </td>
                      <td className="px-4 py-3 hidden lg:table-cell">
                        <Skeleton className="h-4 w-20 sm:w-24 bg-gray-200" />
                      </td>
                      <td className="px-4 py-3">
                        <Skeleton className="h-6 w-16 sm:w-20 rounded-full bg-gray-200" />
                      </td>
                      <td className="px-4 py-3 hidden md:table-cell">
                        <Skeleton className="h-3 w-20 sm:w-24 bg-gray-200" />
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="flex items-center justify-end gap-2">
                          <Skeleton className="h-8 w-14 sm:w-16 bg-gray-200" />
                          <Skeleton className="h-8 w-14 sm:w-16 bg-gray-200" />
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : error ? (
            <div className="flex items-center justify-center py-16 sm:py-20 text-red-600 text-sm">
              {error}
            </div>
          ) : applications.length === 0 ? (
            <div className="flex items-center justify-center py-16 sm:py-20 text-primary text-sm">
              No applications found.
            </div>
          ) : (
            <>
              {/* Desktop Table */}
              <div className="hidden md:block overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-accent bg-[#fdf5ec]">
                      <th className="text-left px-4 py-3 text-xs font-semibold uppercase tracking-wider text-primary">S.N.</th>
                      <th className="text-left px-4 py-3 text-xs font-semibold uppercase tracking-wider text-primary">Restaurant</th>
                      <th className="text-left px-4 py-3 text-xs font-semibold uppercase tracking-wider text-primary hidden md:table-cell">Owner</th>
                      <th className="text-left px-4 py-3 text-xs font-semibold uppercase tracking-wider text-primary hidden lg:table-cell">Location</th>
                      <th className="text-left px-4 py-3 text-xs font-semibold uppercase tracking-wider text-primary">Status</th>
                      <th className="text-left px-4 py-3 text-xs font-semibold uppercase tracking-wider text-primary hidden md:table-cell">Submitted</th>
                      <th className="px-4 py-3" />
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-accent">
                    {applications.map((app, index) => (
                      <tr
                        key={app.id}
                        className="hover:bg-[#fdf5ec] transition cursor-pointer"
                        onClick={() => setSelectedApp(app)}
                      >
                        <td className="px-4 py-3 text-primary font-mono text-xs">
                          {(page - 1) * pageSize + index + 1}
                        </td>
                        <td className="px-4 py-3">
                          <p className="font-medium text-primary text-sm">{app.restaurant_name}</p>
                          <p className="text-xs text-primary">{app.cuisine_type}</p>
                        </td>
                        <td className="px-4 py-3 text-primary hidden md:table-cell">
                          <p className="text-sm">{app.owner_name}</p>
                          <p className="text-xs text-primary">{app.phone}</p>
                        </td>
                        <td className="px-4 py-3 text-primary hidden lg:table-cell text-sm">
                          {app.city}{app.area ? `, ${app.area}` : ""}
                        </td>
                        <td className="px-4 py-3">
                          <span
                            className={`inline-block px-2.5 py-0.5 rounded-full text-xs font-medium ${STATUS_STYLES[app.status]?.badge}`}
                            onClick={(e) => e.stopPropagation()}
                          >
                            {STATUS_STYLES[app.status]?.label ?? app.status}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-xs text-primary hidden md:table-cell">
                          {new Date(app.created_on).toLocaleDateString()}
                        </td>
                        <td
                          className="px-4 py-3 text-right"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <div className="flex items-center justify-end gap-2">
                            <button
                              onClick={() => setSelectedApp(app)}
                              className="px-3 py-1.5 text-xs text-primary border border-accent rounded-lg hover:bg-[#fdf5ec] transition"
                            >
                              View
                            </button>
                            <button
                              onClick={() => handleDelete(app.id)}
                              className="px-3 py-1.5 text-xs text-red-600 border border-red-200 rounded-lg hover:bg-red-50 transition"
                            >
                              Delete
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Mobile Cards */}
              <div className="md:hidden p-3">
                {applications.map((app, index) => (
                  <ApplicationMobileCard
                    key={app.id}
                    app={app}
                    index={index}
                    page={page}
                    pageSize={pageSize}
                    onView={setSelectedApp}
                    onDelete={handleDelete}
                  />
                ))}
              </div>
            </>
          )}
        </div>

        {/* Pagination */}
        {totalPages > 1 && (
          <div className="flex flex-col sm:flex-row items-center justify-between gap-3 mt-4">
            <p className="text-xs text-primary order-2 sm:order-1">
              Page {page} of {totalPages} · {count} result{count !== 1 ? "s" : ""}
            </p>
            <div className="flex items-center gap-1 order-1 sm:order-2">
              <button
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                disabled={page === 1}
                className="px-3 py-1.5 text-xs text-primary border border-accent rounded-lg hover:bg-[#fdf5ec] disabled:opacity-40 transition"
              >
                ←
              </button>

              <div className="flex items-center gap-0.5">
                {getPageNumbers(page, totalPages).map((p, i) =>
                  p === "…" ? (
                    <span key={`ellipsis-${i}`} className="px-1.5 text-xs text-primary select-none">
                      …
                    </span>
                  ) : (
                    <button
                      key={p}
                      onClick={() => setPage(Number(p))}
                      className={`min-w-7 sm:min-w-8 px-1.5 sm:px-2 py-1.5 text-xs rounded-lg border transition ${
                        p === page
                          ? "bg-primary text-white border-primary font-medium"
                          : "text-primary border-accent hover:bg-[#fdf5ec]"
                      }`}
                    >
                      {p}
                    </button>
                  )
                )}
              </div>

              <button
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                disabled={page === totalPages}
                className="px-3 py-1.5 text-xs text-primary border border-accent rounded-lg hover:bg-[#fdf5ec] disabled:opacity-40 transition"
              >
                →
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Detail modal */}
      {selectedApp && (
        <DetailModal
          app={selectedApp}
          onClose={() => setSelectedApp(null)}
          onStatusChange={handleStatusChange}
        />
      )}
    </div>
  );
};

const Section = ({ title, children }: { title: string; children: React.ReactNode }) => (
  <div className="bg-white border border-accent rounded-xl p-4 sm:p-5">
    <h3 className="text-xs font-semibold uppercase tracking-wider text-primary mb-3 pb-3 border-b border-accent">
      {title}
    </h3>
    <div className="space-y-3">{children}</div>
  </div>
);

const InfoGrid = ({ children }: { children: React.ReactNode }) => (
  <div className="grid grid-cols-2 gap-x-4 gap-y-2">{children}</div>
);

const InfoItem = ({ label, value }: { label: string; value: string }) => (
  <div className="min-w-0">
    <p className="text-xs text-primary">{label}</p>
    <p className="text-sm text-primary font-medium truncate">{value}</p>
  </div>
);

export default RestaurantApplications;