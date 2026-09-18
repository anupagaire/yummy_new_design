"use client";

import { useState, useEffect, useCallback, Suspense } from "react";
import { useSearchParams } from "next/navigation";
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
type Status = "pending" | "resolved" | "rejected";

interface ContactMessage {
  id: number;
  created_on: string;
  updated_on: string;
  name: string;
  email: string;
  phone: string;
  subject: string;
  message: string;
  status: Status;
  is_checked: boolean;
  admin_note: string;
}

interface PaginatedResponse {
  count: number;
  next: string | null;
  previous: string | null;
  results: ContactMessage[];
}

const STATUS_OPTIONS: Status[] = ["pending", "resolved", "rejected"];

const STATUS_STYLES: Record<Status, string> = {
  pending: "bg-accent text-white border border-accent",
  resolved: "bg-green-50 text-green-800 border border-green-200",
  rejected: "bg-red-50 text-red-800 border border-red-200",
};

// Mobile Card Component
function MessageMobileCard({ 
  msg, 
  onView, 
  onDelete,
  highlightId 
}: { 
  msg: ContactMessage; 
  onView: (msg: ContactMessage) => void; 
  onDelete: (id: number) => void;
  highlightId: string | null;
}) {
  const isHighlighted = highlightId === String(msg.id);

  return (
    <div 
      className={`bg-white rounded-xl border border-gray-200 p-4 mb-3 shadow-sm hover:shadow-md transition-shadow ${
        isHighlighted ? 'ring-2 ring-[#513012]' : ''
      } ${!msg.is_checked ? 'bg-[#fffbf5]' : ''}`}
      onClick={() => onView(msg)}
    >
      <div className="flex items-start justify-between mb-2">
        <div className="flex items-center gap-2 min-w-0">
          {!msg.is_checked && (
            <span className="w-1.5 h-1.5 rounded-full bg-[#513012] shrink-0" />
          )}
          <div className="min-w-0">
            <h3 className="font-semibold text-sm text-gray-900 truncate">{msg.name}</h3>
            <p className="text-xs text-gray-500 truncate">{msg.email}</p>
          </div>
        </div>
        <span className={`inline-block px-2.5 py-0.5 rounded-full text-xs font-medium shrink-0 ${STATUS_STYLES[msg.status] ?? ""}`}>
          {msg.status.charAt(0).toUpperCase() + msg.status.slice(1)}
        </span>
      </div>

      <div className="mb-2">
        <p className="text-xs font-medium text-gray-700 truncate">{msg.subject}</p>
        <p className="text-xs text-gray-500 truncate">{msg.message}</p>
      </div>

      <div className="flex items-center justify-between text-[10px] text-gray-400 mb-2">
        <span>#{msg.id}</span>
        <span>{new Date(msg.created_on).toLocaleDateString()}</span>
      </div>

      <div className="flex gap-2 pt-2 border-t border-gray-100">
        <button
          onClick={() => onView(msg)}
          className="flex-1 px-3 py-1.5 text-xs text-primary border border-accent rounded-lg hover:bg-[#fdf5ec] transition"
        >
          View Details
        </button>
        <button
          onClick={() => onDelete(msg.id)}
          className="flex-1 px-3 py-1.5 text-xs text-red-600 border border-red-200 rounded-lg hover:bg-red-50 transition"
        >
          Delete
        </button>
      </div>
    </div>
  );
}

