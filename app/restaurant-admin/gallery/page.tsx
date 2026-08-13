'use client';
import { useEffect, useState, useRef } from 'react';
import { Plus, Trash2, Image as ImageIcon, Upload, X } from 'lucide-react';
import Image from "next/image";

const BASE_URL = process.env.NEXT_PUBLIC_API_URL;
import { Skeleton } from '@/components/ui/skeleton';

async function compressImage(
  file: File,
  targetSizeKB = 300,
  maxWidth = 1200,
): Promise<File> {
  if (file.size / 1024 <= targetSizeKB) {
    return file;
  }

  const imageBitmap = await createImageBitmap(file);

  let { width, height } = imageBitmap;
  if (width > maxWidth) {
    height = Math.round((height * maxWidth) / width);
    width = maxWidth;
  }

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return file;
  ctx.drawImage(imageBitmap, 0, 0, width, height);

  let quality = 0.9;
  let blob: Blob | null = await new Promise((resolve) =>
    canvas.toBlob(resolve, 'image/jpeg', quality),
  );

  while (blob && blob.size / 1024 > targetSizeKB && quality > 0.1) {
    quality -= 0.1;
    blob = await new Promise((resolve) =>
      canvas.toBlob(resolve, 'image/jpeg', quality),
    );
  }

  if (!blob) return file;

  return new File([blob], file.name.replace(/\.[^/.]+$/, '.jpg'), {
    type: 'image/jpeg',
    lastModified: Date.now(),
  });
}

interface Photo {
  id: number;
  object_id: number;
  purpose: string;
  alt: string;
  photo_url: string;
}

