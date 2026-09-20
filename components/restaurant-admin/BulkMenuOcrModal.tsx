'use client';

import { useState, useRef, useEffect } from 'react';
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from '@/components/ui/select';
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from '@/components/ui/table';
import { Loader2, ScanLine, Trash2, Plus, ImageIcon, X, Clock, Check } from 'lucide-react';
import { apiFetch } from '@/lib/api';
import { useRealtimeStream } from '@/components/restaurant-admin/RealtimeProvider';

interface WebImage {
  url: string;
  thumbnail: string;
  source_name: string;
}

/** One dish's search result, pushed as it lands. */
interface MenuImageFound {
  batch_id: string;
  query: string;
  status: 'ok' | 'unavailable';
  results?: WebImage[];
  reason?: string | null;
  retry_after_seconds?: number | null;
}

/** The closing tally for one batch. */
interface MenuImageSearchDone {
  batch_id: string;
  queries: string[];
  total: number;
  ok: number;
  unavailable: number;
  all_unavailable: boolean;
  reason?: string;
  retry_after_seconds?: number | null;
}

interface Category {
  id: number;
  name: string;
  status: boolean;
}

interface ParsedRow {
  id: string;
  name: string;
  price: string;
  category: number;
  include: boolean;
  // Auto image search results (Pixabay): undefined = not searched yet.
  imageUrl?: string | null;
  imageOptions?: WebImage[];
  imageLoading?: boolean;
  imageStatus?: 'ok' | 'paused' | 'error' | null;
}

interface BulkMenuOcrModalProps {
  isOpen: boolean;
  onClose: () => void;
  categories: Category[];
  restaurantId: number;
  onImported: () => Promise<void>; 
}

type OcrLang = 'eng' | 'nep' | 'eng+nep';


function parseMenuText(rawText: string): { name: string; price: string }[] {
  const lines = rawText
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean);

  const results: { name: string; price: string }[] = [];
  const priceRegex = /(?:rs\.?\s*)?(\d{2,4}(?:[.,]\d{1,2})?)\s*$/i;

  for (const line of lines) {
    const match = line.match(priceRegex);
    if (!match) continue;

    const price = match[1].replace(',', '.');
    let name = line.slice(0, match.index).trim();

    // strip leading numbering, trailing dots/dashes used as spacers
    name = name
      .replace(/^\d+[.)]\s*/, '')
      .replace(/[.\-–_]{2,}\s*$/, '')
      .replace(/[-–]\s*(rs\.?)?\s*$/i, '')
      .trim();

    if (!name || name.length < 2) continue;
    if (/^[A-Z\s]+$/.test(name) && name.length < 4) continue;

    results.push({ name, price });
  }

  return results;
}