const DetailModal = ({
  msg,
  onClose,
  onUpdate,
}: {
  msg: ContactMessage;
  onClose: () => void;
  onUpdate: (updated: ContactMessage) => void;
}) => {
  const [status, setStatus] = useState<Status>(msg.status);
  const [adminNote, setAdminNote] = useState(msg.admin_note || "");
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const inputClass =
    "w-full px-3 py-2 text-sm border border-accent rounded-lg bg-white text-primary placeholder:text-primary focus:outline-none focus:border-primary transition";

  const handleSave = async () => {
    setSaving(true);
    setError(null);
    try {
      const res = await apiFetch(`/api/v1/admin/contact/${msg.id}/`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status, admin_note: adminNote, is_checked: true }),
      });
      if (!res.ok) throw new Error("Failed to update.");
      const updated: ContactMessage = await res.json();
      onUpdate(updated);
      setSaved(true);
      setTimeout(() => setSaved(false), 2000);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Update failed.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-primary/40 px-2 sm:px-4"
      onClick={(e) => e.target === e.currentTarget && onClose()}
    >
      <div className="bg-[#faf8f5] rounded-2xl border border-accent w-full max-w-xl max-h-[90vh] overflow-y-auto shadow-xl">
        {/* Header */}
        <div className="flex items-start justify-between px-4 sm:px-6 py-3 sm:py-4 border-b border-accent sticky top-0 bg-[#faf8f5] z-10">
          <div className="flex-1 pr-3 sm:pr-4 min-w-0">
            <h2 className="text-sm sm:text-base font-semibold text-primary leading-snug truncate">{msg.subject}</h2>
            <p className="text-xs text-primary mt-0.5">Message #{msg.id}</p>
          </div>
          <button onClick={onClose} className="text-primary hover:text-primary transition text-xl leading-none mt-0.5 shrink-0">
            ✕
          </button>
        </div>

        <div className="p-4 sm:p-6 space-y-4 sm:space-y-5">
          {/* Sender Info */}
          <div className="bg-white border border-accent rounded-xl p-4 sm:p-5">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-primary mb-3 pb-3 border-b border-accent">
              Sender details
            </h3>
            <div className="grid grid-cols-2 gap-x-4 gap-y-3">
              <div>
                <p className="text-xs text-primary">Name</p>
                <p className="text-sm font-medium text-primary truncate">{msg.name}</p>
              </div>
              <div>
                <p className="text-xs text-primary">Email</p>
                <a href={`mailto:${msg.email}`} className="text-sm font-medium text-primary hover:underline truncate block">
                  {msg.email}
                </a>
              </div>
              <div>
                <p className="text-xs text-primary">Phone</p>
                <a href={`tel:${msg.phone}`} className="text-sm font-medium text-primary hover:underline">
                  {msg.phone || "—"}
                </a>
              </div>
              <div>
                <p className="text-xs text-primary">Received</p>
                <p className="text-sm font-medium text-primary">
                  {new Date(msg.created_on).toLocaleDateString("en-US", {
                    day: "numeric", month: "short", year: "numeric",
                  })}
                </p>
              </div>
            </div>
          </div>

          {/* Message */}
          <div className="bg-white border border-accent rounded-xl p-4 sm:p-5">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-primary mb-3 pb-3 border-b border-accent">
              Message
            </h3>
            <p className="text-sm text-primary leading-relaxed whitespace-pre-wrap break-words">{msg.message}</p>
          </div>

          {/* Admin Controls */}
          <div className="bg-white border border-accent rounded-xl p-4 sm:p-5">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-primary mb-3 pb-3 border-b border-accent">
              Admin action
            </h3>
            <div className="space-y-3">
              <div className="flex flex-col gap-1.5">
                <label className="text-xs font-medium text-primary">Status</label>
                <select value={status} onChange={(e) => setStatus(e.target.value as Status)} className={inputClass}>
                  {STATUS_OPTIONS.map((s) => (
                    <option key={s} value={s}>
                      {s.charAt(0).toUpperCase() + s.slice(1)}
                    </option>
                  ))}
                </select>
              </div>
              <div className="flex flex-col gap-1.5">
                <label className="text-xs font-medium text-primary">Admin note</label>
                <textarea
                  value={adminNote}
                  onChange={(e) => setAdminNote(e.target.value)}
                  placeholder="Internal note…"
                  rows={3}
                  className={`${inputClass} resize-none`}
                />
              </div>
              {error && (
                <p className="text-xs text-red-600">{error}</p>
              )}
              <div className="flex justify-end">
                <button
                  onClick={handleSave}
                  disabled={saving}
                  className="px-4 sm:px-5 py-2 text-sm bg-primary text-white rounded-lg hover:bg-[#7a4b2a] disabled:opacity-60 transition"
                >
                  {saved ? "Saved ✓" : saving ? "Saving…" : "Save changes"}
                </button>
              </div>
            </div>
          </div>

          <p className="text-xs text-primary">
            Submitted {new Date(msg.created_on).toLocaleString()} · Updated {new Date(msg.updated_on).toLocaleString()}
          </p>
        </div>
      </div>
    </div>
  );
};

