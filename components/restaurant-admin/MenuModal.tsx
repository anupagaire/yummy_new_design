'use client';

import { useEffect, useState } from 'react';
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { getErrorMessage } from '@/lib/errors';
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';
import { Upload, X, Plus, Loader2 } from 'lucide-react';
import { apiFetch } from '@/lib/api';
import Image from "next/image";
interface Category {
  id: number;
  name: string;
  status: boolean;
}

interface MenuItem {
  id?: number;
  name: string;
  description?: string | null; 
  price: string | number;
  category: number;
  image?: string;
  status?: boolean;
  option_groups?: unknown[];
}

interface MenuModalProps {
  isOpen: boolean;
  onClose: () => void;
  editingItem: MenuItem | null;
  onSubmit: (data: any, imageFile: File | null) => Promise<void>;
  categories: Category[];
  restaurantId: number;
  onCategoryCreated: () => Promise<void>;
}

function ModalSkeleton() {
  return (
    <div className="space-y-6 animate-pulse">
      {/* Header Skeleton */}
      <div className="space-y-2">
        <div className="h-6 w-48 bg-primary/10 rounded-full" />
        <div className="h-4 w-64 bg-primary/5 rounded-full" />
      </div>

      {/* Form Fields Skeleton */}
      <div className="space-y-6">
        {/* Name Field */}
        <div className="space-y-2">
          <div className="h-4 w-24 bg-primary/10 rounded-full" />
          <div className="h-10 w-full bg-primary/5 rounded-lg" />
        </div>

        {/* Description Field */}
        <div className="space-y-2">
          <div className="h-4 w-28 bg-primary/10 rounded-full" />
          <div className="h-24 w-full bg-primary/5 rounded-lg" />
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div className="space-y-2">
            <div className="h-4 w-20 bg-primary/10 rounded-full" />
            <div className="h-10 w-full bg-primary/5 rounded-lg" />
          </div>
          <div className="space-y-2">
            <div className="flex justify-between">
              <div className="h-4 w-20 bg-primary/10 rounded-full" />
              <div className="h-4 w-24 bg-secondary/20 rounded-full" />
            </div>
            <div className="h-10 w-full bg-primary/5 rounded-lg" />
          </div>
        </div>

        <div className="space-y-4">
          <div className="h-4 w-32 bg-primary/10 rounded-full" />
          <div className="h-32 w-full bg-primary/5 rounded-xl border-2 border-dashed border-primary/10" />
          <div className="h-4 w-16 bg-primary/5 rounded-full mx-auto" />
          <div className="h-10 w-full bg-primary/5 rounded-lg" />
        </div>

        {/* Switch Skeleton */}
        <div className="flex justify-between items-center">
          <div className="space-y-1">
            <div className="h-4 w-32 bg-primary/10 rounded-full" />
            <div className="h-3 w-40 bg-primary/5 rounded-full" />
          </div>
          <div className="h-6 w-11 bg-primary/10 rounded-full" />
        </div>

        {/* Footer Buttons Skeleton */}
        <div className="flex justify-end gap-3">
          <div className="h-10 w-24 bg-primary/5 rounded-lg" />
          <div className="h-10 w-28 bg-secondary/20 rounded-lg" />
        </div>
      </div>
    </div>
  );
}

async function compressImage(file: File, targetSizeKB: number): Promise<File> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (e) => {
    
      const img = new window.Image(); 
      
      img.onload = () => {
        const canvas = document.createElement('canvas');
        let width = img.width;
        let height = img.height;

        // Resize if too large
        const maxDimension = 1200;
        if (width > maxDimension || height > maxDimension) {
          if (width > height) {
            height = (height / width) * maxDimension;
            width = maxDimension;
          } else {
            width = (width / height) * maxDimension;
            height = maxDimension;
          }
        }

        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Canvas context not available'));
          return;
        }

        ctx.drawImage(img, 0, 0, width, height);
        
        
        let quality = 0.8;
        let dataUrl = canvas.toDataURL('image/jpeg', quality);
        
        // Reduce quality if still too large
        while (dataUrl.length > targetSizeKB * 1024 * 1.37 && quality > 0.1) {
          quality -= 0.1;
          dataUrl = canvas.toDataURL('image/jpeg', quality);
        }

        // Convert back to blob
        const byteString = atob(dataUrl.split(',')[1]);
        const ab = new ArrayBuffer(byteString.length);
        const ia = new Uint8Array(ab);
        for (let i = 0; i < byteString.length; i++) {
          ia[i] = byteString.charCodeAt(i);
        }
        const blob = new Blob([ab], { type: 'image/jpeg' });
        const compressedFile = new File([blob], file.name, { type: 'image/jpeg' });
        resolve(compressedFile);
      };
      img.onerror = reject;
      img.src = e.target?.result as string;
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

