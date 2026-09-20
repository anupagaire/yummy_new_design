"use client";

import { useEffect, useState, useRef } from "react";
import type { CSSProperties } from "react";
import Image from "next/image";
const API = process.env.NEXT_PUBLIC_API_URL || "";

const ADVERTISER_ENDPOINT = "/api/v1/advertiser/";
const ILLUSTRATION_ENDPOINT = "/api/v1/illustration/";

async function apiFetch(path: string, options: RequestInit = {}) {
  const token = typeof window !== "undefined" ? localStorage.getItem("access_token") : "";

  const isFormData = options.body instanceof FormData;

  const headers: Record<string, string> = {
    Authorization: `Bearer ${token}`,
    ...(options.headers instanceof Headers
      ? Object.fromEntries(options.headers.entries())
      : (options.headers as Record<string, string>) || {}),
  };
  if (!isFormData) {
    headers["Content-Type"] = "application/json";
  }

  const res = await fetch(`${API}${path}`, {
    ...options,
    headers,
    cache: "no-store",
  });

  if (!res.ok) {
    let errorMessage = `API error ${res.status}`;
    const resClone = res.clone();

    try {
      const errorData = await res.json();
      console.error("❌ API Error Details (JSON):", errorData);
      errorMessage =
        errorData.message ||
        errorData.detail ||
        errorData.errors?.detail ||
        Object.values(errorData.errors || {})?.flat()?.join(" ") ||
        JSON.stringify(errorData) ||
        errorMessage;
    } catch (e) {
      try {
        const raw = await resClone.text();
        console.error("❌ Raw error body (non-JSON):", raw);
        const excMatch = raw.match(/<pre class="exception_value">([\s\S]*?)<\/pre>/i);
        const titleMatch = raw.match(/<title>([\s\S]*?)<\/title>/i);
        if (excMatch) {
          errorMessage = excMatch[1].replace(/<[^>]+>/g, "").trim();
        } else if (titleMatch) {
          errorMessage = titleMatch[1].replace(/<[^>]+>/g, "").trim();
        } else if (raw) {
          errorMessage = raw.slice(0, 300);
        }
      } catch (textErr) {
        console.error("❌ Could not read error response body at all");
      }
    }

    throw new Error(errorMessage);
  }

  if (res.status === 204) return null;
  return res.json();
}

interface Advertiser {
  id: number;
  title_en: string;
  title_ne?: string;
  created_on?: string;
}

interface Illustration {
  id: number;
  image: string;
  alt: string;
  external_link: string;
  advertiser?: Advertiser | number | null;
  enabled?: boolean;
  updated_on?: string;
}

