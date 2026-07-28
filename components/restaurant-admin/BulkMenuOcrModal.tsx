'use client';

import { useState, useRef } from 'react';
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
import { Loader2, ScanLine, Trash2, Plus, ImageIcon, X } from 'lucide-react';
import { apiFetch } from '@/lib/api';

// NOTE: requires `npm install tesseract.js` (free, runs entirely in the browser, no API key)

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
}

interface BulkMenuOcrModalProps {
  isOpen: boolean;
  onClose: () => void;
  categories: Category[];
  restaurantId: number;
  onImported: () => Promise<void>; // call parent's fetchAll() when done
}

type OcrLang = 'eng' | 'nep' | 'eng+nep';

// Try to pull "name ... price" pairs out of raw OCR text.
// Handles common paper-menu formats like:
//   "Chicken Momo ......... 250"
//   "Chicken Momo - Rs. 250"
//   "Chicken Momo   Rs 250.00"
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
    // skip lines that are just headers, section titles etc (no digits, all caps, short)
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
  const fileInputRef = useRef<HTMLInputElement>(null);

  const defaultCategoryId = categories[0]?.id || 0;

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
      // Dynamic import keeps tesseract.js (and its wasm/worker bundle) out of the
      // main bundle until this feature is actually used.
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
        if (!res.ok) failCount += 1;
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

              <div className="border rounded-lg overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead className="w-10"></TableHead>
                      <TableHead>Name</TableHead>
                      <TableHead className="w-28">Price</TableHead>
                      <TableHead className="w-40">Category</TableHead>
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
                <ImageIcon className="w-3 h-3" /> Photos aren&apos;t auto-attached to items — add individual dish photos later from the menu list if you want them.
              </p>
            </div>
          )}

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