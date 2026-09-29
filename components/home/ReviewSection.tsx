'use client';

import { useState, useEffect, useCallback, useRef } from 'react';
import Image from 'next/image';
import { useAuth } from '@/context/AuthContext';
import { useHydrated } from '@/hooks/useHydrated';
import { getCaptchaToken, clearCaptchaSession } from "@/lib/captcha";
import CaptchaField from "@/components/captcha/CaptchaField";

const BASE_URL = process.env.NEXT_PUBLIC_API_URL;
const MAX_DEPTH = 3;
const INITIAL_SHOW = 5;

interface ReviewUser { id: number; first_name: string; last_name: string; email: string; avatar?: string; }
interface ReviewPhoto { id: number; object_id: number; photo_url: string; }
interface Review {
  id: number; parent: number | null; user: ReviewUser | null; rating: number;
  review: string; created_on: string; is_published: boolean; photos: ReviewPhoto[];
}
interface Props { restaurantId: number; }

// ── Captcha Helper ──────────────────────────────────────────
// Get captcha token with a timeout so we don't hang forever
async function getCaptchaTokenWithTimeout(action: string, timeoutMs = 10000): Promise<string | null> {
  try {
    const tokenPromise = getCaptchaToken(action);
    const timeoutPromise = new Promise<never>((_, reject) =>
      setTimeout(() => reject(new Error('Captcha timed out')), timeoutMs)
    );
    return await Promise.race([tokenPromise, timeoutPromise]);
  } catch {
    return null;
  }
}

// Authenticated users skip captcha entirely (backend allows it)
async function apiPostWithCaptcha(
  url: string, body: BodyInit, action: string, authToken?: string | null, isJson: boolean = true
) {
  const headers: Record<string, string> = {};
  if (isJson) headers['Content-Type'] = 'application/json';
  if (authToken) headers['Authorization'] = `Bearer ${authToken}`;

  // Authenticated users: skip captcha entirely — just POST directly
  if (authToken) {
    return fetch(url, { method: 'POST', headers, body });
  }

  // Anonymous users: try captcha with timeout
  const captchaToken = await getCaptchaTokenWithTimeout(action);
  if (captchaToken) {
    headers['X-Captcha-Token'] = captchaToken;
  }

  const res = await fetch(url, { method: 'POST', headers, body });

  // If 403 and we had a captcha token, retry once with fresh token
  if (res.status === 403) {
    clearCaptchaSession();
    const retryToken = await getCaptchaTokenWithTimeout(action);
    if (retryToken) {
      const retryHeaders = { ...headers, 'X-Captcha-Token': retryToken };
      return fetch(url, { method: 'POST', headers: retryHeaders, body });
    }
  }

  return res;
}