export default function MenuModal({
  isOpen,
  onClose,
  editingItem,
  onSubmit,
  categories,
  restaurantId,
  onCategoryCreated,
}: MenuModalProps) {
  const [formData, setFormData] = useState({
    name: '',
    description: '',
    price: '',
    category: 0,
    isAvailable: true,
    image: '',
  });

  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string>('');
  const [newCategoryName, setNewCategoryName] = useState('');
  const [showAddCategory, setShowAddCategory] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isCreatingCategory, setIsCreatingCategory] = useState(false);
  const [categoryError, setCategoryError] = useState('');
  const [uploadError, setUploadError] = useState('');
  const [isCompressing, setIsCompressing] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [copyPhotosFrom, setCopyPhotosFrom] = useState<number | null>(null);
  const [submitError, setSubmitError] = useState('');

const [suggestedImages, setSuggestedImages] = useState<
  { photo_url: string; menu_name: string; menu_id: number }[]
>([]);
const [loadingSuggestions, setLoadingSuggestions] = useState(false);

// ── Web image search (Pixabay) ──────────────────────────────────────────────
interface WebImage {
  url: string;
  thumbnail: string;
  source_name: string;
}
const [webResults, setWebResults] = useState<WebImage[]>([]);
const [webLoading, setWebLoading] = useState(false);
const [webPaused, setWebPaused] = useState<{ reason: string; retryAfter: number } | null>(null);
const [webCountdown, setWebCountdown] = useState(0);
const [webRetryTick, setWebRetryTick] = useState(0);
const [selectedWebUrl, setSelectedWebUrl] = useState<string | null>(null);

// Debounced search of the web for the typed dish name. Quietly reports
// "paused" instead of an error when the shared Pixabay limit is reached —
// the feature hides itself and auto-resumes via the countdown below.
useEffect(() => {
  const name = formData.name.trim();
  if (name.length < 2 || selectedFile) {
    setWebResults([]);
    setWebPaused(null);
    setWebCountdown(0);
    return;
  }

  const timer = setTimeout(async () => {
    setWebLoading(true);
    try {
      const res = await apiFetch(`/api/v1/menu/image-search/?q=${encodeURIComponent(name)}`);
      const data = await res.json();
      if (data.status === 'ok') {
        setWebResults(data.results ?? []);
        setWebPaused(null);
        setWebCountdown(0);
      } else if (data.reason === 'provider_disabled') {
        // Feature turned off entirely (env kill-switch / no API key) —
        // stay invisible, don't show a misleading "paused" message.
        setWebResults([]);
        setWebPaused(null);
        setWebCountdown(0);
      } else {
        setWebResults([]);
        const retryAfter = data.retry_after_seconds ?? 60;
        setWebPaused({ reason: data.reason || 'rate_limit', retryAfter });
        setWebCountdown(retryAfter);
      }
    } catch {
      // Network hiccup — quietly fall back to no web images.
      setWebResults([]);
      setWebPaused(null);
    } finally {
      setWebLoading(false);
    }
  }, 500);

  return () => clearTimeout(timer);
}, [formData.name, selectedFile, webRetryTick]);

// Countdown -> auto-resume the web search when the pause ends.
useEffect(() => {
  if (!webPaused) return;
  const interval = setInterval(() => {
    setWebCountdown((c) => {
      if (c <= 1) {
        clearInterval(interval);
        setWebPaused(null);
        setWebRetryTick((t) => t + 1);
        return 0;
      }
      return c - 1;
    });
  }, 1000);
  return () => clearInterval(interval);
}, [webPaused]);

const handleWebPick = (img: WebImage) => {
  setSelectedFile(null);
  setCopyPhotosFrom(null);
  setSelectedWebUrl(img.url);
  setPreviewUrl(img.thumbnail);
  setFormData((prev) => ({ ...prev, image: '' }));
};

