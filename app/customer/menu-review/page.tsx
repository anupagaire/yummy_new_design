'use client';

import { useState, useEffect } from 'react';
import { apiFetch } from '@/lib/api';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import {
  CheckCircle2, AlertCircle, Loader2, Star, MessageSquare,
  Pencil, Trash2, X, ChevronLeft, ChevronRight, ExternalLink,
  MapPin, UtensilsCrossed,
} from 'lucide-react';
import Image from "next/image";

interface ReviewUser   { id: number; email: string; first_name: string; last_name: string; }
interface ReviewPhoto  { id: number; object_id: number; photo_url: string | null; }
interface MenuReview   {
  id: number; menu: number; restaurant: number; user: ReviewUser;
  parent: number | null; rating: number; review: string;
  is_published: boolean; photos: ReviewPhoto[]; created_on: string; updated_on: string;
  menu_name?: string; menu_price?: string; menu_photo_url?: string | null;
  restaurant_name?: string; restaurant_city?: string;
}

function Alert({ type, msg }: { type: 'success' | 'error'; msg: string }) {
  return (
    <div className={`flex items-center gap-3 p-3 rounded-xl text-sm border ${
      type === 'success' ? 'bg-green-50 border-green-200 text-green-700' : 'bg-red-50 border-red-200 text-red-700'
    }`}>
      {type === 'success' ? <CheckCircle2 className="w-4 h-4 shrink-0" /> : <AlertCircle className="w-4 h-4 shrink-0" />}
      <span className="text-black">{msg}</span>
    </div>
  );
}

function StarRating({ value, onChange, readonly = false }: { value: number; onChange?: (v: number) => void; readonly?: boolean }) {
  const [hovered, setHovered] = useState(0);
  return (
    <div className="flex gap-0.5">
      {[1,2,3,4,5].map(n => (
        <button key={n} type="button" disabled={readonly}
          onClick={() => onChange?.(n)}
          onMouseEnter={() => !readonly && setHovered(n)}
          onMouseLeave={() => !readonly && setHovered(0)}
          className={readonly ? 'cursor-default' : 'cursor-pointer'}>
          <Star className={`w-4 h-4 transition-colors ${n <= (hovered || value) ? 'fill-amber-400 text-amber-400' : 'fill-gray-200 text-gray-200'}`} />
        </button>
      ))}
    </div>
  );
}

function formatDate(iso: string) {
  return new Date(iso).toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' });
}

function EditReviewModal({ review, onClose, onSaved }: { review: MenuReview; onClose: () => void; onSaved: (u: MenuReview) => void }) {
  const [rating, setRating] = useState(review.rating);
  const [text,   setText]   = useState(review.review);
  const [saving, setSaving] = useState(false);
  const [error,  setError]  = useState('');

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rating) { setError('Please select a rating.'); return; }
    setSaving(true); setError('');
    try {
      const res = await apiFetch(`/api/v1/menu-reviews/${review.id}/`, { method: 'PATCH', body: JSON.stringify({ rating, review: text }) });
      const raw = await res.json();
      if (!res.ok) throw new Error(raw?.detail ?? JSON.stringify(raw));
      onSaved(raw.data ?? raw);
    } catch (err: any) { setError(err.message || 'Failed to update review.'); }
    finally { setSaving(false); }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/30 px-4" onClick={e => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="bg-white rounded-2xl shadow-xl w-full max-w-md p-6 space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold text-black">Edit Review</h2>
          <button onClick={onClose} className="text-black/50 hover:text-black"><X className="w-5 h-5" /></button>
        </div>
        {error && <Alert type="error" msg={error} />}
        <form onSubmit={handleSave} className="space-y-4">
          <div className="space-y-1">
            <Label className="text-black">Rating <span className="text-red-500">*</span></Label>
            <StarRating value={rating} onChange={setRating} />
          </div>
          <div className="space-y-1">
            <Label htmlFor="review-text" className="text-black">Review</Label>
            <Textarea id="review-text" name="review" rows={4} value={text} onChange={e => setText(e.target.value)} placeholder="Share your experience…" className="resize-none border-black/20 focus:border-black" />
          </div>
          <div className="flex gap-3">
            <Button type="button" variant="outline" className="flex-1 border-black/20 text-black hover:bg-black/5" onClick={onClose} disabled={saving}>Cancel</Button>
            <Button type="submit" disabled={saving} className="flex-1 bg-black hover:bg-black/80 text-white">
              {saving ? <><Loader2 className="mr-2 w-4 h-4 animate-spin" /> Saving…</> : 'Save Changes'}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}

