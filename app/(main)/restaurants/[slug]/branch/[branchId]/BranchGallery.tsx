'use client';

import { useState } from 'react';
import Image from 'next/image';
import { X, ChevronLeft, ChevronRight } from 'lucide-react';

interface Photo {
  id: number;
  photo_url: string;
  alt?: string;
}

interface Props {
  photos: Photo[];
}

export default function BranchGallery({ photos }: Props) {
  const [previewIndex, setPreviewIndex] = useState<number | null>(null);

  const openPreview = (index: number) => setPreviewIndex(index);
  const closePreview = () => setPreviewIndex(null);
  const goNext = () => setPreviewIndex(i => i !== null ? (i + 1) % photos.length : null);
  const goPrev = () => setPreviewIndex(i => i !== null ? (i - 1 + photos.length) % photos.length : null);

  if (photos.length === 0) {
    return (
      <div className="text-center py-16 bg-white rounded-2xl border border-gray-100">
        <p className="text-4xl mb-3">📷</p>
        <p className="text-gray-500 text-sm font-medium">No photos available yet.</p>
      </div>
    );
  }

  return (
    <>
      {/* Gallery Grid — masonry-like with varying sizes */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
        {photos.map((photo, index) => {
          // Make first and every 5th image larger
          const isLarge = index === 0 || index % 5 === 0;
          return (
            <button
              key={photo.id}
              onClick={() => openPreview(index)}
              className={`relative rounded-2xl overflow-hidden group cursor-pointer ${
                isLarge ? 'sm:col-span-2 sm:row-span-2 aspect-[4/3] sm:aspect-square' : 'aspect-square'
              }`}
            >
              <Image
                src={photo.photo_url}
                alt={photo.alt || 'Gallery photo'}
                fill
                className="object-cover group-hover:scale-110 transition-transform duration-500"
              />
              {/* Hover overlay */}
              <div className="absolute inset-0 bg-black/0 group-hover:bg-black/20 transition-all duration-300 flex items-center justify-center">
                <div className="w-10 h-10 rounded-full bg-white/0 group-hover:bg-white/90 flex items-center justify-center transition-all duration-300 scale-0 group-hover:scale-100">
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#1a0f00" strokeWidth="2.5">
                    <circle cx="11" cy="11" r="8" />
                    <path d="m21 21-4.35-4.35" />
                  </svg>
                </div>
              </div>
              {isLarge && (
                <div className="absolute bottom-3 left-3">
                  <span className="text-xs font-bold text-white bg-black/40 backdrop-blur-sm px-2 py-1 rounded-lg">
                    #{index + 1}
                  </span>
                </div>
              )}
            </button>
          );
        })}
      </div>

      {/* Lightbox */}
      {previewIndex !== null && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/90 backdrop-blur-sm"
          onClick={closePreview}
        >
          {/* Close */}
          <button
            onClick={closePreview}
            className="absolute top-4 right-4 z-50 w-10 h-10 rounded-full bg-white/10 backdrop-blur-md flex items-center justify-center text-white hover:bg-white/20 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>

          {/* Counter */}
          <div className="absolute top-4 left-4 z-50">
            <span className="text-sm font-semibold text-white/70 bg-black/40 backdrop-blur-sm px-3 py-1.5 rounded-full">
              {previewIndex + 1} / {photos.length}
            </span>
          </div>

          {/* Prev */}
          {photos.length > 1 && (
            <button
              onClick={(e) => { e.stopPropagation(); goPrev(); }}
              className="absolute left-4 z-50 w-12 h-12 rounded-full bg-white/10 backdrop-blur-md flex items-center justify-center text-white hover:bg-white/20 transition-colors"
            >
              <ChevronLeft className="w-6 h-6" />
            </button>
          )}

          {/* Image */}
          <div className="relative max-w-5xl w-full mx-16" onClick={e => e.stopPropagation()}>
            <Image
              src={photos[previewIndex].photo_url}
              alt={photos[previewIndex].alt || 'Gallery photo'}
              width={1200}
              height={800}
              className="w-full max-h-[85vh] object-contain rounded-xl"
            />
          </div>

          {/* Next */}
          {photos.length > 1 && (
            <button
              onClick={(e) => { e.stopPropagation(); goNext(); }}
              className="absolute right-4 z-50 w-12 h-12 rounded-full bg-white/10 backdrop-blur-md flex items-center justify-center text-white hover:bg-white/20 transition-colors"
            >
              <ChevronRight className="w-6 h-6" />
            </button>
          )}

          {/* Thumbnail strip */}
          {photos.length > 1 && (
            <div className="absolute bottom-4 left-1/2 -translate-x-1/2 z-50 flex gap-2 max-w-md overflow-x-auto px-4 py-2">
              {photos.map((photo, i) => (
                <button
                  key={photo.id}
                  onClick={(e) => { e.stopPropagation(); setPreviewIndex(i); }}
                  className={`relative w-12 h-12 rounded-lg overflow-hidden shrink-0 border-2 transition-all ${
                    i === previewIndex ? 'border-white scale-110' : 'border-transparent opacity-60 hover:opacity-100'
                  }`}
                >
                  <Image src={photo.photo_url} alt="" fill className="object-cover" />
                </button>
              ))}
            </div>
          )}
        </div>
      )}
    </>
  );
}