function ContactMessagesContent() {
  const searchParams = useSearchParams();
  const highlightId = searchParams.get("highlight");

  // Mark contact message notifications as read when visiting this page
  useMarkNotificationsRead(['new_contact_message']);

  const [messages, setMessages] = useState<ContactMessage[]>([]);
  const [count, setCount] = useState(0);
  const [page, setPage] = useState(1);
  const pageSize = 10;
  const [search, setSearch] = useState("");
  const [searchInput, setSearchInput] = useState("");
  const [statusFilter, setStatusFilter] = useState<Status | "">("");
  const [ordering, setOrdering] = useState("-created_on");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selected, setSelected] = useState<ContactMessage | null>(null);
  const [highlightLoading, setHighlightLoading] = useState(false);

  const totalPages = Math.ceil(count / pageSize);

  const fetchMessages = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams();
      params.set("page", String(page));
      params.set("page_size", String(pageSize));
      if (search) params.set("search", search);
      if (ordering) params.set("ordering", ordering);
      if (statusFilter) params.set("status", statusFilter);

      const res = await apiFetch(`/api/v1/admin/contact/?${params.toString()}`);
      if (!res.ok) throw new Error("Failed to fetch messages.");
      const data: PaginatedResponse = await res.json();
      setMessages(data.results);
      setCount(data.count);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "An unexpected error occurred.");
    } finally {
      setLoading(false);
    }
  }, [page, pageSize, search, ordering, statusFilter]);

  useEffect(() => {
    fetchMessages();
  }, [fetchMessages]);

  useEffect(() => {
    if (!highlightId) return;

    const fetchHighlightedMessage = async () => {
      setHighlightLoading(true);
      try {
        const res = await apiFetch(`/api/v1/admin/contact/${highlightId}/`);
        if (res.ok) {
          const data: ContactMessage = await res.json();
          setSelected(data);
        }
      } catch {
        // silent — message might not exist / already deleted
      } finally {
        setHighlightLoading(false);
      }
    };

    fetchHighlightedMessage();
  }, [highlightId]);

  const handleUpdate = (updated: ContactMessage) => {
    setMessages((prev) => prev.map((m) => (m.id === updated.id ? updated : m)));
    setSelected(updated);
  };