useEffect(() => {
  if (formData.name.trim().length < 2 || selectedFile || editingItem) {
    setSuggestedImages([]);
    return;
  }

 const timer = setTimeout(async () => {
  setLoadingSuggestions(true);
  try {
    const res = await apiFetch(
      `/api/v1/menu/search/?q=${encodeURIComponent(formData.name)}&page_size=20`
    );
    const data = await res.json();

    const query = formData.name.trim().toLowerCase();
    const seen = new Set<string>();
    const unique: { photo_url: string; menu_name: string; menu_id: number }[] = [];
    for (const item of data.results ?? []) {
      if (!item.name?.toLowerCase().includes(query)) continue;

      for (const photo of item.photos ?? []) {
        if (photo.photo_url && !seen.has(photo.photo_url)) {
          seen.add(photo.photo_url);
          unique.push({ photo_url: photo.photo_url, menu_name: item.name, menu_id: item.id });


          
        }
        if (unique.length >= 5) break;
      }
      if (unique.length >= 5) break;
    }

    setSuggestedImages(unique);
  } catch (err) {
    console.error(err);
  } finally {
    setLoadingSuggestions(false);
  }
}, 500);

  return () => clearTimeout(timer);
}, [formData.name, selectedFile, editingItem]);
  const handleFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      setUploadError('Please select a valid image file');
      return;
    }

    if (file.size > 10 * 1024 * 1024) {
      setUploadError('Image must be under 10MB');
      return;
    }

    setUploadError('');
    setIsCompressing(true);
    setCopyPhotosFrom(null);
    setSelectedWebUrl(null);

    try {
      const processedFile = await compressImage(file, 300);
      setSelectedFile(processedFile);

      const reader = new FileReader();
      reader.onload = (event) => setPreviewUrl(event.target?.result as string);
      reader.readAsDataURL(processedFile);
    } catch (err) {
      console.error(err);
      setUploadError('Failed to process image');
    } finally {
      setIsCompressing(false);
    }
  };

  useEffect(() => {
    if (isOpen) {
      setIsLoading(true);
      const timer = setTimeout(() => setIsLoading(false), 300);
      return () => clearTimeout(timer);
    }
  }, [isOpen]);

  useEffect(() => {
    if (editingItem) {
      setFormData({
        name: editingItem.name,
        description: editingItem.description || '',
        price: editingItem.price.toString(),
        category: editingItem.category,
        isAvailable: editingItem.status ?? true,
        image: editingItem.image || '',
      });
      setPreviewUrl(editingItem.image || '');
    } else {
      setFormData({
        name: '',
        description: '',
        price: '',
        category: categories[0]?.id || 0,
        isAvailable: true,
        image: '',
      });
      setPreviewUrl('');
    }
    setSelectedFile(null);
    setNewCategoryName('');
    setShowAddCategory(false);
    setCategoryError('');
    setUploadError('');
    setCopyPhotosFrom(null);
    setSelectedWebUrl(null);
    setWebResults([]);
    setWebPaused(null);
    setWebCountdown(0);
  }, [editingItem, categories, isOpen]);

  const handleCreateCategory = async () => {
    const trimmed = newCategoryName.trim();
    if (!trimmed) {
      setCategoryError('Category name is required');
      return;
    }

    setIsCreatingCategory(true);
    setCategoryError('');

    try {
      const res = await apiFetch('/api/v1/category/', {
        method: 'POST',
        body: JSON.stringify({
          restaurant: restaurantId,
          name: trimmed,
          status: true,
        }),
      });

      const data = await res.json();

    if (!res.ok) {
  setCategoryError(getErrorMessage(data) || 'Failed to create category');
  return;
}

      await onCategoryCreated();
      setFormData((prev) => ({ ...prev, category: data.id }));
      setNewCategoryName('');
      setShowAddCategory(false);
    }
     catch (err) {
  setCategoryError(getErrorMessage(err) || 'Failed to create category');
}finally {
      setIsCreatingCategory(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!formData.category) {
      alert('Please select or create a category');
      return;
    }

    setIsSubmitting(true);
    setUploadError('');

  const payload = {
  restaurant: restaurantId,
  category: formData.category,
  name: formData.name.trim(),
  description: formData.description.trim() || null,
  price: formData.price.toString(),
  status: formData.isAvailable,
  image: selectedFile ? null : formData.image || null,
  ...(selectedWebUrl ? { web_image_url: selectedWebUrl } : {}),
  ...(copyPhotosFrom && !selectedFile ? { copy_photos_from: copyPhotosFrom } : {}),
};

    try {
  await onSubmit(payload, selectedFile);
  onClose();
} catch (err) {
  console.error(err);
  setSubmitError(getErrorMessage(err) || 'Failed to save menu item');
} finally {
  setIsSubmitting(false);
}
  };

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
        {isLoading ? (
          <>
            <DialogTitle className="sr-only">Loading menu item</DialogTitle>
            {/* Radix requires a description (or aria-describedby={undefined})
                whenever DialogContent is rendered, even for this loading state. */}
            <DialogDescription className="sr-only">Loading menu item details</DialogDescription>
            <DialogHeader>
              <div className="h-6 w-48 bg-primary/10 rounded-full animate-pulse" />
              <div className="h-4 w-64 bg-primary/5 rounded-full animate-pulse" />
            </DialogHeader>
            <ModalSkeleton />
          </>
        ) : (
          <>
            <DialogHeader>
              <DialogTitle className="text-primary">
                {editingItem ? 'Edit Menu Item' : 'Add New Menu Item'}
              </DialogTitle>
              <DialogDescription className="text-primary/60">
                {editingItem ? 'Update menu item details' : 'Create a new item for your restaurant menu'}
              </DialogDescription>
            </DialogHeader>

            <form onSubmit={handleSubmit} className="space-y-6">
              {/* Item Name */}
              <div className="space-y-2">
                <Label className="text-primaryfont-semibold">Item Name *</Label>
                <Input
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  placeholder="e.g. Butter Chicken"
                  required
                  className="border-primary/10 focus:border-accent focus:ring-accent/20"
                />
              </div>

              {/* Description */}
              <div className="space-y-2">
                <Label className="text-primaryfont-semibold">Description</Label>
                <Textarea
                  value={formData.description}
                  onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                  placeholder="Short description of the dish"
                  rows={3}
                  className="border-primary/10 focus:border-accent focus:ring-accent/20"
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                {/* Price */}
                <div className="space-y-2">
                  <Label className="text-primaryfont-semibold">Price (Rs.) *</Label>
                  <Input
                    type="number"
                    step="0.01"
                    value={formData.price}
                    onChange={(e) => setFormData({ ...formData, price: e.target.value })}
                    required
                    className="border-primary/10 focus:border-accent focus:ring-accent/20"
                  />
                  {!!(editingItem?.option_groups && editingItem.option_groups.length > 0) && (
                    <p className="text-[11px] text-gray-500">
                      This is your default option&apos;s price — saving also updates the starred option.
                    </p>
                  )}
                </div>

                {/* Category */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <Label className="text-primaryfont-semibold">Category *</Label>
                    <button
                      type="button"
                      onClick={() => setShowAddCategory(!showAddCategory)}
                      className="text-xs text-secondary underline hover:opacity-80 flex items-center gap-1"
                    >
                      <Plus className="w-3 h-3" /> New Category
                    </button>
                  </div>

                  <Select
                    value={formData.category ? formData.category.toString() : ''}
                    onValueChange={(value) => setFormData({ ...formData, category: Number(value) })}
                  >
                    <SelectTrigger className="border-primary/10 focus:border-accent focus:ring-accent/20">
                      <SelectValue placeholder="Select category" />
                    </SelectTrigger>
                    <SelectContent>
                      {categories.map((cat) => (
                        <SelectItem key={cat.id} value={cat.id.toString()}>
                          {cat.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>

              {showAddCategory && (
                <div className="p-4 bg-[#FAF9F6] border border-dashed border-secondary/30 rounded-xl space-y-3">
                  <Label className="text-primaryfont-semibold">New Category Name</Label>
                  <div className="flex gap-2">
                    <Input
                      value={newCategoryName}
                      onChange={(e) => setNewCategoryName(e.target.value)}
                      placeholder="e.g. Starters, Main Course..."
                      className="border-primary/10 focus:border-accent focus:ring-accent/20"
                    />
                    <Button
                      type="button"
                      onClick={handleCreateCategory}
                      disabled={isCreatingCategory || !newCategoryName.trim()}
                      className="bg-secondary hover:bg-[#c9303c] disabled:opacity-60"
                    >
                      {isCreatingCategory ? (
                        <>
                          <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                          Creating...
                        </>
                      ) : (
                        'Create'
                      )}
                    </Button>
                  </div>
{categoryError && (
  <div className="animate-in slide-in-from-top-2 duration-300">
    <div className="relative px-4 py-2 rounded-lg border-2 border-red-500/50 bg-red-50">
      <div className="flex items-center gap-2">
        <div className="flex-shrink-0">
          <div className="w-5 h-5 rounded-full bg-red-500 flex items-center justify-center">
            <svg className="w-3 h-3 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
          </div>
        </div>
        <p className="flex-1 text-sm font-medium text-red-800">{categoryError}</p>
        <button 
          onClick={() => setCategoryError('')}
          className="flex-shrink-0 p-1 rounded-lg hover:bg-red-100 transition-colors"
        >
          <svg className="w-3 h-3 text-red-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
          </svg>
        </button>
      </div>
    </div>
  </div>
)}                </div>
              )}

              <div className="space-y-4">
                <Label className="text-primaryfont-semibold">Menu Item Image</Label>

                <label className="cursor-pointer block">
                  <div className="border-2 border-dashed border-primary/20 hover:border-accent rounded-xl p-8 text-center transition-all bg-[#FAF9F6]">
                    {isCompressing ? (
                      <>
                        <Loader2 className="w-10 h-10 mx-auto text-accent mb-3 animate-spin" />
                        <p className="font-medium text-sm text-primary">Compressing image...</p>
                        <p className="text-xs text-primary/60 mt-1">Optimizing for web</p>
                      </>
                    ) : (
                      <>
                        <Upload className="w-10 h-10 mx-auto text-accent mb-3" />
                        <p className="font-medium text-sm text-primary">Click to upload image</p>
                        <p className="text-xs text-primary/60 mt-1">JPG, PNG, JPEG • Max 10MB</p>
                      </>
                    )}
                    
                  </div>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handleFileSelect}
                    className="hidden"
                    disabled={isCompressing}
                  />
                </label>

                {previewUrl && (
                  <div className="relative w-40 h-40 mx-auto border-2 border-accent/30 rounded-xl overflow-hidden shadow-lg">
                    <Image src={previewUrl} alt="preview"
                     width={200}
            height={200}
             className="w-full h-full object-cover" />
                    <button
                      type="button"
                      onClick={() => {
                        setPreviewUrl('');
                        setSelectedFile(null);
                        setSelectedWebUrl(null);
                        setCopyPhotosFrom(null);
                        setFormData((prev) => ({ ...prev, image: '' }));
                      }}
                      className="absolute top-2 right-2 bg-secondary text-white p-1.5 rounded-full hover:bg-[#c9303c] transition-colors shadow-lg"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                )}

                <p className="text-center text-xs text-primary/50 font-medium">— OR —</p>

                <Input
                  value={formData.image}
                  onChange={(e) => {
                    const value = e.target.value;
                    setFormData({ ...formData, image: value });
                    // Pasting overrides any other image choice.
                    setSelectedWebUrl(null);
                    setCopyPhotosFrom(null);
                    setSelectedFile(null);
                    // Live preview for direct links, like web picks get.
                    if (/^https?:\/\//i.test(value.trim())) {
                      setPreviewUrl(value.trim());
                    }
                  }}
                  placeholder="Paste direct image URL"
                  disabled={!!selectedFile || isCompressing}
                  className="border-primary/10 focus:border-accent focus:ring-accent/20 disabled:opacity-50"
                />
              </div>
{loadingSuggestions && (
  <p className="text-xs text-primary/50 flex items-center gap-1">
    <Loader2 className="w-3 h-3 animate-spin" /> Looking for similar photos...
  </p>
)}

{suggestedImages.length > 0 && !selectedFile && !loadingSuggestions && (
  <div className="space-y-2">
    <p className="text-xs text-primary/60 font-medium">
      Similar items found — choose an existing photo:
    </p>
    <div className="flex gap-2 overflow-x-auto pb-1">
      {suggestedImages.map((item, idx) => (
        <button
          key={idx}
          type="button"
         onClick={() => {
  setFormData((prev) => ({ ...prev, image: item.photo_url }));
  setPreviewUrl(item.photo_url);
  setSelectedFile(null);
  setCopyPhotosFrom(item.menu_id);
  setSelectedWebUrl(null);
}}
          className={`shrink-0 w-16 h-16 rounded-lg overflow-hidden border-2 ${
            formData.image === item.photo_url ? 'border-accent' : 'border-primary/10'
          }`}
        >
<Image
  src={item.photo_url}
  alt={item.menu_name}
  width={64}
  height={64}
  className="w-full h-full object-cover"
/>        </button>
      ))}
    </div>
  </div>
)}
              {/* Search the web for a photo */}
              {formData.name.trim().length >= 2 && !selectedFile && (
                <div className="space-y-2">
                  <p className="text-xs text-primary/60 font-medium">
                    Search the web for a photo:
                  </p>

                  {webLoading && (
                    <p className="text-xs text-primary/50 flex items-center gap-1">
                      <Loader2 className="w-3 h-3 animate-spin" /> Searching the web...
                    </p>
                  )}

                  {webPaused && !webLoading && (
                    <p className="text-xs text-primary/50 flex items-center gap-1">
                      🔍 Image search is paused for a moment — too many searches right now.{' '}
                      It will come back automatically in about {Math.max(1, webCountdown)}s.{' '}
                      You can still upload or paste an image.
                    </p>
                  )}

                  {!webLoading && !webPaused && webResults.length === 0 && (
                    <p className="text-xs text-primary/40">
                      No web images found. Try uploading a photo instead.
                    </p>
                  )}

                  {webResults.length > 0 && (
                    <div className="flex gap-2 overflow-x-auto pb-1">
                      {webResults.map((img, idx) => (
                        <button
                          key={idx}
                          type="button"
                          onClick={() => handleWebPick(img)}
                          className={`shrink-0 w-16 h-16 rounded-lg overflow-hidden border-2 ${
                            selectedWebUrl === img.url ? 'border-accent' : 'border-primary/10'
                          }`}
                        >
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={img.thumbnail}
                            alt={formData.name}
                            className="w-full h-full object-cover"
                          />
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* Available */}
              <div className="flex items-center justify-between p-4 bg-[#FAF9F6] rounded-xl">
                <div>
                  <Label className="text-primaryfont-semibold">Available on Menu</Label>
                  <p className="text-xs text-primary/60 mt-1">Show this item to customers</p>
                </div>
                <Switch
                  checked={formData.isAvailable}
                  onCheckedChange={(checked) => setFormData({ ...formData, isAvailable: checked })}
                />
              </div>

            {uploadError && (
  <div className="animate-in slide-in-from-top-2 duration-300">
    <div className="relative px-4 py-3 rounded-xl border-2 border-red-500/50 bg-red-50 shadow-lg shadow-red-500/10">
      <div className="flex items-center gap-3">
        <div className="flex-shrink-0">
          <div className="w-6 h-6 rounded-full bg-red-500 flex items-center justify-center">
            <svg className="w-4 h-4 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
          </div>
        </div>
        <p className="flex-1 text-sm font-medium text-red-800">{uploadError}</p>
        <button 
          onClick={() => setUploadError('')}
          className="flex-shrink-0 p-1 rounded-lg hover:bg-red-100 transition-colors"
        >
          <svg className="w-4 h-4 text-red-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
          </svg>
        </button>
      </div>
    </div>
  </div>
)}
{submitError && (
  <div className="animate-in slide-in-from-top-2 duration-300">
    <div className="relative px-4 py-3 rounded-xl border-2 border-red-500/50 bg-red-50 shadow-lg shadow-red-500/10">
      <div className="flex items-center gap-3">
        <div className="flex-shrink-0">
          <div className="w-6 h-6 rounded-full bg-red-500 flex items-center justify-center">
            <svg className="w-4 h-4 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
          </div>
        </div>
        <p className="flex-1 text-sm font-medium text-red-800">{submitError}</p>
        <button 
          onClick={() => setSubmitError('')}
          className="flex-shrink-0 p-1 rounded-lg hover:bg-red-100 transition-colors"
        >
          <svg className="w-4 h-4 text-red-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
          </svg>
        </button>
      </div>
    </div>
  </div>
)}
              <DialogFooter>
                <Button 
                  type="button" 
                  variant="outline" 
                  onClick={onClose} 
                  disabled={isSubmitting}
                  className="border-primary/10 text-primaryhover:bg-primary/5"
                >
                  Cancel
                </Button>
                <Button 
                  type="submit" 
                  disabled={isSubmitting || isCompressing} 
                  className="bg-secondary hover:bg-[#c9303c] disabled:opacity-60"
                >
                  {isSubmitting ? (
                    <>
                      <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                      Saving...
                    </>
                  ) : editingItem ? (
                    'Update Item'
                  ) : (
                    'Add Item'
                  )}
                </Button>
              </DialogFooter>
            </form>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}