function DeleteConfirmModal({ reviewId, onClose, onDeleted }: { reviewId: number; onClose: () => void; onDeleted: (id: number) => void }) {
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState('');

  const handleDelete = async () => {
    setDeleting(true); setError('');
    try {
      const res = await apiFetch(`/api/v1/menu-reviews/${reviewId}/`, { method: 'DELETE' });
      if (res.status !== 204 && !res.ok) { const raw = await res.json().catch(() => ({})); throw new Error(raw?.detail ?? 'Failed to delete.'); }
      onDeleted(reviewId);
    } catch (err: any) { setError(err.message); }
    finally { setDeleting(false); }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/30 px-4" onClick={e => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="bg-white rounded-2xl shadow-xl w-full max-w-sm p-6 space-y-4">
        <h2 className="text-lg font-semibold text-black">Delete Review?</h2>
        <p className="text-sm text-black/60">This action cannot be undone.</p>
        {error && <Alert type="error" msg={error} />}
        <div className="flex gap-3">
          <Button variant="outline" className="flex-1 border-black/20 text-black hover:bg-black/5" onClick={onClose} disabled={deleting}>Cancel</Button>
          <Button className="flex-1 bg-red-600 hover:bg-red-700 text-white" onClick={handleDelete} disabled={deleting}>
            {deleting ? <><Loader2 className="mr-2 w-4 h-4 animate-spin" /> Deleting…</> : 'Delete'}
          </Button>
        </div>
      </div>
    </div>
  );
}

function ReviewCard({
  review, onEdit, onDelete,
}: {
  review: MenuReview;
  onEdit: (r: MenuReview) => void;
  onDelete: (id: number) => void;
}) {
  const menuPhoto = review.menu_photo_url ?? null;

  return (
    <div className="bg-white rounded-xl border border-gray-100 overflow-hidden hover:shadow-md transition-shadow">
      {/* Top Section - Image + Info */}
      <div className="flex gap-3 p-3">
        <div className="w-20 h-20 shrink-0 bg-gray-100 rounded-lg overflow-hidden relative">
          {menuPhoto ? (
            <Image 
              src={menuPhoto} 
              alt={review.menu_name ?? 'Menu item'}
              width={80}
              height={80}
              className="w-full h-full object-cover"
            />
          ) : (
            <div className="w-full h-full flex items-center justify-center bg-gray-50">
              <UtensilsCrossed className="w-6 h-6 text-black/30" />
            </div>
          )}
        </div>
        
        <div className="flex-1 min-w-0">
          <div className="flex items-start justify-between gap-2">
            <h3 className="font-semibold text-sm text-black truncate">
              {review.menu_name ?? `Menu #${review.menu}`}
            </h3>
            {review.menu_price && (
              <span className="text-xs font-medium text-black/60 shrink-0 bg-black/5 px-2 py-0.5 rounded">
                Rs.{parseFloat(review.menu_price).toFixed(0)}
              </span>
            )}
          </div>
          
          {review.restaurant_name && (
            <div className="flex items-center gap-1 text-xs text-black/50 mt-0.5">
              <MapPin className="w-3 h-3 shrink-0" />
              <span className="truncate">{review.restaurant_name}</span>
            </div>
          )}
          
          <div className="flex items-center gap-2 mt-1">
            <StarRating value={review.rating} readonly />
            <span className="text-[10px] text-black/40">{formatDate(review.created_on)}</span>
          </div>
        </div>
        
        <div className="flex flex-col gap-1 shrink-0">
          <button 
            onClick={() => onEdit(review)} 
            className="p-1.5 rounded-lg text-black/40 hover:text-black hover:bg-black/5 transition-colors"
          >
            <Pencil className="w-3.5 h-3.5" />
          </button>
          <button 
            onClick={() => onDelete(review.id)} 
            className="p-1.5 rounded-lg text-black/40 hover:text-red-500 hover:bg-red-50 transition-colors"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Review Text */}
      {review.review ? (
        <div className="px-3 pb-2">
          <p className="text-sm text-black/70 leading-relaxed line-clamp-2">{review.review}</p>
        </div>
      ) : (
        <div className="px-3 pb-2">
          <p className="text-xs text-black/30 italic">No written review.</p>
        </div>
      )}

      {/* Photos */}
      {review.photos?.filter(p => p.photo_url).length > 0 && (
        <div className="px-3 pb-2 flex gap-1.5 flex-wrap">
          {review.photos.filter(p => p.photo_url).slice(0, 3).map(p => (
            <Image 
              key={p.id} 
              src={p.photo_url!} 
              alt="Review photo" 
              width={40}
              height={40}
              className="w-10 h-10 rounded-lg object-cover border border-gray-100"
            />
          ))}
          {review.photos.filter(p => p.photo_url).length > 3 && (
            <div className="w-10 h-10 rounded-lg bg-black/5 flex items-center justify-center text-[10px] font-medium text-black/40">
              +{review.photos.filter(p => p.photo_url).length - 3}
            </div>
          )}
        </div>
      )}

      {/* Footer */}
      <div className="px-3 py-2 border-t border-gray-50 flex items-center gap-2">
        {!review.is_published && (
          <span className="text-[10px] font-medium text-amber-600 bg-amber-50 px-2 py-0.5 rounded-full">
            Pending
          </span>
        )}
        {review.is_published && (
          <span className="text-[10px] font-medium text-green-600 bg-green-50 px-2 py-0.5 rounded-full">
            Published
          </span>
        )}
        <a 
          href="/restaurants" 
          target="_blank" 
          rel="noopener noreferrer" 
          className="ml-auto text-[10px] text-black/40 hover:text-black flex items-center gap-1"
        >
          View <ExternalLink className="w-3 h-3" />
        </a>
      </div>
    </div>
  );
}