// ── Helpers ──────────────────────────────────────────────────
function parseReview(raw: string): { name: string | null; text: string } {
  const match = raw.match(/^\[(.+?)\] ([\s\S]*)$/);
  if (match) return { name: match[1], text: match[2] };
  return { name: null, text: raw };
}
function getInitials(review: Review): string {
  if (review.user?.first_name) return (review.user.first_name[0] + (review.user.last_name?.[0] ?? '')).toUpperCase();
  const { name } = parseReview(review.review);
  if (name) return name.slice(0, 2).toUpperCase();
  return 'A';
}
function getDisplayName(review: Review): string {
  if (review.user?.first_name) return `${review.user.first_name} ${review.user.last_name ?? ''}`.trim();
  const { name } = parseReview(review.review);
  return name ?? 'Anonymous';
}
function getReviewText(review: Review): string { return parseReview(review.review).text; }
function timeAgo(iso: string): string {
  const diff = Date.now() - new Date(iso).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return 'just now';
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  if (days < 30) return `${days}d ago`;
  return new Date(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

async function uploadPhoto(reviewId: number, file: File, authToken?: string | null) {
  const fd = new FormData();
  fd.append('type', 'review');
  fd.append('object_id', String(reviewId));
  fd.append('photo', file);
  const res = await apiPostWithCaptcha(`${BASE_URL}/api/v1/photo/`, fd, 'photo_upload', authToken, false);
  if (!res.ok) throw new Error('Photo upload failed');
}

function Stars({ count, size = 14 }: { count: number; size?: number }) {
  return (
    <span className="inline-flex gap-0.5">
      {[1,2,3,4,5].map(i => (
        <svg key={i} width={size} height={size} viewBox="0 0 24 24" fill={i <= count ? "#f59e0b" : "none"} stroke={i <= count ? "#f59e0b" : "#d1d5db"} strokeWidth="2">
          <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" />
        </svg>
      ))}
    </span>
  );
}

function Avatar({ review, size = 36 }: { review: Review; size?: number }) {
  const initials = getInitials(review);
  const colors = ['#513012','#7c3e1a','#a05225','#c4682f','#6b3a1f'];
  const color = colors[initials.charCodeAt(0) % colors.length];
  if (review.user?.avatar) {
    return (
      <div style={{ width: size, height: size, borderRadius: '50%', overflow: 'hidden', flexShrink: 0, border: '2px solid #fff', boxShadow: '0 2px 4px rgba(0,0,0,0.05)' }}>
        <Image src={review.user.avatar} alt={initials} width={size} height={size} style={{ objectFit: 'cover', width:'100%', height:'100%' }} />
      </div>
    );
  }
  return (
    <div style={{
      width: size, height: size, borderRadius: '50%', background: color, color: '#fff',
      display: 'flex', alignItems: 'center', justifyContent: 'center',
      fontSize: size * 0.38, fontWeight: 700, flexShrink: 0,
      border: '2px solid #fff', boxShadow: '0 2px 4px rgba(0,0,0,0.05)'
    }}>
      {initials}
    </div>
  );
}

// ── Skeleton Loader ──────────────────────────────────────────
function ReviewSkeleton() {
  return (
    <div className="space-y-6 animate-pulse">
      <div className="bg-gray-50 rounded-2xl p-4 border border-gray-100">
        <div className="h-10 bg-gray-200 rounded-lg w-full mb-3" />
        <div className="flex gap-2">
          <div className="h-8 w-16 bg-gray-200 rounded-full" />
          <div className="h-8 w-24 bg-gray-200 rounded-full ml-auto" />
        </div>
      </div>
      <div className="flex justify-between items-center">
        <div className="h-6 w-32 bg-gray-200 rounded" />
        <div className="h-8 w-24 bg-gray-200 rounded" />
      </div>
      {[1, 2, 3].map(i => (
        <div key={i} className="flex gap-3 pb-4 border-b border-gray-50">
          <div className="w-10 h-10 rounded-full bg-gray-200 shrink-0" />
          <div className="flex-1 space-y-2">
            <div className="flex gap-2 items-center">
              <div className="h-4 w-24 bg-gray-200 rounded" />
              <div className="h-3 w-12 bg-gray-200 rounded" />
            </div>
            <div className="h-3 w-full bg-gray-200 rounded" />
            <div className="h-3 w-5/6 bg-gray-200 rounded" />
          </div>
        </div>
      ))}
    </div>
  );
}

// ── Emoji Picker ──────────────────────────────────────────────
const EMOJI_CATEGORIES = [
  { label: 'Smileys', icon: '😊', emojis: ['😊', '😄', '😍', '🥰', '😋', '🤤', '😂', '🤣', '😎', '🤩', '😇', '🥳', '😏', '😌', '🤗', '😋', '🤑', '🤭', '🤫', '🤔'] },
  { label: 'Food', icon: '🍕', emojis: ['🍕', '🍔', '🍣', '🍜', '🍝', '🌮', '🌯', '🥗', '🍣', '🍰', '🍩', '🍪', '☕', '🍺', '🍷', '🧃', '🥤', '🍦', '🧁', '🍳'] },
  { label: 'Hearts', icon: '❤️', emojis: ['❤️', '🧡', '💛', '💚', '💙', '💜', '🖤', '🤍', '💕', '💖', '💗', '💘', '💝', '♥️', '💯', '🔥', '✨', '🌟', '⭐', '🎉'] },
  { label: 'Hands', icon: '👍', emojis: ['👍', '👎', '👏', '🙌', '💪', '🤝', '👋', '✌️', '🤞', '🤟', '🫶', '🤲', '🫡', '🫰', '✊', '👊', '🤛', '🤜', '🙏', '👐'] },
  { label: 'Places', icon: '🏠', emojis: ['🏠', '🏢', '🗼', '🏰', '🎪', '🎭', '🎨', '🎬', '🎤', '🎧', '🎵', '🎶', '🎮', '🎯', '🏆', '🎪', '🌟', '💎', '🎈', '🎁'] },
];

function EmojiPicker({ onSelect, onClose }: { onSelect: (emoji: string) => void; onClose: () => void }) {
  const [activeCategory, setActiveCategory] = useState(0);

  return (
    <div className="absolute bottom-full left-0 mb-2 bg-white border border-gray-200 rounded-2xl shadow-2xl z-50 w-80" onClick={(e) => e.stopPropagation()}>
      {/* Header */}
      <div className="px-3 pt-3 pb-2 border-b border-gray-100">
        <div className="flex items-center justify-between mb-2">
          <span className="text-xs font-semibold text-gray-500 uppercase tracking-wider">Emoji</span>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600 p-0.5">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M18 6L6 18M6 6l12 12" /></svg>
          </button>
        </div>
        {/* Category Tabs */}
        <div className="flex gap-0.5 overflow-x-auto">
          {EMOJI_CATEGORIES.map((cat, i) => (
            <button
              key={i}
              onClick={() => setActiveCategory(i)}
              className={`flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap transition-colors ${
                activeCategory === i ? 'bg-secondary/10 text-secondary' : 'text-gray-500 hover:bg-gray-100'
              }`}
            >
              <span className="text-sm">{cat.icon}</span>
              <span className="hidden sm:inline">{cat.label}</span>
            </button>
          ))}
        </div>
      </div>
      {/* Emoji Grid */}
      <div className="p-3 grid grid-cols-8 gap-0.5 max-h-48 overflow-y-auto">
        {EMOJI_CATEGORIES[activeCategory].emojis.map((emoji, i) => (
          <button
            key={`${emoji}-${i}`}
            onClick={() => onSelect(emoji)}
            className="text-xl p-1.5 rounded-lg hover:bg-gray-100 transition-colors text-center active:scale-90"
          >
            {emoji}
          </button>
        ))}
      </div>
    </div>
  );
}

// ── Compose Box (Facebook-style) ──────────────────────────────
function ComposeBox({
  placeholder, onSubmit, onCancel, showName = false, showRating = false, compact = false,
  captchaAction,
}: {
  placeholder: string;
  onSubmit: (data: { name: string; text: string; rating: number; photos: File[] }) => Promise<void>;
  onCancel?: () => void;
  showName?: boolean; showRating?: boolean; compact?: boolean;
  /**
   * The captcha action this box's submit uses (`apiPostWithCaptcha`), e.g.
   * "review_submit" or "review_reply". Renders the visible widget for signed-out
   * visitors — a signed-in visitor skips the captcha, so a widget would only be
   * decoration for them.
   */
  captchaAction?: string;
}) {
  const { token: authToken } = useAuth();
  // The session is restored from localStorage after hydration, so the captcha
  // decision has to wait for it — otherwise the signed-in client render drops
  // the widget the server sent (this route hydrates behind a Suspense boundary).
  const hydrated = useHydrated();
  const [focused, setFocused] = useState(!compact);
  const [name, setName] = useState('');
  const [text, setText] = useState('');
  const [rating, setRating] = useState(0);
  const [hovered, setHovered] = useState(0);
  const [photos, setPhotos] = useState<File[]>([]);
  const [previews, setPreviews] = useState<string[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [showEmojiPicker, setShowEmojiPicker] = useState(false);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const RATING_LABELS: Record<number, { label: string; color: string }> = {
    1: { label: 'Poor', color: '#dc2626' },
    2: { label: 'Fair', color: '#ea580c' },
    3: { label: 'Good', color: '#d97706' },
    4: { label: 'Very Good', color: '#16a34a' },
    5: { label: 'Excellent', color: '#059669' },
  };

  const handleEmojiSelect = (emoji: string) => {
    const textarea = textareaRef.current;
    if (textarea) {
      const start = textarea.selectionStart;
      const end = textarea.selectionEnd;
      const newText = text.slice(0, start) + emoji + text.slice(end);
      setText(newText);
      setTimeout(() => {
        textarea.selectionStart = textarea.selectionEnd = start + emoji.length;
        textarea.focus();
      }, 0);
    } else {
      setText(prev => prev + emoji);
    }
  };

  const handlePhotoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []);
    const newPhotos = [...photos, ...files].slice(0, 6);
    const newPreviews = newPhotos.map(f => URL.createObjectURL(f));
    setPhotos(newPhotos);
    setPreviews(newPreviews);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const removePhoto = (index: number) => {
    URL.revokeObjectURL(previews[index]);
    setPhotos(p => p.filter((_, j) => j !== index));
    setPreviews(p => p.filter((_, j) => j !== index));
  };

  const handleSubmit = async () => {
    if (showRating && rating === 0) { setError('Please select a rating.'); return; }
    if (!text.trim()) { setError('Please write something.'); return; }
    setError('');
    setSubmitting(true);
    try {
      await onSubmit({ name, text, rating, photos });
      setName(''); setText(''); setRating(0);
      setPhotos([]); setPreviews([]);
      if (compact) setFocused(false);
    } catch (e: any) {
      setError(e?.message ?? 'Something went wrong.');
    } finally {
      setSubmitting(false);
    }
  };

  const hasContent = text.trim() || photos.length > 0;
  const canSubmit = hasContent && (!showRating || rating > 0);

  return (
    <div className="w-full">
      <div className="bg-white border border-gray-200 rounded-2xl shadow-sm transition-all duration-200 focus-within:border-secondary/40 focus-within:shadow-md">
        {/* Top section: Name input (shown when focused) */}
        {focused && showName && (
          <div className="px-4 pt-3">
            <input
              value={name}
              onChange={e => setName(e.target.value)}
              placeholder="Your name (optional)"
              className="w-full text-sm px-3 py-2 bg-gray-50 rounded-xl outline-none focus:bg-white focus:ring-2 focus:ring-secondary/20 text-gray-700 placeholder:text-gray-400 transition-all"
            />
          </div>
        )}

        {/* Star Rating (shown when focused) */}
        {focused && showRating && (
          <div className="px-4 pt-3">
            <div className="flex items-center gap-3">
              <div className="flex gap-1">
                {[1, 2, 3, 4, 5].map(i => (
                  <button
                    key={i}
                    type="button"
                    onClick={() => setRating(i)}
                    onMouseEnter={() => setHovered(i)}
                    onMouseLeave={() => setHovered(0)}
                    className="transition-all hover:scale-125 focus:outline-none active:scale-95"
                  >
                    <svg width="28" height="28" viewBox="0 0 24 24" fill={i <= (hovered || rating) ? '#f59e0b' : 'none'} stroke={i <= (hovered || rating) ? '#f59e0b' : '#d1d5db'} strokeWidth="2">
                      <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" />
                    </svg>
                  </button>
                ))}
              </div>
              {(hovered || rating) > 0 && (
                <span
                  className="text-sm font-semibold px-2.5 py-0.5 rounded-full"
                  style={{
                    color: RATING_LABELS[hovered || rating].color,
                    backgroundColor: `${RATING_LABELS[hovered || rating].color}15`,
                  }}
                >
                  {RATING_LABELS[hovered || rating].label}
                </span>
              )}
            </div>
          </div>
        )}

        {/* Textarea */}
        <div className="px-4 py-3">
          <textarea
            ref={textareaRef}
            value={text}
            onChange={e => setText(e.target.value)}
            onFocus={() => setFocused(true)}
            placeholder={focused ? placeholder : 'Share your experience...'}
            rows={focused ? 4 : 2}
            className="w-full resize-none bg-transparent outline-none text-sm text-gray-800 placeholder:text-gray-400 transition-all leading-relaxed"
          />
        </div>

        {/* Photo Previews */}
        {previews.length > 0 && (
          <div className="px-4 pb-2">
            <div className="relative bg-gray-50 rounded-xl p-3 border border-gray-100">
              <div className="flex gap-2 overflow-x-auto pb-1">
                {previews.map((src, i) => (
                  <div key={i} className="relative shrink-0 group">
                    <img
                      src={src}
                      alt="Upload preview"
                      className="w-20 h-20 object-cover rounded-xl border border-gray-200"
                    />
                    <button
                      onClick={() => removePhoto(i)}
                      className="absolute top-1 right-1 w-6 h-6 bg-red-500 text-white rounded-full text-xs flex items-center justify-center shadow-lg opacity-0 group-hover:opacity-100 transition-opacity hover:bg-red-600 z-10"
                    >
                      ✕
                    </button>
                    <div className="absolute bottom-0 left-0 right-0 h-1 bg-gray-200 rounded-b-xl overflow-hidden">
                      <div className="h-full bg-green-500 w-full" />
                    </div>
                  </div>
                ))}
                {photos.length < 6 && (
                  <button
                    onClick={() => fileInputRef.current?.click()}
                    className="w-20 h-20 shrink-0 rounded-xl border-2 border-dashed border-gray-300 flex items-center justify-center text-gray-400 hover:border-secondary hover:text-secondary transition-colors"
                  >
                    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                      <path d="M12 5v14M5 12h14" />
                    </svg>
                  </button>
                )}
              </div>
              <p className="text-[10px] text-gray-400 mt-2 text-center">
                {photos.length}/6 photos max
              </p>
            </div>
          </div>
        )}

        {/* Toolbar */}
        {focused && (
          <div className="px-4 py-3 border-t border-gray-100 bg-gray-50/50">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-1">
                {/* Photo Upload Button */}
                <button
                  onClick={() => fileInputRef.current?.click()}
                  className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-sm text-gray-600 hover:bg-white hover:shadow-sm transition-all"
                  title="Add photos"
                >
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="text-green-600">
                    <rect x="3" y="3" width="18" height="18" rx="2" />
                    <circle cx="8.5" cy="8.5" r="1.5" fill="currentColor" stroke="none" />
                    <path d="M21 15l-5-5L5 21" />
                  </svg>
                  <span className="hidden sm:inline text-xs font-medium">Photo</span>
                </button>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  multiple
                  className="hidden"
                  onChange={handlePhotoUpload}
                />

                {/* Emoji Button */}
                <div className="relative">
                  <button
                    onClick={() => setShowEmojiPicker(!showEmojiPicker)}
                    className={`flex items-center gap-1.5 px-3 py-2 rounded-xl text-sm transition-all ${
                      showEmojiPicker
                        ? 'bg-secondary/10 text-secondary shadow-sm'
                        : 'text-gray-600 hover:bg-white hover:shadow-sm'
                    }`}
                    title="Add emoji"
                  >
                    <span className="text-lg">😊</span>
                    <span className="hidden sm:inline text-xs font-medium">Emoji</span>
                  </button>
                  {showEmojiPicker && (
                    <EmojiPicker
                      onSelect={handleEmojiSelect}
                      onClose={() => setShowEmojiPicker(false)}
                    />
                  )}
                </div>

                {/* Character count */}
                <span className="text-[10px] text-gray-400 ml-2 hidden sm:inline">
                  {text.length > 0 ? `${text.length} characters` : ''}
                </span>
              </div>

              <div className="flex items-center gap-2">
                {onCancel && (
                  <button
                    onClick={() => { onCancel(); if (compact) setFocused(false); }}
                    className="px-4 py-2 rounded-xl text-sm font-medium text-gray-600 hover:bg-gray-200 transition-colors"
                  >
                    Cancel
                  </button>
                )}
                <button
                  onClick={handleSubmit}
                  disabled={submitting || !canSubmit}
                  className="px-5 py-2 rounded-xl text-sm font-semibold bg-gradient-to-r from-secondary to-[#8B4513] text-white hover:from-[#3d2209] hover:to-[#8B4513] disabled:opacity-40 disabled:cursor-not-allowed transition-all shadow-sm hover:shadow-md active:scale-95"
                >
                  {submitting ? (
                    <span className="flex items-center gap-2">
                      <svg className="animate-spin h-4 w-4" viewBox="0 0 24 24">
                        <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none" />
                        <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                      </svg>
                      Posting...
                    </span>
                  ) : (
                    'Post Review'
                  )}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Error */}
      {error && (
        <div className="flex items-center gap-2 text-red-500 text-xs mt-2 px-2">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <circle cx="12" cy="12" r="10" />
            <path d="M12 8v4M12 16h.01" />
          </svg>
          {error}
        </div>
      )}

      {/* Visible widget for the captcha this submit actually sends. */}
      {captchaAction && hydrated && !authToken && (
        <CaptchaField action={captchaAction} className="items-center mt-3" />
      )}

      {/* reCAPTCHA */}
      <p className="text-[10px] text-gray-400 text-center mt-3 leading-relaxed">
        Protected by reCAPTCHA —{" "}
        <a href="https://policies.google.com/privacy" target="_blank" rel="noopener noreferrer" className="underline hover:text-gray-600">Privacy</a>{" "}
        &amp;{" "}
        <a href="https://policies.google.com/terms" target="_blank" rel="noopener noreferrer" className="underline hover:text-gray-600">Terms</a> apply.
      </p>
    </div>
  );
}

// ── Review Card ──────────────────────────────────────────────
function ReviewCard({
  review, allReviews, restaurantId, depth, onReplyPosted,
}: {
  review: Review; allReviews: Review[]; restaurantId: number; depth: number; onReplyPosted: () => void;
}) {
  const [replyOpen, setReplyOpen] = useState(false);
  const [showReplies, setShowReplies] = useState(true);
  const directReplies = allReviews.filter(r => Number(r.parent) === Number(review.id));

  const { token } = useAuth();

  const handleReply = async ({ name, text }: { name: string; text: string; rating: number; photos: File[] }) => {
    const namePrefix = name.trim() ? `[${name.trim()}] ` : '[Anonymous] ';
    const payload = JSON.stringify({
      restaurant: restaurantId, parent: review.id,
      review: `${namePrefix}${text.trim()}`, is_published: true,
    });
    
    const res = await apiPostWithCaptcha(
      `${BASE_URL}/api/v1/restaurant-reviews/`,
      payload, 'review_reply', token
    );
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err?.detail ?? 'Failed to post reply.');
    }
    setReplyOpen(false);
    onReplyPosted();
  };

  return (
    <div className={`flex gap-3 ${depth > 0 ? 'mt-4' : 'py-5 border-b border-gray-100 last:border-0'}`}>
      <Avatar review={review} size={depth === 0 ? 38 : 28} />

      <div className="flex-1 min-w-0">
        <div className="flex items-baseline gap-2 flex-wrap">
          <span className="text-sm font-semibold text-gray-800">{getDisplayName(review)}</span>
          <span className="text-xs text-gray-400">{timeAgo(review.created_on)}</span>
          {depth === 0 && review.rating > 0 && <Stars count={review.rating} size={12} />}
        </div>

        <p className="text-sm text-gray-600 mt-1 leading-relaxed">{getReviewText(review)}</p>

        {review.photos?.length > 0 && (
          <div className="flex gap-2 flex-wrap mt-3">
            {review.photos.map(p => (
              <Image key={p.id}
                src={p.photo_url.startsWith('http') ? p.photo_url : `${BASE_URL}${p.photo_url}`}
                alt="review photo" width={200} height={200}
                className="w-20 h-20 object-cover rounded-xl border border-gray-100 shadow-sm"
              />
            ))}
          </div>
        )}

        <div className="flex items-center gap-4 mt-3">
          {depth < MAX_DEPTH && (
            <button onClick={() => setReplyOpen(!replyOpen)}
              className="text-xs font-semibold text-secondary hover:text-[#3d2209] transition-colors">
              ↩ Reply
            </button>
          )}
          {directReplies.length > 0 && (
            <button onClick={() => setShowReplies(!showReplies)}
              className="text-xs font-semibold text-gray-500 hover:underline">
              {showReplies ? `▲ Hide ${directReplies.length} repl${directReplies.length > 1 ? 'ies' : 'y'}` : `▼ ${directReplies.length} repl${directReplies.length > 1 ? 'ies' : 'y'}`}
            </button>
          )}
        </div>

        {replyOpen && (
          <div className="mt-4 pl-2">
            <ComposeBox
              placeholder="Add a reply..." onSubmit={handleReply} onCancel={() => setReplyOpen(false)}
              showName compact={false} captchaAction="review_reply"
            />
          </div>
        )}

        {showReplies && directReplies.length > 0 && (
          <div className="mt-4 pl-4 border-l-2 border-gray-100 space-y-4">
            {directReplies.map(reply => (
              <ReviewCard key={reply.id} review={reply} allReviews={allReviews}
                restaurantId={restaurantId} depth={depth + 1} onReplyPosted={onReplyPosted} />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

// ── Main ─────────────────────────────────────────────────────
export default function ReviewSection({ restaurantId }: Props) {
  const { token } = useAuth();
  const [reviews, setReviews] = useState<Review[]>([]);
  const [initialLoading, setInitialLoading] = useState(true);
  const [showAll, setShowAll] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [sortBy, setSortBy] = useState<'newest' | 'top'>('newest');

  const fetchReviews = useCallback(async (bustCache = false) => {
    try {
      if (!bustCache) setInitialLoading(true);
      const ts = bustCache ? `&_t=${Date.now()}` : '';
      const res = await fetch(`${BASE_URL}/api/v1/restaurant-reviews/?restaurant=${restaurantId}&page_size=200${ts}`, { cache: 'no-store' });
      if (!res.ok) return;
      const data = await res.json();
      // The list response already embeds nested replies (prefetched server-side),
      // so no per-review detail fetches are needed — one request total.
      const topLevelReviews = data.results ?? [];

      const allReviews: Review[] = [];
      topLevelReviews.forEach((r: Review & { replies?: Review[] }) => {
        allReviews.push(r);
        if (r.replies?.length) r.replies.forEach(reply => allReviews.push(reply));
      });

      setReviews(allReviews);
    } catch (e) {
      console.error(e);
    } finally {
      setInitialLoading(false);
    }
  }, [restaurantId]);

  useEffect(() => { fetchReviews(); }, [fetchReviews]);

  const topLevel = reviews.filter(r => r.parent === null || r.parent === undefined);
  const avgRating = topLevel.length ? topLevel.reduce((s, r) => s + r.rating, 0) / topLevel.length : null;

  const sorted = [...topLevel].sort((a, b) => {
    if (sortBy === 'newest') return new Date(b.created_on).getTime() - new Date(a.created_on).getTime();
    return b.rating - a.rating;
  });
  const visible = showAll ? sorted : sorted.slice(0, INITIAL_SHOW);

  const handleSubmit = async ({ name, text, rating, photos }: { name: string; text: string; rating: number; photos: File[] }) => {
    const namePrefix = name.trim() ? `[${name.trim()}] ` : '[Anonymous] ';
    const payload = JSON.stringify({
      restaurant: restaurantId, rating,
      review: `${namePrefix}${text.trim()}`, is_published: true,
    });

    const res = await apiPostWithCaptcha(`${BASE_URL}/api/v1/restaurant-reviews/`, payload, 'review_submit', token);
    
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err?.detail ?? JSON.stringify(err));
    }
    
    const created = await res.json();
    if (photos.length > 0) {
      await Promise.all(photos.map(file => uploadPhoto(created.id, file, token)));
    }
    
    setSubmitted(true);
    setTimeout(() => setSubmitted(false), 3000);
    fetchReviews(true);
  };

  if (initialLoading) return <div className="mt-12"><ReviewSkeleton /></div>;

  return (
    <div className="mt-12">
    
      <div className="mb-8">
        <ComposeBox placeholder="Share your experience..." onSubmit={handleSubmit} showName showRating captchaAction="review_submit" />
        {submitted && (
          <p className="text-green-600 text-xs mt-3 font-medium text-center animate-pulse">✓ Review submitted! Thank you!</p>
        )}
      </div>

      {/* ── Header row ── */}
      <div className="flex items-center justify-between mb-6 flex-wrap gap-3">
        <div className="flex items-center gap-3">
          <h2 className="text-lg font-bold text-gray-900 tracking-tight">Reviews</h2>
          {topLevel.length > 0 && (
            <span className="bg-secondary/10 text-secondary text-xs font-bold px-2.5 py-1 rounded-full">
              {topLevel.length}
            </span>
          )}
          {avgRating && (
            <div className="flex items-center gap-1.5 ml-1">
              <Stars count={Math.round(avgRating)} size={14} />
              <span className="text-sm font-semibold text-gray-700">{avgRating.toFixed(1)}</span>
            </div>
          )}
        </div>

        <div className="flex items-center gap-1.5 text-sm bg-gray-50 border border-gray-200 rounded-full px-3 py-1">
          <span className="text-xs text-gray-500">Sort:</span>
          <select value={sortBy} onChange={e => setSortBy(e.target.value as typeof sortBy)}
            className="text-xs font-semibold text-gray-700 bg-transparent border-none outline-none cursor-pointer pr-1">
            <option value="newest">Most recent</option>
            <option value="top">Top rated</option>
          </select>
        </div>
      </div>

      {/* ── Reviews list ── */}
      {topLevel.length === 0 ? (
        <div className="text-center py-12 bg-gray-50 rounded-2xl border border-gray-100">
          <p className="text-4xl mb-3">💬</p>
          <p className="text-secondary text-sm font-medium">No reviews yet. Be the first!</p>
        </div>
      ) : (
        <div>
          <div className="divide-y divide-gray-100">
            {visible.map(r => (
              <ReviewCard key={r.id} review={r} allReviews={reviews}
                restaurantId={restaurantId} depth={0}                onReplyPosted={() => fetchReviews(true)} />
            ))}
          </div>

          {topLevel.length > INITIAL_SHOW && (
            <button onClick={() => setShowAll(!showAll)}
              className="mt-6 w-full py-2.5 rounded-xl border border-gray-200 text-sm font-semibold text-gray-600 hover:bg-gray-50 transition-colors">
              {showAll ? '▲ Show less' : `▼ Show all ${topLevel.length} reviews`}
            </button>
          )}
        </div>
      )}
    </div>
  );
}