export default function GalleryAdminPage() {
  const [photos, setPhotos] = useState<Photo[]>([]);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [message, setMessage] = useState('');
  const [token, setToken] = useState<string | null>(null);
  const [restaurantId, setRestaurantId] = useState<string | null>(null);
  const [altText, setAltText] = useState('');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const [isDragging, setIsDragging] = useState(false);

  useEffect(() => {
    setToken(localStorage.getItem('access_token'));
    setRestaurantId(localStorage.getItem('restaurant_id'));
  }, []);

  useEffect(() => {
    if (!token || !restaurantId) return;
    fetchPhotos();
  }, [token, restaurantId]);

  const fetchPhotos = async () => {
    setLoading(true);
    try {
      const res = await fetch(
        `${BASE_URL}/api/v1/photo/?type=restaurant&object_id=${restaurantId}&purpose=gallery&page_size=100`,
        { headers: { Authorization: `Bearer ${token}` } }
      );
      if (res.status === 401) { window.location.href = '/login'; return; }
      const data = await res.json();
      const list: Photo[] = Array.isArray(data) ? data : data.results ?? [];
      setPhotos(list.filter(p => String(p.object_id) === restaurantId && p.purpose === 'gallery'));
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0] ?? null;
    setSelectedFile(file);
    if (file) setPreview(URL.createObjectURL(file));
    else setPreview(null);
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0] ?? null;
    if (file) {
      setSelectedFile(file);
      setPreview(URL.createObjectURL(file));
    }
  };

  const clearSelection = () => {
    setSelectedFile(null);
    setPreview(null);
    if (fileRef.current) fileRef.current.value = '';
  };

  const handleUpload = async () => {
    if (!selectedFile || !restaurantId) return;
    setUploading(true);
    setMessage('');

    try {
      const compressedFile = await compressImage(selectedFile);

      const formData = new FormData();
      formData.append('type', 'restaurant');
      formData.append('object_id', restaurantId);
      formData.append('purpose', 'gallery');
      formData.append('alt', altText || 'Gallery photo');
      formData.append('photo', compressedFile);

      const res = await fetch(`${BASE_URL}/api/v1/photo/`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
        body: formData,
      });

      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.detail || `Error ${res.status}`);
      }

      setMessage('✓ Photo uploaded successfully!');
      clearSelection();
      setAltText('');
      await fetchPhotos();
    } catch (err: any) {
      setMessage(`✗ ${err.message}`);
    } finally {
      setUploading(false);
    }
  };

  const handleDelete = async (id: number) => {
    if (!confirm('Delete this photo?')) return;
    try {
      const res = await fetch(`${BASE_URL}/api/v1/photo/${id}/`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        setPhotos(prev => prev.filter(p => p.id !== id));
        setMessage('✓ Photo deleted.');
      } else {
        setMessage('✗ Failed to delete.');
      }
    } catch {
      setMessage('✗ Network error.');
    }
  };

  return (
    <div className="h-full flex flex-col p-3 md:p-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between sm:items-center gap-3 mb-4">
        <div>
          <h1 className="text-xl md:text-2xl font-bold text-primary"> Your Restaurant Gallery</h1>
          <p className="text-xs text-gray-600 mt-0.5">Manage your restaurant photos</p>
        </div>
        <div className="text-xs text-gray-800 shrink-0">
          {photos.length} {photos.length === 1 ? 'photo' : 'photos'}
        </div>
      </div>

      <div className="bg-white rounded-xl border border-gray-200 p-4 mb-4">
        <div className="flex flex-col md:flex-row md:items-start gap-4">
          <div className="flex-1">
            <div
              onClick={() => fileRef.current?.click()}
              onDragOver={handleDragOver}
              onDragLeave={handleDragLeave}
              onDrop={handleDrop}
              className={`
                relative border-2 border-dashed rounded-lg p-4 
                flex flex-col items-center justify-center
                transition-all cursor-pointer
                ${isDragging ? 'border-primary bg-primary/5 scale-[1.02]' : 'border-gray-200 hover:border-primary/40 hover:bg-primary/5'}
                ${preview ? 'h-32' : 'h-24'}
              `}
            >
              {preview ? (
                <div className="relative w-full h-full">
                  <Image
                    src={preview}
                    alt="Preview"
                    fill
                    className="object-contain rounded"
                  />
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      clearSelection();
                    }}
                    className="absolute -top-2 -right-2 p-1 bg-red-500 text-white rounded-full shadow-lg hover:bg-red-600"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </div>
              ) : (
                <>
                  <Upload className="w-6 h-6 text-gray-300 mb-1" />
                  <p className="text-xs text-gray-500 text-center">
                    Click or drag to upload
                  </p>
                  <p className="text-[10px] text-gray-400">PNG, JPG up to 5MB</p>
                </>
              )}
            </div>
            <input
              ref={fileRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={handleFileChange}
            />
          </div>

          {/* Alt Text & Upload Button */}
          <div className="flex-1 flex flex-col md:flex-row gap-3">
            <div className="flex-1">
              <label className="block text-xs font-medium text-gray-600 mb-1">
                Alt Text
              </label>
              <input
                className="w-full border border-gray-200 rounded-lg px-3 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-primary/30"
                placeholder="Photo description..."
                value={altText}
                onChange={e => setAltText(e.target.value)}
                disabled={!selectedFile}
              />
            </div>
            <div className="flex flex-col items-end justify-end gap-1">
              <button
                onClick={handleUpload}
                disabled={!selectedFile || uploading}
                className="flex items-center gap-1.5 bg-primary text-white px-4 py-1.5 rounded-lg hover:opacity-90 disabled:opacity-50 transition font-medium text-sm whitespace-nowrap"
              >
                {uploading ? (
                  <>
                    <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                    Uploading
                  </>
                ) : (
                  <>
                    <Plus className="w-4 h-4" />
                    Upload
                  </>
                )}
              </button>
              {message && (
                <span className={`text-xs font-medium ${message.startsWith('✓') ? 'text-green-600' : 'text-red-500'}`}>
                  {message}
                </span>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Gallery Grid - Full width with scroll */}
      <div className="flex-1 overflow-y-auto">
        {loading ? (
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3">
            {[...Array(10)].map((_, i) => (
              <div key={i} className="relative rounded-lg overflow-hidden border border-gray-100 bg-gray-50">
                <Skeleton className="w-full aspect-square bg-gray-200" />
                <div className="absolute bottom-0 left-0 right-0 p-1">
                  <Skeleton className="h-2 w-16 bg-gray-200/80" />
                </div>
              </div>
            ))}
          </div>
        ) : photos.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-64 text-gray-400">
            <ImageIcon className="w-12 h-12 mb-3" />
            <p className="text-sm">No gallery photos yet</p>
            <p className="text-xs">Upload your first photo above</p>
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3 pb-4">
            {photos.map(photo => (
              <div 
                key={photo.id} 
                className="group relative rounded-lg overflow-hidden border border-gray-100 bg-gray-50 hover:shadow-md transition-all"
              >
                <div className="relative aspect-square">
                  <Image
                    src={photo.photo_url}
                    alt={photo.alt || 'Gallery'}
                    fill
                    className="object-cover transition-transform group-hover:scale-105"
                    sizes="(max-width: 640px) 50vw, (max-width: 768px) 33vw, (max-width: 1024px) 25vw, 20vw"
                  />
                </div>
                
                {/* Overlay on hover */}
                <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                  <button
                    onClick={() => handleDelete(photo.id)}
                    className="p-2 bg-red-500 text-white rounded-full hover:bg-red-600 transition transform hover:scale-110"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>

                {/* Alt text */}
                {photo.alt && (
                  <div className="absolute bottom-0 left-0 right-0 bg-gradient-to-t from-black/60 to-transparent p-2">
                    <p className="text-white text-[10px] truncate">{photo.alt}</p>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}