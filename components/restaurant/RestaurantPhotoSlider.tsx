// components/restaurant/RestaurantPhotoSlider.tsx
'use client';

import { useState } from 'react';
import Image from 'next/image';
import { ChevronLeft, ChevronRight, X } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';

interface Photo {
  id: number;
  photo_url: string;
  caption?: string | null;
}

interface RestaurantPhotoSliderProps {
  photos: Photo[];
  restaurantName: string;
  isLoading?: boolean;
}

const resolveUrl = (photoUrl: string): string => {
  if (!photoUrl) return '';
  if (photoUrl.startsWith('http')) return photoUrl;
  const baseUrl = process.env.NEXT_PUBLIC_IMAGE_BASE_URL || '';
  return `${baseUrl}${photoUrl.startsWith('/') ? '' : '/'}${photoUrl}`;
};

// ── Skeleton Loader ─────────────────────────────────────────
function SliderSkeleton() {
  return (
    <div className="relative w-full aspect-[4/3] md:aspect-[16/9] rounded-2xl sm:rounded-3xl overflow-hidden bg-gray-100">
      <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white/40 to-transparent animate-[shimmer_1.5s_infinite]" />
    </div>
  );
}

export default function RestaurantPhotoSlider({ 
  photos, 
  restaurantName,
  isLoading = false,
}: RestaurantPhotoSliderProps) {
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isLightboxOpen, setIsLightboxOpen] = useState(false);

  if (isLoading || !photos || photos.length === 0) {
    return <SliderSkeleton />;
  }

  const totalSlides = photos.length;

  const goToPrevious = () => {
    setCurrentIndex((prev) => (prev === 0 ? totalSlides - 1 : prev - 1));
  };

  const goToNext = () => {
    setCurrentIndex((prev) => (prev === totalSlides - 1 ? 0 : prev + 1));
  };

  const openLightbox = (index: number) => {
    setCurrentIndex(index);
    setIsLightboxOpen(true);
  };

  return (
    <>
      {/* Main Slider */}
      <div className="relative group/slider">
        <div className="overflow-hidden rounded-2xl sm:rounded-3xl bg-gray-50">
          <div
            className="flex transition-transform duration-500 ease-out"
            style={{ transform: `translateX(-${currentIndex * 100}%)` }}
          >
            {photos.map((photo, idx) => {
              const url = resolveUrl(photo.photo_url);
              if (!url) return null;

              return (
                <div
                  key={photo.id}
                  className="relative w-full aspect-[4/3] md:aspect-[16/9] cursor-pointer"
                  onClick={() => openLightbox(idx)}
                >
                  <Image
                    src={url}
                    alt={`${restaurantName} - Photo ${idx + 1}`}
                    fill
                    className="object-cover"
                    priority={idx < 3}
                    sizes="(max-width: 768px) 100vw, (max-width: 1200px) 80vw, 1200px"
                  />
                  {/* Gradient Overlay */}
                  <div className="absolute inset-0 bg-gradient-to-t from-black/40 via-transparent to-transparent opacity-0 group-hover/slider:opacity-100 transition-opacity duration-300" />
                </div>
              );
            })}
          </div>
        </div>

        {/* Navigation Arrows */}
        {totalSlides > 1 && (
          <>
            <button
              onClick={goToPrevious}
              className="absolute left-2 sm:left-4 top-1/2 -translate-y-1/2 bg-white/90 backdrop-blur-sm text-gray-800 p-1.5 sm:p-2 md:p-3 rounded-full shadow-lg hover:scale-110 hover:bg-white transition-all z-10 opacity-0 group-hover/slider:opacity-100"
              aria-label="Previous"
            >
              <ChevronLeft size={16} className="sm:w-[20px] sm:h-[20px]" strokeWidth={2.5} />
            </button>
            <button
              onClick={goToNext}
              className="absolute right-2 sm:right-4 top-1/2 -translate-y-1/2 bg-white/90 backdrop-blur-sm text-gray-800 p-1.5 sm:p-2 md:p-3 rounded-full shadow-lg hover:scale-110 hover:bg-white transition-all z-10 opacity-0 group-hover/slider:opacity-100"
              aria-label="Next"
            >
              <ChevronRight size={16} className="sm:w-[20px] sm:h-[20px]" strokeWidth={2.5} />
            </button>
          </>
        )}

        {/* Counter */}
        <div className="absolute top-2 sm:top-3 md:top-4 right-2 sm:right-3 md:right-4 bg-black/60 backdrop-blur-sm text-white px-2 sm:px-3 py-1 sm:py-1.5 rounded-full text-[10px] sm:text-sm font-medium">
          {currentIndex + 1} / {totalSlides}
        </div>

        {/* Dots */}
        {totalSlides > 1 && (
          <div className="flex justify-center gap-1.5 sm:gap-2 mt-3 sm:mt-4">
            {photos.map((_, index) => (
              <button
                key={index}
                onClick={() => setCurrentIndex(index)}
                className={`h-1.5 sm:h-2 rounded-full transition-all duration-300 ${
                  index === currentIndex 
                    ? 'w-5 sm:w-8 bg-secondary' 
                    : 'w-1.5 sm:w-2 bg-gray-300 hover:bg-gray-400'
                }`}
                aria-label={`Go to photo ${index + 1}`}
              />
            ))}
          </div>
        )}
      </div>

      {/* Lightbox Modal */}
      <AnimatePresence>
        {isLightboxOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 bg-black/95 flex items-center justify-center p-2 sm:p-4"
            onClick={() => setIsLightboxOpen(false)}
          >
            {/* Close Button */}
            <button
              onClick={() => setIsLightboxOpen(false)}
              className="absolute top-2 sm:top-3 md:top-4 right-2 sm:right-3 md:right-4 text-white/80 hover:text-white p-1.5 sm:p-2 rounded-full hover:bg-white/10 transition-all z-50"
            >
              <X size={20} className="sm:w-[24px] sm:h-[24px] md:w-[32px] md:h-[32px]" />
            </button>

            {/* Navigation */}
            {totalSlides > 1 && (
              <>
                <button
                  onClick={(e) => { e.stopPropagation(); goToPrevious(); }}
                  className="absolute left-1 sm:left-2 md:left-4 text-white/80 hover:text-white p-2 sm:p-3 rounded-full hover:bg-white/10 transition-all"
                >
                  <ChevronLeft size={20} className="sm:w-[24px] sm:h-[24px] md:w-[32px] md:h-[32px]" />
                </button>
                <button
                  onClick={(e) => { e.stopPropagation(); goToNext(); }}
                  className="absolute right-1 sm:right-2 md:right-4 text-white/80 hover:text-white p-2 sm:p-3 rounded-full hover:bg-white/10 transition-all"
                >
                  <ChevronRight size={20} className="sm:w-[24px] sm:h-[24px] md:w-[32px] md:h-[32px]" />
                </button>
              </>
            )}

            {/* Image */}
            <motion.div
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              transition={{ duration: 0.3 }}
              className="relative w-full max-w-6xl aspect-[4/3] md:aspect-[16/9]"
              onClick={(e) => e.stopPropagation()}
            >
              <Image
                src={resolveUrl(photos[currentIndex].photo_url)}
                alt={`${restaurantName} - Photo ${currentIndex + 1}`}
                fill
                className="object-contain"
                sizes="(max-width: 768px) 100vw, (max-width: 1200px) 80vw, 1200px"
              />
            </motion.div>

            {/* Counter */}
            <div className="absolute bottom-2 sm:bottom-3 md:bottom-4 left-1/2 -translate-x-1/2 text-white/80 text-[10px] sm:text-sm font-medium">
              {currentIndex + 1} / {totalSlides}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}