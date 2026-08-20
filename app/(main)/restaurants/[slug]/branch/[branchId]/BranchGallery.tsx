'use client';

import { useState } from 'react';
import Image from 'next/image';
import { X } from 'lucide-react';

interface Photo {
  id: number;
  photo_url: string;
  alt?: string;
}

interface Props {
  photos: Photo[];
}

export default function BranchGallery({ photos }: Props) {
  const [preview, setPreview] = useState<string | null>(null);

  return (
    <>
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
        {photos.map(photo => (
          <button
            key={photo.id}
            onClick={() => setPreview(photo.photo_url)}
            className="relative aspect-square rounded-xl overflow-hidden group"
          >
            <Image
              src={photo.photo_url}
              alt={photo.alt || 'Gallery photo'}
              fill
              className="object-cover group-hover:scale-105 transition-transform duration-300"
            />
            <div className="absolute inset-0 bg-black/0 group-hover:bg-black/10 transition-colors" />
          </button>
        ))}
      </div>

      {preview && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4"
          onClick={() => setPreview(null)}
        >
          <div className="relative max-w-4xl w-full" onClick={e => e.stopPropagation()}>
            <button
              onClick={() => setPreview(null)}
              className="absolute -top-10 right-0 text-white text-sm flex items-center gap-1 hover:opacity-70"
            >
              <X className="w-5 h-5" /> Close
            </button>
            <Image
              src={preview}
              alt="Preview"
              width={1200}
              height={800}
              className="w-full max-h-[80vh] object-contain rounded-xl"
            />
          </div>
        </div>
      )}
    </>
  );
}