export default function CustomerReviewsPage() {
  const [loading,       setLoading]       = useState(true);
  const [reviews,       setReviews]       = useState<MenuReview[]>([]);
  const [count,         setCount]         = useState(0);
  const [page,          setPage]          = useState(1);
  const [pageError,     setPageError]     = useState('');
  const [editTarget,    setEditTarget]    = useState<MenuReview | null>(null);
  const [deleteTarget,  setDeleteTarget]  = useState<number | null>(null);
  const [globalSuccess, setGlobalSuccess] = useState('');

  const PAGE_SIZE  = 10;
  const totalPages = Math.ceil(count / PAGE_SIZE);

  useEffect(() => {
    const load = async () => {
      setLoading(true);
      setPageError('');
      try {
        const stored = localStorage.getItem('user');
        const me     = stored ? JSON.parse(stored) : null;

        const res = await apiFetch(`/api/v1/menu-reviews/?page=${page}&page_size=100`);
        const raw = await res.json();
        if (!res.ok) throw new Error(raw?.detail ?? 'Failed to load reviews');

        let all: MenuReview[] = Array.isArray(raw) ? raw : (raw.results ?? raw.data ?? []);
        if (me?.id) all = all.filter(r => r.user?.id === me.id);

        setReviews(all);
        setCount(all.length);

      } catch (err: any) {
        setPageError(err.message || 'Failed to load reviews');
      } finally {
        setLoading(false);
      }
    };
    load();
  }, [page]);

  const handleSaved = (updated: MenuReview) => {
    setReviews(prev => prev.map(r => r.id === updated.id ? updated : r));
    setEditTarget(null);
    setGlobalSuccess('Review updated successfully!');
    setTimeout(() => setGlobalSuccess(''), 3000);
  };

  const handleDeleted = (id: number) => {
    setReviews(prev => prev.filter(r => r.id !== id));
    setCount(c => c - 1);
    setDeleteTarget(null);
    setGlobalSuccess('Review deleted.');
    setTimeout(() => setGlobalSuccess(''), 3000);
  };

  const paged = reviews.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  return (
    <>
      {editTarget && <EditReviewModal review={editTarget} onClose={() => setEditTarget(null)} onSaved={handleSaved} />}
      {deleteTarget !== null && <DeleteConfirmModal reviewId={deleteTarget} onClose={() => setDeleteTarget(null)} onDeleted={handleDeleted} />}

      <div className="max-w-full px-4 sm:px-6 py-4 space-y-4">
        {/* Header */}
        <div>
          <h1 className="text-2xl font-bold text-black">My Reviews</h1>
          <p className="text-sm text-black/50 mt-0.5">
            {count > 0 ? `${count} review${count !== 1 ? 's' : ''} posted` : 'Manage your menu reviews'}
          </p>
        </div>

        {globalSuccess && <Alert type="success" msg={globalSuccess} />}

        {/* Content */}
        <div>
          {loading && (
            <div className="flex justify-center items-center py-16">
              <Loader2 className="w-8 h-8 animate-spin text-black/30" />
            </div>
          )}
          
          {!loading && pageError && <Alert type="error" msg={pageError} />}
          
          {!loading && !pageError && reviews.length === 0 && (
            <div className="flex flex-col items-center justify-center py-16 text-center space-y-3">
              <Star className="w-12 h-12 text-black/10" />
              <p className="text-black font-medium">No reviews yet</p>
              <p className="text-sm text-black/50">Your menu reviews will appear here once you post them.</p>
              <a href="/restaurants" target="_blank" rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 text-sm text-black/60 hover:text-black font-medium mt-1">
                <ExternalLink className="w-4 h-4" /> Browse Restaurants
              </a>
            </div>
          )}
          
          {!loading && !pageError && paged.length > 0 && (
            <>
              {/* 2-Column Grid */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {paged.map(r => (
                  <ReviewCard
                    key={r.id}
                    review={r}
                    onEdit={setEditTarget}
                    onDelete={setDeleteTarget}
                  />
                ))}
              </div>
              
              {/* Pagination */}
              {totalPages > 1 && (
                <div className="flex items-center justify-between pt-4 border-t border-black/5 mt-4">
                  <Button 
                    variant="outline" 
                    size="sm" 
                    disabled={page === 1} 
                    onClick={() => setPage(p => p - 1)} 
                    className="border-black/20 text-black hover:bg-black/5"
                  >
                    <ChevronLeft className="w-4 h-4" /> Previous
                  </Button>
                  <span className="text-sm text-black/50">Page {page} of {totalPages}</span>
                  <Button 
                    variant="outline" 
                    size="sm" 
                    disabled={page === totalPages} 
                    onClick={() => setPage(p => p + 1)} 
                    className="border-black/20 text-black hover:bg-black/5"
                  >
                    Next <ChevronRight className="w-4 h-4" />
                  </Button>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </>
  );
}