export default function BulkMenuOcrModal({
  isOpen,
  onClose,
  categories,
  restaurantId,
  onImported,
}: BulkMenuOcrModalProps) {
  const [images, setImages] = useState<{ file: File; preview: string }[]>([]);
  const [ocrLang, setOcrLang] = useState<OcrLang>('eng');
  const [isScanning, setIsScanning] = useState(false);
  const [scanProgress, setScanProgress] = useState<{ current: number; total: number; note: string } | null>(null);
  const [rows, setRows] = useState<ParsedRow[]>([]);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitProgress, setSubmitProgress] = useState<{ done: number; total: number } | null>(null);
  const [error, setError] = useState('');
  // ── Auto image search state ────────────────────────────────────────────────
  const [imagePaused, setImagePaused] = useState<{ retryAfter: number } | null>(null);
  const [imageCountdown, setImageCountdown] = useState(0);
  const [imagePickerRow, setImagePickerRow] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  /**
   * Dish names whose photo search is still in flight.
   *
   * Keyed by name, not by batch id, on purpose: the search runs in the
   * background and reports per dish, so a result can land on the stream before
   * the POST that started it has even returned its batch id. The dish name is
   * known *before* the request, which makes this race-free.
   */
  const pendingNamesRef = useRef<Set<string>>(new Set());
  const realtime = useRealtimeStream();

  const defaultCategoryId = categories[0]?.id || 0;

  /**
   * Patch every row carrying this dish name with the photo that came back.
   *
   * Matched by name (not row id) because the server reports per *dish*, and a
   * real menu repeats names across categories — every copy gets the photo.
   */
  const applyFound = (query: string, entry: MenuImageFound) => {
    const opts = entry.status === 'ok' ? entry.results || [] : [];
    setRows((prev) =>
      prev.map((r) => {
        if (r.name.trim() !== query) return r;
        return {
          ...r,
          imageLoading: false,
          // A provider that is switched off is neither an error nor a pause —
          // the feature is simply unavailable, so the row just has no photo.
          imageStatus:
            entry.status === 'ok'
              ? 'ok'
              : entry.reason === 'rate_limit'
                ? 'paused'
                : entry.reason === 'provider_disabled'
                  ? 'ok'
                  : 'error',
          imageUrl: opts[0]?.url || null,
          imageOptions: opts,
        };
      })
    );
  };

  /**
   * Ask the server to find a photo for each row.
   *
   * This **queues** the search: the batch runs on the server's own pool and
   * reports one `menu_image_found` per dish over the realtime stream, so photos
   * appear one by one instead of a spinner sitting still for the better part of
   * a minute (50 dish names, two provider requests at a time). Rate limits
   * still report "paused" and never an error, so the import always proceeds.
   */
  const searchImagesForRows = async (targets: { id: string; name: string }[]) => {
    const names = Array.from(new Set(targets.map((t) => t.name.trim()).filter(Boolean)));
    if (!names.length) return;

    // Registered *before* the request: a result can land on the stream before
    // this POST's response arrives, and the dish name is the only thing known
    // up front. Gating on a batch id here would lose those early results.
    names.forEach((name) => pendingNamesRef.current.add(name));

    setRows((prev) =>
      prev.map((r) => (targets.some((t) => t.id === r.id) ? { ...r, imageLoading: true } : r))
    );

    try {
      const res = await apiFetch('/api/v1/menu/image-search/batch/', {
        method: 'POST',
        body: JSON.stringify({ queries: names }),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      // Nothing left to read: the results are already on their way over SSE.
    } catch {
      names.forEach((name) => pendingNamesRef.current.delete(name));
      setRows((prev) =>
        prev.map((r) =>
          targets.some((t) => t.id === r.id)
            ? { ...r, imageLoading: false, imageStatus: 'error' }
            : r
        )
      );
    }
  };

  /**
   * Photos arrive on the shared realtime stream, one event per dish.
   *
   * The stream is the caller's own channel, so two admins importing a menu at
   * the same time never see each other's rows — the pending-name set is what
   * decides whether an event is ours.
   */
  useEffect(() => {
    if (!realtime) return;

    const found = realtime.subscribe<MenuImageFound>('menu_image_found', (payload) => {
      if (!payload?.query) return;
      if (!pendingNamesRef.current.has(payload.query)) return;
      pendingNamesRef.current.delete(payload.query);
      applyFound(payload.query, payload);

      if (payload.status !== 'ok' && payload.reason === 'rate_limit') {
        // Per-dish rate limit: pause the whole search and resume it when the
        // provider's window resets. Paused is not an error — never alert.
        const retryAfter = payload.retry_after_seconds || 60;
        setImagePaused((prev) => ({
          retryAfter: Math.max(prev?.retryAfter ?? 0, retryAfter),
        }));
        setImageCountdown((prev) => Math.max(prev, retryAfter));
      }
    });

    const done = realtime.subscribe<MenuImageSearchDone>('menu_image_search_done', (payload) => {
      // A safety net only: every dish always produces exactly one `found` event,
      // so anything still pending here means that event was dropped. Scoped to
      // the batch's own dish names, because a search started while this one was
      // still running must not be finalised by it.
      const mine = (payload?.queries || []).filter((q) => pendingNamesRef.current.has(q));
      if (!mine.length) return;
      mine.forEach((q) => pendingNamesRef.current.delete(q));
      setRows((prev) =>
        prev.map((r) =>
          mine.includes(r.name.trim()) && r.imageLoading
            ? { ...r, imageLoading: false, imageStatus: 'error' }
            : r
        )
      );
    });

    return () => {
      found();
      done();
    };
  }, [realtime]);

  // Keep a fresh retry function (current rows) for the countdown + Retry button.
  const retrySearchRef = useRef<() => void>(() => {});
  retrySearchRef.current = () => {
    const targets = rows
      .filter((r) => r.imageStatus === 'paused' && r.name.trim() && r.include)
      .map((r) => ({ id: r.id, name: r.name }));
    setImagePaused(null);
    setImageCountdown(0);
    if (targets.length) searchImagesForRows(targets);
  };

  // Live countdown -> auto-resume the image search when the pause ends.
  useEffect(() => {
    if (!imagePaused) return;
    const interval = setInterval(() => {
      setImageCountdown((c) => {
        if (c <= 1) {
          clearInterval(interval);
          retrySearchRef.current();
          return 0;
        }
        return c - 1;
      });
    }, 1000);
    return () => clearInterval(interval);
  }, [imagePaused]);

  const handleFilesSelected = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (!files.length) return;

    const newImages = files.map((file) => ({
      file,
      preview: URL.createObjectURL(file),
    }));
    setImages((prev) => [...prev, ...newImages]);
    e.target.value = ''; // allow re-selecting the same file later
  };

  const removeImage = (index: number) => {
    setImages((prev) => prev.filter((_, i) => i !== index));
  };

  const runOcr = async () => {
    if (!images.length) {
      setError('Please add at least one photo of your menu first.');
      return;
    }
    setError('');
    setIsScanning(true);
    setScanProgress({ current: 0, total: images.length, note: 'Starting OCR engine...' });

    try {
  
      const Tesseract = (await import('tesseract.js')).default;
      const worker = await Tesseract.createWorker(ocrLang, 1, {
        logger: (m) => {
          if (m.status === 'recognizing text') {
            setScanProgress((prev) =>
              prev ? { ...prev, note: `Reading text (${Math.round(m.progress * 100)}%)` } : prev
            );
          }
        },
      });

      const allParsed: { name: string; price: string }[] = [];

      for (let i = 0; i < images.length; i++) {
        setScanProgress({ current: i + 1, total: images.length, note: `Scanning page ${i + 1} of ${images.length}...` });
        const { data } = await worker.recognize(images[i].file);
        allParsed.push(...parseMenuText(data.text));
      }

      await worker.terminate();

      const newRows: ParsedRow[] = allParsed.map((item, idx) => ({
        id: `ocr-${Date.now()}-${idx}`,
        name: item.name,
        price: item.price,
        category: defaultCategoryId,
        include: true,
      }));

      if (!newRows.length) {
        setError('No menu items could be detected. Try clearer, well-lit photos, or add rows manually below.');
      }

      setRows((prev) => [...prev, ...newRows]);
      if (newRows.length) {
        // Auto-fetch a best-match photo for each detected item.
        searchImagesForRows(newRows.map((r) => ({ id: r.id, name: r.name })));
      }
    } catch (err) {
      console.error('OCR failed', err);
      setError('Something went wrong while scanning. Please try again with a clearer photo.');
    } finally {
      setIsScanning(false);
      setScanProgress(null);
    }
  };

  const updateRow = (id: string, patch: Partial<ParsedRow>) => {
    setRows((prev) => prev.map((r) => (r.id === id ? { ...r, ...patch } : r)));
  };

  const removeRow = (id: string) => {
    setRows((prev) => prev.filter((r) => r.id !== id));
  };

  const addBlankRow = () => {
    setRows((prev) => [
      ...prev,
      { id: `manual-${Date.now()}`, name: '', price: '', category: defaultCategoryId, include: true },
    ]);
  };

  const handleReset = () => {
    setImages([]);
    setRows([]);
    setError('');
    setImagePaused(null);
    setImageCountdown(0);
    setImagePickerRow(null);
  };

  const handleClose = () => {
    if (isScanning || isSubmitting) return;
    handleReset();
    onClose();
  };

  const handleSubmit = async () => {
    const toSubmit = rows.filter((r) => r.include && r.name.trim() && r.price.trim());
    if (!toSubmit.length) {
      setError('No valid rows selected to add. Each row needs a name and a price.');
      return;
    }

    setIsSubmitting(true);
    setError('');
    setSubmitProgress({ done: 0, total: toSubmit.length });

    let failCount = 0;

    for (let i = 0; i < toSubmit.length; i++) {
      const row = toSubmit[i];
      try {
        const res = await apiFetch('/api/v1/menu/', {
          method: 'POST',
          body: JSON.stringify({
            restaurant: restaurantId,
            category: row.category || defaultCategoryId,
            name: row.name.trim(),
            price: row.price.trim(),
            status: true,
          }),
        });
        if (res.ok) {
          // Attach the auto-selected web image, if any.
          const menuData = await res.json().catch(() => null);
          if (row.imageUrl && menuData?.id) {
            await apiFetch('/api/v1/photo/from-url/', {
              method: 'POST',
              body: JSON.stringify({
                type: 'menu',
                object_id: menuData.id,
                url: row.imageUrl,
              }),
            }).catch(() => {});
          }
        } else {
          failCount += 1;
        }
      } catch {
        failCount += 1;
      }
      setSubmitProgress({ done: i + 1, total: toSubmit.length });
    }

    setIsSubmitting(false);
    setSubmitProgress(null);
    await onImported();

    if (failCount > 0) {
      setError(`${toSubmit.length - failCount} item(s) added. ${failCount} failed — please check them and retry.`);
    } else {
      handleReset();
      onClose();
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={handleClose}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-3xl">
        <DialogHeader>
          <DialogTitle className="text-primary flex items-center gap-2">
            <ScanLine className="w-5 h-5" /> Scan Paper Menu
          </DialogTitle>
          <DialogDescription className="text-primary/60">
            Take photos of your paper menu and we&apos;ll pull out item names and prices automatically.
            Nothing is added until you review and confirm below.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-5">
          {/* Step 1: photos */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <p className="text-sm font-semibold text-primary">1. Add menu photos</p>
              <Select value={ocrLang} onValueChange={(v) => setOcrLang(v as OcrLang)}>
                <SelectTrigger className="w-40 h-8 text-xs">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="eng">English</SelectItem>
                  <SelectItem value="nep">Nepali</SelectItem>
                  <SelectItem value="eng+nep">English + Nepali</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <label className="cursor-pointer block">
              <div className="border-2 border-dashed border-primary/20 hover:border-accent rounded-xl p-6 text-center transition-all bg-[#FAF9F6]">
                <ScanLine className="w-8 h-8 mx-auto text-accent mb-2" />
                <p className="font-medium text-sm text-primary">Tap to add photo(s) of your menu</p>
                <p className="text-xs text-primary/60 mt-1">You can add multiple pages, one at a time or all together</p>
              </div>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                capture="environment"
                multiple
                onChange={handleFilesSelected}
                className="hidden"
                disabled={isScanning}
              />
            </label>

            {images.length > 0 && (
              <div className="flex gap-2 flex-wrap">
                {images.map((img, idx) => (
                  <div key={idx} className="relative w-20 h-20 rounded-lg overflow-hidden border">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={img.preview} alt={`page ${idx + 1}`} className="w-full h-full object-cover" />
                    {!isScanning && (
                      <button
                        type="button"
                        onClick={() => removeImage(idx)}
                        className="absolute top-0.5 right-0.5 bg-black/60 text-white rounded-full p-0.5"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    )}
                  </div>
                ))}
              </div>
            )}

            <Button
              type="button"
              onClick={runOcr}
              disabled={isScanning || !images.length}
              className="bg-secondary hover:bg-[#3d2209] w-full"
            >
              {isScanning ? (
                <>
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                  {scanProgress?.note || 'Scanning...'} {scanProgress ? `(${scanProgress.current}/${scanProgress.total})` : ''}
                </>
              ) : (
                <>
                  <ScanLine className="w-4 h-4 mr-2" /> Scan Photos
                </>
              )}
            </Button>
          </div>

          {/* Step 2: editable results table */}
          {rows.length > 0 && (
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <p className="text-sm font-semibold text-primary">2. Review &amp; edit detected items</p>
                <Button type="button" size="sm" variant="outline" onClick={addBlankRow}>
                  <Plus className="w-3.5 h-3.5 mr-1" /> Add Row
                </Button>
              </div>

              {imagePaused && (
                <div className="flex items-center justify-between gap-2 bg-gray-50 border border-gray-200 rounded-lg px-3 py-2">
                  <p className="text-xs text-gray-600 flex items-center gap-1">
                    <Clock className="w-3.5 h-3.5 shrink-0" />
                    Auto image search is paused (search limit reached). Items will import
                    without photos — you can add them later. Resumes automatically in ~
                    {Math.max(1, imageCountdown)}s.
                  </p>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={retrySearchRef.current}
                    className="shrink-0"
                  >
                    Retry now
                  </Button>
                </div>
              )}

              <div className="border rounded-lg overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead className="w-10"></TableHead>
                      <TableHead>Name</TableHead>
                      <TableHead className="w-28">Price</TableHead>
                      <TableHead className="w-40">Category</TableHead>
                      <TableHead className="w-20">Photo</TableHead>
                      <TableHead className="w-10"></TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {rows.map((row) => (
                      <TableRow key={row.id} className={!row.include ? 'opacity-40' : ''}>
                        <TableCell>
                          <input
                            type="checkbox"
                            checked={row.include}
                            onChange={(e) => updateRow(row.id, { include: e.target.checked })}
                          />
                        </TableCell>
                        <TableCell>
                          <Input
                            value={row.name}
                            onChange={(e) => updateRow(row.id, { name: e.target.value })}
                            placeholder="Item name"
                            className="h-8"
                          />
                        </TableCell>
                        <TableCell>
                          <Input
                            value={row.price}
                            onChange={(e) => updateRow(row.id, { price: e.target.value })}
                            placeholder="0.00"
                            className="h-8"
                          />
                        </TableCell>
                        <TableCell>
                          <Select
                            value={row.category ? row.category.toString() : ''}
                            onValueChange={(v) => updateRow(row.id, { category: Number(v) })}
                          >
                            <SelectTrigger className="h-8">
                              <SelectValue placeholder="Category" />
                            </SelectTrigger>
                            <SelectContent>
                              {categories.map((cat) => (
                                <SelectItem key={cat.id} value={cat.id.toString()}>
                                  {cat.name}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        </TableCell>
                        <TableCell align="center">
                          {row.imageLoading ? (
                            <div className="w-14 h-14 mx-auto border border-gray-200 rounded-lg flex items-center justify-center text-primary/40">
                              <Loader2 className="w-4 h-4 animate-spin" />
                            </div>
                          ) : row.imageStatus === 'paused' ? (
                            <div
                              className="w-14 h-14 mx-auto border border-dashed border-gray-300 rounded-lg flex flex-col items-center justify-center text-primary/40"
                              title="Image search paused — resumes automatically"
                            >
                              <Clock className="w-4 h-4" />
                              <span className="text-[9px] leading-tight">paused</span>
                            </div>
                          ) : row.imageUrl ? (
                            <button
                              type="button"
                              onClick={() => setImagePickerRow(row.id)}
                              className="relative w-14 h-14 mx-auto rounded-lg overflow-hidden border border-gray-200 group"
                              title="Change photo"
                            >
                              {/* eslint-disable-next-line @next/next/no-img-element */}
                              <img
                                src={
                                  row.imageOptions?.find((o) => o.url === row.imageUrl)?.thumbnail ||
                                  row.imageUrl
                                }
                                alt={row.name}
                                className="w-full h-full object-cover"
                              />
                              <span className="absolute inset-0 bg-black/50 text-white text-[9px] flex items-center justify-center opacity-0 group-hover:opacity-100">
                                change
                              </span>
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => searchImagesForRows([{ id: row.id, name: row.name }])}
                              className="w-14 h-14 mx-auto border border-dashed border-gray-300 rounded-lg flex flex-col items-center justify-center text-primary/40 hover:text-accent hover:border-accent"
                              title="Auto-search a photo for this item"
                            >
                              <ImageIcon className="w-4 h-4" />
                              <span className="text-[9px] leading-tight">search</span>
                            </button>
                          )}
                        </TableCell>
                        <TableCell>
                          <button type="button" onClick={() => removeRow(row.id)}>
                            <Trash2 className="w-4 h-4 text-red-500" />
                          </button>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
              <p className="text-xs text-primary/50 flex items-center gap-1">
                <ImageIcon className="w-3 h-3" /> A best-match photo is auto-selected for each item when available — tap it to pick a different one.
              </p>
            </div>
          )}

          {/* Image picker panel for the selected row */}
          {imagePickerRow &&
            (() => {
              const row = rows.find((r) => r.id === imagePickerRow);
              if (!row) return null;
              const pickedThumb =
                row.imageOptions?.find((o) => o.url === row.imageUrl)?.thumbnail || row.imageUrl;
              return (
                <div className="border rounded-lg p-3 bg-[#FAF9F6] space-y-2">
                  <p className="text-xs font-medium text-primary">
                    Choose a photo for &ldquo;{row.name}&rdquo;:
                  </p>
                  <div className="flex gap-2 flex-wrap items-center">
                    {(row.imageOptions || []).map((opt, idx) => (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => {
                          updateRow(row.id, { imageUrl: opt.url });
                          setImagePickerRow(null);
                        }}
                        className={`relative w-14 h-14 rounded-lg overflow-hidden border-2 ${
                          row.imageUrl === opt.url ? 'border-accent' : 'border-gray-200'
                        }`}
                      >
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={opt.thumbnail}
                          alt={row.name}
                          className="w-full h-full object-cover"
                        />
                        {row.imageUrl === opt.url && (
                          <span className="absolute top-0.5 right-0.5 bg-accent text-white rounded-full p-0.5">
                            <Check className="w-3 h-3" />
                          </span>
                        )}
                      </button>
                    ))}
                    <button
                      type="button"
                      onClick={() => {
                        updateRow(row.id, { imageUrl: null, imageOptions: [] });
                        setImagePickerRow(null);
                      }}
                      className="text-xs text-primary/50 underline hover:text-primary"
                    >
                      Remove photo
                    </button>
                  </div>
                  <p className="text-[10px] text-primary/40">
                    {pickedThumb ? 'Currently selected: the photo with the ✓ badge.' : 'No photo selected — this item will import without one.'}
                  </p>
                </div>
              );
            })()}

          {error && (
            <p className="text-sm text-red-600 bg-red-50 border border-red-200 rounded p-2">{error}</p>
          )}
        </div>

        <DialogFooter>
          <Button type="button" variant="outline" onClick={handleClose} disabled={isScanning || isSubmitting}>
            Cancel
          </Button>
          <Button
            type="button"
            onClick={handleSubmit}
            disabled={isScanning || isSubmitting || !rows.some((r) => r.include)}
            className="bg-secondary hover:bg-[#3d2209]"
          >
            {isSubmitting ? (
              <>
                <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                Adding {submitProgress ? `${submitProgress.done}/${submitProgress.total}` : '...'}
              </>
            ) : (
              `Add ${rows.filter((r) => r.include).length || ''} Item(s) to Menu`
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}