const handleDelete = async (id: number) => {
  const result = await Swal.fire({
    title: 'Delete this message?',
    text: 'This cannot be undone.',
    icon: 'warning',
    showCancelButton: true,
    confirmButtonText: 'Yes, delete',
    cancelButtonText: 'Cancel',
    confirmButtonColor: '#dc2626',
    cancelButtonColor: '#6b7280',
  });

  if (!result.isConfirmed) return;

  try {
    await apiFetch(`/api/v1/admin/contact/${id}/`, { method: "DELETE" });
    setMessages((prev) => prev.filter((m) => m.id !== id));
    setCount((c) => c - 1);
    if (selected?.id === id) setSelected(null);
    Toast.fire({ icon: 'success', title: 'Message deleted' });
  } catch (err) {
    console.error(err);
    Toast.fire({ icon: 'error', title: 'Failed to delete message' });
  }
};
  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    setSearch(searchInput);
    setPage(1);
  };

  const pendingCount = messages.filter((m) => m.status === "pending").length;

  return (
    <div className="min-h-screen bg-[#faf8f5]">
      <div className="max-w-7xl mx-auto px-3 sm:px-4 md:px-6 lg:px-8 py-4 sm:py-6 md:py-10">

        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 mb-4 sm:mb-6">
          <div>
            <h1 className="text-xl sm:text-2xl md:text-3xl font-bold text-[#513012]">Contact Messages</h1>
            <p className="text-gray-500 text-xs sm:text-sm mt-0.5">
              {count} total · <span className="text-[#b45309] font-medium">{pendingCount} pending</span>
            </p>
          </div>
        </div>

        {highlightLoading && (
          <div className="flex items-center gap-2 text-xs sm:text-sm text-gray-600 mb-3 sm:mb-4">
            Opening message from notification…
          </div>
        )}

        {/* Filters */}
        <div className="bg-white border border-accent rounded-xl p-3 sm:p-4 mb-4 sm:mb-6">
          <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-end">
            <form onSubmit={handleSearch} className="flex gap-2 flex-1 min-w-0">
              <input
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="Search by name, email, subject…"
                className="flex-1 min-w-0 px-3 py-2 text-sm border border-accent rounded-lg bg-white text-primary placeholder:text-primary focus:outline-none focus:border-primary transition"
              />
              <button type="submit" className="px-3 sm:px-4 py-2 text-sm bg-[#513012] text-white rounded-lg hover:bg-[#3f250e] transition shrink-0">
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

            <div className="flex gap-3 sm:gap-4">
              <div className="flex flex-col gap-1 flex-1 sm:flex-none">
                <label className="text-xs font-medium text-primary">Status</label>
                <select
                  value={statusFilter}
                  onChange={(e) => { setStatusFilter(e.target.value as Status | ""); setPage(1); }}
                  className="w-full px-3 py-2 text-sm border border-accent rounded-lg bg-white text-primary focus:outline-none focus:border-primary transition"
                >
                  <option value="">All statuses</option>
                  {STATUS_OPTIONS.map((s) => (
                    <option key={s} value={s}>{s.charAt(0).toUpperCase() + s.slice(1)}</option>
                  ))}
                </select>
              </div>

              <div className="flex flex-col gap-1 flex-1 sm:flex-none">
                <label className="text-xs font-medium text-primary">Sort by</label>
                <select
                  value={ordering}
                  onChange={(e) => { setOrdering(e.target.value); setPage(1); }}
                  className="w-full px-3 py-2 text-sm border border-accent rounded-lg bg-white text-primary focus:outline-none focus:border-primary transition"
                >
                  <option value="-created_on">Newest first</option>
                  <option value="created_on">Oldest first</option>
                  <option value="status">Status</option>
                  <option value="name">Name A–Z</option>
                </select>
              </div>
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
                    {['#', 'From', 'Subject', 'Status', 'Received', ''].map((h, i) => (
                      <th key={i} className="text-left px-4 py-3 text-xs font-semibold uppercase tracking-wider text-primary">
                        <Skeleton className="h-3 w-10 sm:w-12 bg-gray-200" />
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
                        <div className="flex items-center gap-2">
                          <Skeleton className="w-1.5 h-1.5 rounded-full bg-gray-200 shrink-0" />
                          <div>
                            <Skeleton className="h-4 w-24 sm:w-32 bg-gray-200" />
                            <Skeleton className="h-3 w-16 sm:w-24 mt-1 bg-gray-200" />
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3 hidden md:table-cell">
                        <Skeleton className="h-4 w-32 sm:w-40 bg-gray-200" />
                        <Skeleton className="h-3 w-24 sm:w-32 mt-1 bg-gray-200" />
                      </td>
                      <td className="px-4 py-3">
                        <Skeleton className="h-6 w-16 sm:w-20 rounded-full bg-gray-200" />
                      </td>
                      <td className="px-4 py-3 hidden lg:table-cell">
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
          ) : messages.length === 0 ? (
            <div className="flex items-center justify-center py-16 sm:py-20 text-gray-500 text-sm">
              No messages found.
            </div>
          ) : (
            <>
              {/* Desktop Table */}
              <div className="hidden md:block overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-accent bg-[#fdf5ec]">
                      <th className="text-left px-4 py-3 text-xs font-semibold uppercase tracking-wider text-primary">#</th>
                      <th className="text-left px-4 py-3 text-xs font-semibold uppercase tracking-wider text-primary">From</th>
                      <th className="text-left px-4 py-3 text-xs font-semibold uppercase tracking-wider text-primary hidden md:table-cell">Subject</th>
                      <th className="text-left px-4 py-3 text-xs font-semibold uppercase tracking-wider text-primary">Status</th>
                      <th className="text-left px-4 py-3 text-xs font-semibold uppercase tracking-wider text-primary hidden lg:table-cell">Received</th>
                      <th className="px-4 py-3" />
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-accent">
                    {messages.map((msg) => {
                      const isHighlighted = highlightId === String(msg.id);
                      return (
                        <tr
                          key={msg.id}
                          className={`hover:bg-[#fdf5ec] transition cursor-pointer ${!msg.is_checked ? "bg-[#fffbf5]" : ""}`}
                          onClick={() => setSelected(msg)}
                          style={
                            isHighlighted
                              ? { boxShadow: "inset 0 0 0 2px #513012" }
                              : undefined
                          }
                        >
                          <td className="px-4 py-3 text-primary font-mono text-xs">{msg.id}</td>
                          <td className="px-4 py-3">
                            <div className="flex items-center gap-2">
                              {!msg.is_checked && (
                                <span className="w-1.5 h-1.5 rounded-full bg-[#513012] shrink-0" />
                              )}
                              <div>
                                <p className="font-medium text-primary text-sm">{msg.name}</p>
                                <p className="text-xs text-primary">{msg.email}</p>
                              </div>
                            </div>
                          </td>
                          <td className="px-4 py-3 text-primary hidden md:table-cell max-w-50">
                            <p className="truncate text-sm">{msg.subject}</p>
                            <p className="text-xs text-primary truncate">{msg.message}</p>
                          </td>
                          <td className="px-4 py-3">
                            <span className={`inline-block px-2.5 py-0.5 rounded-full text-xs font-medium ${STATUS_STYLES[msg.status] ?? ""}`}>
                              {msg.status.charAt(0).toUpperCase() + msg.status.slice(1)}
                            </span>
                          </td>
                          <td className="px-4 py-3 text-xs text-primary hidden lg:table-cell">
                            {new Date(msg.created_on).toLocaleDateString()}
                          </td>
                          <td className="px-4 py-3 text-right" onClick={(e) => e.stopPropagation()}>
                            <div className="flex items-center justify-end gap-2">
                              <button
                                onClick={() => setSelected(msg)}
                                className="px-3 py-1.5 text-xs text-primary border border-accent rounded-lg hover:bg-[#fdf5ec] transition"
                              >
                                View
                              </button>
                              <button
                                onClick={() => handleDelete(msg.id)}
                                className="px-3 py-1.5 text-xs text-red-600 border border-red-200 rounded-lg hover:bg-red-50 transition"
                              >
                                Delete
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {/* Mobile Cards */}
              <div className="md:hidden p-3">
                {messages.map((msg) => (
                  <MessageMobileCard
                    key={msg.id}
                    msg={msg}
                    onView={setSelected}
                    onDelete={handleDelete}
                    highlightId={highlightId}
                  />
                ))}
              </div>
            </>
          )}
        </div>

        {/* Pagination */}
        {totalPages > 1 && (
          <div className="flex flex-col sm:flex-row items-center justify-between gap-3 mt-4">
            <p className="text-xs text-gray-500 order-2 sm:order-1">
              Page {page} of {totalPages} · {count} results
            </p>
            <div className="flex gap-1.5 order-1 sm:order-2">
              <button
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                disabled={page === 1}
                className="px-3 py-1.5 text-xs text-primary border border-accent rounded-lg hover:bg-[#fdf5ec] disabled:opacity-40 transition"
              >
                ← Prev
              </button>
              <button
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                disabled={page === totalPages}
                className="px-3 py-1.5 text-xs text-primary border border-accent rounded-lg hover:bg-[#fdf5ec] disabled:opacity-40 transition"
              >
                Next →
              </button>
            </div>
          </div>
        )}
      </div>

      {selected && (
        <DetailModal
          msg={selected}
          onClose={() => setSelected(null)}
          onUpdate={handleUpdate}
        />
      )}
    </div>
  );
}

export default function ContactMessagesPage() {
  return (
    <Suspense fallback={
      <div className="min-h-screen bg-[#faf8f5]">
        <div className="max-w-7xl mx-auto px-3 sm:px-4 md:px-6 lg:px-8 py-4 sm:py-6 md:py-10">
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 mb-4 sm:mb-6">
            <div>
              <Skeleton className="h-7 sm:h-9 w-40 sm:w-56 bg-gray-200" />
              <Skeleton className="h-3 sm:h-4 w-32 sm:w-40 mt-1 bg-gray-200" />
            </div>
          </div>

          <div className="bg-white border border-accent rounded-xl p-3 sm:p-4 mb-4 sm:mb-6">
            <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-end">
              <div className="flex gap-2 flex-1 min-w-0">
                <Skeleton className="flex-1 h-9 sm:h-10 bg-gray-200" />
                <Skeleton className="h-9 sm:h-10 w-16 sm:w-20 bg-gray-200" />
              </div>
              <div className="flex gap-3">
                <Skeleton className="h-9 sm:h-10 w-28 sm:w-32 bg-gray-200" />
                <Skeleton className="h-9 sm:h-10 w-28 sm:w-32 bg-gray-200" />
              </div>
            </div>
          </div>

          <div className="bg-white border border-accent rounded-xl overflow-hidden">
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-accent bg-[#fdf5ec]">
                    {['#', 'From', 'Subject', 'Status', 'Received', ''].map((h, i) => (
                      <th key={i} className="text-left px-4 py-3">
                        <Skeleton className="h-3 w-10 sm:w-12 bg-gray-200" />
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-accent">
                  {[...Array(5)].map((_, i) => (
                    <tr key={i}>
                      <td className="px-4 py-3">
                        <Skeleton className="h-4 w-6 sm:w-8 bg-gray-200" />
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2">
                          <Skeleton className="w-1.5 h-1.5 rounded-full bg-gray-200 shrink-0" />
                          <div>
                            <Skeleton className="h-4 w-24 sm:w-32 bg-gray-200" />
                            <Skeleton className="h-3 w-16 sm:w-24 mt-1 bg-gray-200" />
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3 hidden md:table-cell">
                        <Skeleton className="h-4 w-32 sm:w-40 bg-gray-200" />
                        <Skeleton className="h-3 w-24 sm:w-32 mt-1 bg-gray-200" />
                      </td>
                      <td className="px-4 py-3">
                        <Skeleton className="h-6 w-16 sm:w-20 rounded-full bg-gray-200" />
                      </td>
                      <td className="px-4 py-3 hidden lg:table-cell">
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

            {/* Mobile Card Skeletons */}
            <div className="md:hidden p-3 space-y-3">
              {[...Array(4)].map((_, i) => (
                <div key={i} className="bg-white rounded-xl border border-gray-200 p-4">
                  <div className="flex items-start justify-between mb-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <Skeleton className="w-1.5 h-1.5 rounded-full bg-gray-200 shrink-0" />
                      <div>
                        <Skeleton className="h-4 w-24 bg-gray-200" />
                        <Skeleton className="h-3 w-20 mt-1 bg-gray-200" />
                      </div>
                    </div>
                    <Skeleton className="h-5 w-16 rounded-full bg-gray-200" />
                  </div>
                  <Skeleton className="h-4 w-32 bg-gray-200 mb-1" />
                  <Skeleton className="h-3 w-40 bg-gray-200 mb-2" />
                  <div className="flex gap-2">
                    <Skeleton className="flex-1 h-8 bg-gray-200" />
                    <Skeleton className="flex-1 h-8 bg-gray-200" />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    }>
      <ContactMessagesContent />
    </Suspense>
  );
}