// ─────────────────────────────────────────────────────────────────────────────
// Toast
// ─────────────────────────────────────────────────────────────────────────────
function Toast({
  message,
  type,
  onClose,
}: {
  message: string;
  type: "success" | "error";
  onClose: () => void;
}) {
  useEffect(() => {
    const t = setTimeout(onClose, 4000);
    return () => clearTimeout(t);
  }, [onClose]);

  return (
    <div
      className={`fixed bottom-6 right-6 z-[1000] max-w-md px-6 py-3.5 rounded-[10px] text-sm font-medium whitespace-pre-wrap break-words shadow-lg ${
        type === "error"
          ? "bg-red-50 dark:bg-red-950/50 text-red-800 dark:text-red-200 border border-red-300 dark:border-red-800"
          : "bg-green-50 dark:bg-green-950/50 text-green-800 dark:text-green-200 border border-green-300 dark:border-green-800"
      }`}
    >
      {message}
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// Modal
// ─────────────────────────────────────────────────────────────────────────────
function Modal({
  title,
  onClose,
  children,
}: {
  title: string;
  onClose: () => void;
  children: React.ReactNode;
}) {
  return (
    <div
      className="fixed inset-0 z-[500] bg-slate-900/45 flex items-center justify-center p-4"
      onClick={(e) => e.target === e.currentTarget && onClose()}
    >
      <div className="bg-white dark:bg-slate-800 rounded-[14px] w-full max-w-[520px] shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between px-6 py-[18px] border-b border-slate-200 dark:border-slate-700">
          <h3 className="m-0 text-base font-semibold text-slate-900 dark:text-slate-100">
            {title}
          </h3>
          <button
            onClick={onClose}
            className="bg-transparent border-none cursor-pointer text-xl text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 leading-none p-1 transition-colors"
            aria-label="Close"
          >
            ×
          </button>
        </div>
        <div className="p-6">{children}</div>
      </div>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// Toggle Switch
// ─────────────────────────────────────────────────────────────────────────────
function ToggleSwitch({
  checked,
  onChange,
  disabled,
}: {
  checked: boolean;
  onChange: () => void;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onChange}
      disabled={disabled}
      className={`w-[42px] h-6 rounded-full relative flex-shrink-0 p-0 border-none transition-colors ${
        checked
          ? "bg-green-500 dark:bg-green-600"
          : "bg-slate-300 dark:bg-slate-600"
      } ${disabled ? "cursor-not-allowed opacity-60" : "cursor-pointer"}`}
      aria-label={checked ? "Enabled" : "Disabled"}
    >
      <span
        className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow-md transition-transform ${
          checked ? "translate-x-[22px]" : "translate-x-0.5"
        }`}
      />
    </button>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// Illustration Form
// ─────────────────────────────────────────────────────────────────────────────
function IllustrationForm({
  initial,
  advertisers,
  advertisersLoading,
  onSave,
  onClose,
}: {
  initial: Illustration | null;
  advertisers: Advertiser[];
  advertisersLoading: boolean;
  onSave: () => void;
  onClose: () => void;
}) {
  const [alt, setAlt] = useState(initial?.alt || "");
  const [externalLink, setExternalLink] = useState(initial?.external_link || "");
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(initial?.image || null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const initialAdvertiserId =
    initial?.advertiser && typeof initial.advertiser === "object"
      ? initial.advertiser.id
      : (initial?.advertiser as number | undefined) || "";
  const [advertiserId, setAdvertiserId] = useState<string>(
    initialAdvertiserId ? String(initialAdvertiserId) : ""
  );

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.size > 5 * 1024 * 1024) {
      setError("Image size should be less than 5MB");
      return;
    }
    if (!file.type.startsWith("image/")) {
      setError("Please select an image file");
      return;
    }

    setImageFile(file);
    setPreview(URL.createObjectURL(file));
    setError(null);
  };

  const handleSubmit = async () => {
    setError(null);

    if (!initial && !imageFile) {
      setError("Please select an image to upload");
      return;
    }
    if (!advertiserId) {
      setError("Please select an advertiser");
      return;
    }

    setSaving(true);

    try {
      const formData = new FormData();

      if (imageFile) {
        formData.append("image", imageFile);
      }
      formData.append("alt", alt);
      formData.append("external_link", externalLink);
      formData.append("advertiser", advertiserId);

      // ✅ NEW: Enabled by default on create; preserve on edit
      if (initial) {
        formData.append("enabled", String(initial.enabled ?? true));
      } else {
        formData.append("enabled", "true");
      }

      if (initial) {
        await apiFetch(`${ILLUSTRATION_ENDPOINT}${initial.id}/`, {
          method: "PUT",
          body: formData,
        });
      } else {
        await apiFetch(ILLUSTRATION_ENDPOINT, {
          method: "POST",
          body: formData,
        });
      }

      onSave();
    } catch (err: any) {
      console.error("❌ Error:", err);
      setError(err.message || "Failed to save. Please try again.");
    } finally {
      setSaving(false);
    }
  };

  const inputClass =
    "w-full px-3.5 py-2.5 border border-slate-200 dark:border-slate-600 rounded-lg text-sm text-slate-900 dark:text-slate-100 bg-slate-50 dark:bg-slate-900 outline-none box-border focus:border-slate-400 dark:focus:border-slate-500 transition-colors";

  const labelClass =
    "block text-[13px] font-medium text-slate-700 dark:text-slate-300 mb-1.5";

  return (
    <div>
      {error && (
        <div className="px-4 py-3 bg-red-50 dark:bg-red-950/40 text-red-800 dark:text-red-200 rounded-lg mb-4 text-[13px] border border-red-200 dark:border-red-900 whitespace-pre-wrap break-words max-h-[200px] overflow-y-auto">
          ⚠️ {error}
        </div>
      )}

      <div className="mb-[18px]">
        <label className={labelClass}>
          {initial ? "Replace Image (optional)" : "Image *"}
        </label>
        <div
          onClick={() => fileRef.current?.click()}
          className={`border-2 border-dashed rounded-[10px] p-5 text-center cursor-pointer min-h-[120px] flex items-center justify-center transition-colors ${
            preview
              ? "border-green-500 dark:border-green-600 bg-green-50 dark:bg-green-950/30"
              : "border-slate-200 dark:border-slate-600 bg-slate-50 dark:bg-slate-900 hover:border-slate-300 dark:hover:border-slate-500"
          }`}
        >
          {preview ? (
            <Image
              src={preview}
              width={200}
              height={200}
              alt="preview"
              className="max-h-[140px] max-w-full rounded-md object-contain"
            />
          ) : (
            <div className="text-slate-400 dark:text-slate-500 text-[13px]">
              <div className="text-[32px] mb-2">📷</div>
              Click to select an image
            </div>
          )}
        </div>
        <input
          ref={fileRef}
          type="file"
          accept="image/jpeg,image/png,image/gif,image/webp"
          className="hidden"
          onChange={handleFileChange}
        />
        <p className="mt-1.5 text-xs text-slate-400 dark:text-slate-500">
          JPG, PNG, GIF, WebP • Max 5MB
          {preview && !initial && (
            <span className="text-green-500 dark:text-green-400 ml-2">
              ✓ Image selected
            </span>
          )}
        </p>
      </div>

      <div className="mb-[18px]">
        <label className={labelClass}>Advertiser *</label>
        <select
          value={advertiserId}
          onChange={(e) => setAdvertiserId(e.target.value)}
          disabled={advertisersLoading}
          className={inputClass}
        >
          <option value="">
            {advertisersLoading ? "Loading advertisers..." : "Select an advertiser"}
          </option>
          {advertisers.map((a) => (
            <option key={a.id} value={a.id}>
              {a.title_en || a.title_ne || `Advertiser #${a.id}`}
            </option>
          ))}
        </select>
        {!advertisersLoading && advertisers.length === 0 && (
          <p className="mt-1.5 text-xs text-red-600 dark:text-red-400">
            No advertisers yet. Switch to the &quot;Advertisers&quot; tab to add one first.
          </p>
        )}
      </div>

      <div className="mb-[18px]">
        <label className={labelClass}>Alt Text</label>
        <input
          className={inputClass}
          value={alt}
          onChange={(e) => setAlt(e.target.value)}
          placeholder="e.g. Summer sale banner"
        />
      </div>

      <div className="mb-[18px]">
        <label className={labelClass}>External Link URL</label>
        <input
          className={inputClass}
          value={externalLink}
          onChange={(e) => setExternalLink(e.target.value)}
          placeholder="https://example.com"
          type="url"
        />
      </div>

      <div className="flex gap-2.5 justify-end border-t border-slate-100 dark:border-slate-700 pt-5">
        <button
          onClick={onClose}
          className="px-6 py-2.5 border border-slate-200 dark:border-slate-600 rounded-lg bg-white dark:bg-slate-800 cursor-pointer text-sm text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors"
        >
          Cancel
        </button>
        <button
          onClick={handleSubmit}
          disabled={saving}
          className={`px-7 py-2.5 border-none rounded-lg text-sm font-medium transition-colors ${
            saving
              ? "bg-slate-400 dark:bg-slate-600 cursor-not-allowed text-white"
              : "bg-slate-800 dark:bg-slate-700 hover:bg-slate-900 dark:hover:bg-slate-600 text-white cursor-pointer"
          }`}
        >
          {saving ? "Saving..." : initial ? "Update Banner" : "Create Banner"}
        </button>
      </div>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// Advertiser Form
// ─────────────────────────────────────────────────────────────────────────────
function AdvertiserForm({
  initial,
  onSave,
  onClose,
}: {
  initial: Advertiser | null;
  onSave: () => void;
  onClose: () => void;
}) {
  const [titleEn, setTitleEn] = useState(initial?.title_en || "");
  const [titleNe, setTitleNe] = useState(initial?.title_ne || "");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async () => {
    setError(null);
    if (!titleEn.trim()) {
      setError("Title (English) is required");
      return;
    }

    setSaving(true);
    try {
      const payload = { title_en: titleEn, title_ne: titleNe };
      if (initial) {
        await apiFetch(`${ADVERTISER_ENDPOINT}${initial.id}/`, {
          method: "PUT",
          body: JSON.stringify(payload),
        });
      } else {
        await apiFetch(ADVERTISER_ENDPOINT, {
          method: "POST",
          body: JSON.stringify(payload),
        });
      }
      onSave();
    } catch (err: any) {
      setError(err.message || "Failed to save advertiser");
    } finally {
      setSaving(false);
    }
  };

  const inputClass =
    "w-full px-3.5 py-2.5 border border-slate-200 dark:border-slate-600 rounded-lg text-sm text-slate-900 dark:text-slate-100 bg-slate-50 dark:bg-slate-900 outline-none box-border focus:border-slate-400 dark:focus:border-slate-500 transition-colors";

  const labelClass =
    "block text-[13px] font-medium text-slate-700 dark:text-slate-300 mb-1.5";

  return (
    <div>
      {error && (
        <div className="px-4 py-3 bg-red-50 dark:bg-red-950/40 text-red-800 dark:text-red-200 rounded-lg mb-4 text-[13px] border border-red-200 dark:border-red-900">
          ⚠️ {error}
        </div>
      )}
      <div className="mb-[18px]">
        <label className={labelClass}>Title (English) *</label>
        <input
          className={inputClass}
          value={titleEn}
          onChange={(e) => setTitleEn(e.target.value)}
          placeholder="e.g. Coca-Cola"
        />
      </div>
      <div className="mb-6">
        <label className={labelClass}>Title (Nepali)</label>
        <input
          className={inputClass}
          value={titleNe}
          onChange={(e) => setTitleNe(e.target.value)}
          placeholder="e.g. कोका-कोला"
        />
      </div>
      <div className="flex gap-2.5 justify-end border-t border-slate-100 dark:border-slate-700 pt-5">
        <button
          onClick={onClose}
          className="px-6 py-2.5 border border-slate-200 dark:border-slate-600 rounded-lg bg-white dark:bg-slate-800 cursor-pointer text-sm text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors"
        >
          Cancel
        </button>
        <button
          onClick={handleSubmit}
          disabled={saving}
          className={`px-7 py-2.5 border-none rounded-lg text-sm font-medium transition-colors ${
            saving
              ? "bg-slate-400 dark:bg-slate-600 cursor-not-allowed text-white"
              : "bg-slate-800 dark:bg-slate-700 hover:bg-slate-900 dark:hover:bg-slate-600 text-white cursor-pointer"
          }`}
        >
          {saving ? "Saving..." : initial ? "Update Advertiser" : "Create Advertiser"}
        </button>
      </div>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// Main Page
// ─────────────────────────────────────────────────────────────────────────────
export default function AdminIllustrationsPage() {
  const [tab, setTab] = useState<"banners" | "advertisers">("banners");

  const [illustrations, setIllustrations] = useState<Illustration[]>([]);
  const [loading, setLoading] = useState(true);
  const [modalMode, setModalMode] = useState<"create" | "edit" | null>(null);
  const [selectedItem, setSelectedItem] = useState<Illustration | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Illustration | null>(null);

  const [advertisers, setAdvertisers] = useState<Advertiser[]>([]);
  const [advertisersLoading, setAdvertisersLoading] = useState(true);
  const [advModalMode, setAdvModalMode] = useState<"create" | "edit" | null>(null);
  const [selectedAdvertiser, setSelectedAdvertiser] = useState<Advertiser | null>(null);
  const [advDeleteTarget, setAdvDeleteTarget] = useState<Advertiser | null>(null);

  const [toast, setToast] = useState<{ message: string; type: "success" | "error" } | null>(null);
  const showToast = (message: string, type: "success" | "error" = "success") =>
    setToast({ message, type });

  const loadIllustrations = async () => {
    setLoading(true);
    try {
      const data = await apiFetch(`${ILLUSTRATION_ENDPOINT}?page_size=100`);
      // Handle both paginated and array responses
      const list = Array.isArray(data) ? data : data?.results || [];
      setIllustrations(list);
      console.log("📸 Illustrations loaded:", list);
    } catch (err: any) {
      console.error("❌ Load illustrations error:", err);
      showToast(err.message || "Failed to load illustrations", "error");
    } finally {
      setLoading(false);
    }
  };

const loadAdvertisers = async () => {
  setAdvertisersLoading(true);
  try {
    // ✅ page_size हटाऊ — default backend pagination use गर
    const data = await apiFetch(`${ADVERTISER_ENDPOINT}`);
    const list = Array.isArray(data) ? data : data?.results || [];
    setAdvertisers(list);
    console.log("📢 Advertisers loaded:", list);
  } catch (err: any) {
    showToast(err.message || "Failed to load advertisers", "error");
  } finally {
    setAdvertisersLoading(false);
  }
};

  useEffect(() => {
    loadIllustrations();
    loadAdvertisers();
  }, []);

  const handleDelete = async () => {
    if (!deleteTarget) return;
    try {
      await apiFetch(`${ILLUSTRATION_ENDPOINT}${deleteTarget.id}/`, { method: "DELETE" });
      showToast("Banner deleted successfully");
      setDeleteTarget(null);
      loadIllustrations();
    } catch (err: any) {
      showToast(err.message || "Failed to delete", "error");
    }
  };

  const handleDeleteAdvertiser = async () => {
    if (!advDeleteTarget) return;
    try {
      await apiFetch(`${ADVERTISER_ENDPOINT}${advDeleteTarget.id}/`, { method: "DELETE" });
      showToast("Advertiser deleted successfully");
      setAdvDeleteTarget(null);
      loadAdvertisers();
    } catch (err: any) {
      showToast(
        err.message || "Failed to delete advertiser (it may still be used by a banner)",
        "error"
      );
    }
  };

  // ✅ NEW: Toggle enabled state inline
  const handleToggleEnabled = async (item: Illustration) => {
    try {
      await apiFetch(`${ILLUSTRATION_ENDPOINT}${item.id}/`, {
        method: "PATCH",
        body: JSON.stringify({ enabled: !item.enabled }),
      });
      // Optimistic update
      setIllustrations((prev) =>
        prev.map((x) => (x.id === item.id ? { ...x, enabled: !x.enabled } : x))
      );
      showToast(`Banner ${!item.enabled ? "enabled" : "disabled"}`);
    } catch (err: any) {
      showToast(err.message || "Failed to toggle", "error");
      loadIllustrations(); // Revert
    }
  };

  const advertiserLabel = (adv?: Advertiser | number | null) => {
    if (!adv) return "—";
    if (typeof adv === "object") return adv.title_en || adv.title_ne || `#${adv.id}`;
    const found = advertisers.find((a) => a.id === adv);
    return found ? found.title_en : `#${adv}`;
  };

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950">
      <div className="max-w-[1000px] mx-auto px-5 py-10">
        {/* Header */}
        <div className="flex items-center justify-between mb-6 flex-wrap gap-4">
          <div>
            <h1 className="m-0 text-2xl font-bold text-slate-900 dark:text-slate-100">
              {tab === "banners" ? "Illustrations" : "Advertisers"}
            </h1>
            <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
              {tab === "banners"
                ? "Manage banner images for your homepage"
                : "Manage advertiser records used by banners"}
            </p>
          </div>
          <button
            className="flex items-center gap-2 px-6 py-2.5 bg-slate-800 dark:bg-slate-700 hover:bg-slate-900 dark:hover:bg-slate-600 text-white border-none rounded-[10px] text-sm font-medium cursor-pointer transition-colors"
            onClick={() => {
              if (tab === "banners") {
                setSelectedItem(null);
                setModalMode("create");
              } else {
                setSelectedAdvertiser(null);
                setAdvModalMode("create");
              }
            }}
          >
            <span className="text-lg leading-none">+</span>
            {tab === "banners" ? "Add Banner" : "Add Advertiser"}
          </button>
        </div>

        {/* Tabs */}
        <div className="flex gap-1 mb-6 bg-slate-100 dark:bg-slate-800 p-1 rounded-[10px] w-fit">
          <button
            className={`px-5 py-2 rounded-lg border-none text-sm font-medium cursor-pointer transition-colors ${
              tab === "banners"
                ? "bg-white dark:bg-slate-700 text-slate-900 dark:text-slate-100 shadow-sm"
                : "bg-transparent text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
            }`}
            onClick={() => setTab("banners")}
          >
            Banners
          </button>
          <button
            className={`px-5 py-2 rounded-lg border-none text-sm font-medium cursor-pointer transition-colors ${
              tab === "advertisers"
                ? "bg-white dark:bg-slate-700 text-slate-900 dark:text-slate-100 shadow-sm"
                : "bg-transparent text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
            }`}
            onClick={() => setTab("advertisers")}
          >
            Advertisers
          </button>
        </div>

        {/* Content */}
        {tab === "banners" ? (
          loading ? (
            <div className="p-15 text-center text-slate-400 dark:text-slate-500 text-sm py-[60px]">
              Loading...
            </div>
          ) : (
            <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden shadow-sm">
              {illustrations.length === 0 ? (
                <div className="p-[60px] text-center text-slate-400 dark:text-slate-500 text-sm">
                  <div className="text-5xl mb-4">🖼️</div>
                  <p className="m-0">
                    No banners yet. Click &ldquo;Add Banner&rdquo; to create one.
                  </p>
                </div>
              ) : (
                illustrations.map((item) => (
                  <div
                    key={item.id}
                    className="flex items-center gap-4 px-5 py-4 border-b border-slate-100 dark:border-slate-800 last:border-b-0"
                  >
                    <Image
                      src={`${item.image}${
                        item.image.includes("?") ? "&" : "?"
                      }v=${encodeURIComponent(item.updated_on || String(item.id))}`}
                      alt={item.alt || "banner"}
                      width={200}
                      height={150}
                      className="w-[100px] h-[56px] object-cover rounded-md bg-slate-100 dark:bg-slate-800 flex-shrink-0"
                    />
                    <div className="flex-1 min-w-0">
                      <p className="m-0 text-sm font-medium text-slate-900 dark:text-slate-100 truncate">
                        {item.alt || "Untitled banner"}
                      </p>
                      {item.external_link && (
                        <p className="mt-0.5 text-xs text-slate-400 dark:text-slate-500 truncate">
                          {item.external_link}
                        </p>
                      )}
                      <div className="mt-0.5 text-xs text-slate-400 dark:text-slate-500 flex gap-2.5 flex-wrap">
                        <span>ID: {item.id}</span>
                        <span>Advertiser: {advertiserLabel(item.advertiser)}</span>
                        <span
                          className={`font-semibold ${
                            item.enabled
                              ? "text-green-600 dark:text-green-400"
                              : "text-slate-400 dark:text-slate-500"
                          }`}
                        >
                          {item.enabled ? "● Enabled" : "○ Disabled"}
                        </span>
                      </div>
                    </div>
                    <div className="flex gap-2 items-center flex-shrink-0">
                      {/* Toggle */}
                      <ToggleSwitch
                        checked={item.enabled ?? false}
                        onChange={() => handleToggleEnabled(item)}
                      />
                      <button
                        className="px-3.5 py-1.5 border border-slate-200 dark:border-slate-700 rounded-md bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-300 text-xs font-medium cursor-pointer hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors"
                        onClick={() => {
                          setSelectedItem(item);
                          setModalMode("edit");
                        }}
                      >
                        Edit
                      </button>
                      <button
                        className="px-3.5 py-1.5 border border-red-200 dark:border-red-900 rounded-md bg-red-50 dark:bg-red-950/40 text-red-600 dark:text-red-400 text-xs font-medium cursor-pointer hover:bg-red-100 dark:hover:bg-red-950/60 transition-colors"
                        onClick={() => setDeleteTarget(item)}
                      >
                        Delete
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          )
        ) : advertisersLoading ? (
          <div className="p-[60px] text-center text-slate-400 dark:text-slate-500 text-sm">
            Loading...
          </div>
        ) : (
          <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden shadow-sm">
            {advertisers.length === 0 ? (
              <div className="p-[60px] text-center text-slate-400 dark:text-slate-500 text-sm">
                <div className="text-5xl mb-4">📢</div>
                <p className="m-0">
                  No advertisers yet. Click &quot;Add Advertiser&quot; to create one.
                </p>
              </div>
            ) : (
              advertisers.map((adv) => (
                <div
                  key={adv.id}
                  className="flex items-center gap-4 px-5 py-4 border-b border-slate-100 dark:border-slate-800 last:border-b-0"
                >
                  <div className="flex-1 min-w-0">
                    <p className="m-0 text-sm font-medium text-slate-900 dark:text-slate-100 truncate">
                      {adv.title_en}
                    </p>
                    {adv.title_ne && (
                      <p className="mt-0.5 text-xs text-slate-400 dark:text-slate-500 truncate">
                        {adv.title_ne}
                      </p>
                    )}
                    <p className="mt-0.5 text-xs text-slate-400 dark:text-slate-500">
                      ID: {adv.id}
                    </p>
                  </div>
                  <div className="flex gap-2 items-center flex-shrink-0">
                    <button
                      className="px-3.5 py-1.5 border border-slate-200 dark:border-slate-700 rounded-md bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-300 text-xs font-medium cursor-pointer hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors"
                      onClick={() => {
                        setSelectedAdvertiser(adv);
                        setAdvModalMode("edit");
                      }}
                    >
                      Edit
                    </button>
                    <button
                      className="px-3.5 py-1.5 border border-red-200 dark:border-red-900 rounded-md bg-red-50 dark:bg-red-950/40 text-red-600 dark:text-red-400 text-xs font-medium cursor-pointer hover:bg-red-100 dark:hover:bg-red-950/60 transition-colors"
                      onClick={() => setAdvDeleteTarget(adv)}
                    >
                      Delete
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        )}
      </div>

      {/* Create/Edit Banner Modal */}
      {modalMode && (
        <Modal
          title={modalMode === "create" ? "Create New Banner" : "Edit Banner"}
          onClose={() => {
            setModalMode(null);
            setSelectedItem(null);
          }}
        >
          <IllustrationForm
            initial={selectedItem}
            advertisers={advertisers}
            advertisersLoading={advertisersLoading}
            onSave={() => {
              setModalMode(null);
              setSelectedItem(null);
              showToast(selectedItem ? "Banner updated!" : "Banner created!");
              loadIllustrations();
            }}
            onClose={() => {
              setModalMode(null);
              setSelectedItem(null);
            }}
          />
        </Modal>
      )}

      {/* Delete Banner Confirmation */}
      {deleteTarget && (
        <Modal title="Confirm Delete" onClose={() => setDeleteTarget(null)}>
          <div>
            <p className="m-0 mb-5 text-sm text-slate-700 dark:text-slate-300">
              Are you sure you want to delete &quot;
              <strong>{deleteTarget.alt || "Untitled"}</strong>&quot;?
              <br />
              <span className="text-slate-400 dark:text-slate-500 text-[13px]">
                This removes it from the homepage immediately and cannot be undone.
              </span>
            </p>
            <div className="flex gap-2.5 justify-end">
              <button
                onClick={() => setDeleteTarget(null)}
                className="px-5 py-2.5 border border-slate-200 dark:border-slate-600 rounded-lg bg-white dark:bg-slate-800 cursor-pointer text-sm text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={handleDelete}
                className="px-6 py-2.5 border-none rounded-lg bg-red-600 hover:bg-red-700 text-white cursor-pointer text-sm font-medium transition-colors"
              >
                Delete Permanently
              </button>
            </div>
          </div>
        </Modal>
      )}

      {/* Create/Edit Advertiser Modal */}
      {advModalMode && (
        <Modal
          title={advModalMode === "create" ? "Add Advertiser" : "Edit Advertiser"}
          onClose={() => {
            setAdvModalMode(null);
            setSelectedAdvertiser(null);
          }}
        >
          <AdvertiserForm
            initial={selectedAdvertiser}
            onSave={() => {
              setAdvModalMode(null);
              setSelectedAdvertiser(null);
              showToast(selectedAdvertiser ? "Advertiser updated!" : "Advertiser created!");
              loadAdvertisers();
            }}
            onClose={() => {
              setAdvModalMode(null);
              setSelectedAdvertiser(null);
            }}
          />
        </Modal>
      )}

      {/* Delete Advertiser Confirmation */}
      {advDeleteTarget && (
        <Modal title="Confirm Delete" onClose={() => setAdvDeleteTarget(null)}>
          <div>
            <p className="m-0 mb-5 text-sm text-slate-700 dark:text-slate-300">
              Are you sure you want to delete &quot;
              <strong>{advDeleteTarget.title_en}</strong>&quot;?
              <br />
              <span className="text-slate-400 dark:text-slate-500 text-[13px]">
                This will fail if any banner still uses this advertiser.
              </span>
            </p>
            <div className="flex gap-2.5 justify-end">
              <button
                onClick={() => setAdvDeleteTarget(null)}
                className="px-5 py-2.5 border border-slate-200 dark:border-slate-600 rounded-lg bg-white dark:bg-slate-800 cursor-pointer text-sm text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={handleDeleteAdvertiser}
                className="px-6 py-2.5 border-none rounded-lg bg-red-600 hover:bg-red-700 text-white cursor-pointer text-sm font-medium transition-colors"
              >
                Delete Permanently
              </button>
            </div>
          </div>
        </Modal>
      )}

      {toast && <Toast message={toast.message} type={toast.type} onClose={() => setToast(null)} />}
    </div>
  );
}