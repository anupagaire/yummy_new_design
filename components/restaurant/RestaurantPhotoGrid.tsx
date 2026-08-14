'use client';

import { useState, useRef, useEffect } from 'react';
import Image from 'next/image';
import { 
  ChevronLeft, 
  ChevronRight, 
  Grid, 
  LayoutGrid, 
  Image as ImageIcon,
  ZoomIn,
  X,
  Heart,
  Share2,
  Download,
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';

interface Photo {
  id: string;
  photo_url: string;
  caption?: string;
  created_at?: string;
}

interface RestaurantPhotoGridProps {
  photos: Photo[];
  restaurantName: string;
  perPage?: number;
}

const resolveUrl = (photoUrl: string): string => {
  if (!photoUrl) return '';
  if (photoUrl.startsWith('http')) return photoUrl;
  
  const baseUrl = process.env.NEXT_PUBLIC_IMAGE_BASE_URL || '';
  return `${baseUrl}${photoUrl.startsWith('/') ? '' : '/'}${photoUrl}`;
};

export default function RestaurantPhotoGrid({ 
  photos, 
  restaurantName, 
  perPage = 12 
}: RestaurantPhotoGridProps) {
  const [currentPage, setCurrentPage] = useState(1);
  const [selectedPhoto, setSelectedPhoto] = useState<Photo | null>(null);
  const [viewMode, setViewMode] = useState<'grid' | 'masonry'>('grid');
  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null);
  const gridRef = useRef<HTMLDivElement>(null);

  const totalPages = Math.ceil(photos.length / perPage);
  const startIndex = (currentPage - 1) * perPage;
  const currentPhotos = photos.slice(startIndex, startIndex + perPage);

  const goToPage = (page: number) => {
    setCurrentPage(page);
    gridRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const openLightbox = (photo: Photo) => {
    setSelectedPhoto(photo);
  };

  const closeLightbox = () => {
    setSelectedPhoto(null);
  };

  // Lock page scroll while the lightbox is open and restore it on close/unmount
  useEffect(() => {
    if (!selectedPhoto) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = previous;
    };
  }, [selectedPhoto]);

  const navigateLightbox = (direction: 'prev' | 'next') => {
    if (!selectedPhoto) return;
    const currentIndex = photos.findIndex(p => p.id === selectedPhoto.id);
    let newIndex = direction === 'next' ? currentIndex + 1 : currentIndex - 1;
    if (newIndex < 0) newIndex = photos.length - 1;
    if (newIndex >= photos.length) newIndex = 0;
    setSelectedPhoto(photos[newIndex]);
  };

  // Keyboard navigation for lightbox
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (!selectedPhoto) return;
      if (e.key === 'Escape') closeLightbox();
      if (e.key === 'ArrowLeft') navigateLightbox('prev');
      if (e.key === 'ArrowRight') navigateLightbox('next');
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [selectedPhoto]);

  // Get random height for masonry layout
  const getRandomHeight = (index: number) => {
    const heights = ['h-56 sm:h-64', 'h-64 sm:h-72', 'h-72 sm:h-80', 'h-80 sm:h-96', 'h-48 sm:h-56', 'h-72 sm:h-88'];
    return heights[index % heights.length];
  };

  // Container variants for animation
  const containerVariants = {
    hidden: { opacity: 0 },
    show: {
      opacity: 1,
      transition: {
        staggerChildren: 0.05,
      },
    },
  };

  const itemVariants = {
    hidden: { opacity: 0, y: 20 },
    show: { opacity: 1, y: 0 },
  };

  return (
    <div ref={gridRef} className="space-y-4 sm:space-y-6 md:space-y-8">
      {/* Header with Controls */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4 pb-3 sm:pb-4 border-b border-white/5">
        <div>
          <h3 className="text-base sm:text-xl font-light text-white">
            <span className="text-secondary font-serif">{restaurantName}</span>
            <span className="text-white/40 ml-1.5 sm:ml-2">Gallery</span>
          </h3>
          <p className="text-[10px] sm:text-sm text-white/30 mt-0.5 sm:mt-1">
            {photos.length} beautiful moments captured
          </p>
        </div>

        <div className="flex items-center gap-2 sm:gap-3">
          {/* View Mode Toggle */}
          <div className="flex bg-white/5 rounded-full p-0.5 sm:p-1 border border-white/5">
            <button
              onClick={() => setViewMode('grid')}
              className={`p-1.5 sm:p-2 rounded-full transition-all duration-300 ${
                viewMode === 'grid' 
                  ? 'bg-accent/20 text-accent' 
                  : 'text-white/30 hover:text-white/60'
              }`}
            >
              <Grid className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
            </button>
            <button
              onClick={() => setViewMode('masonry')}
              className={`p-1.5 sm:p-2 rounded-full transition-all duration-300 ${
                viewMode === 'masonry' 
                  ? 'bg-accent/20 text-accent' 
                  : 'text-white/30 hover:text-white/60'
              }`}
            >
              <LayoutGrid className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
            </button>
          </div>

          {/* Stats */}
          <div className="hidden sm:flex items-center gap-2 text-xs text-white/30">
            <span className="px-2 sm:px-3 py-1 bg-white/5 rounded-full">
              {Math.ceil(photos.length / perPage)} pages
            </span>
          </div>
        </div>
      </div>

      {/* Photo Grid */}
      <AnimatePresence mode="wait">
        <motion.div
          key={viewMode + currentPage}
          variants={containerVariants}
          initial="hidden"
          animate="show"
          className={`grid gap-2 sm:gap-3 md:gap-4 ${
            viewMode === 'grid' 
              ? 'grid-cols-2 sm:grid-cols-3 lg:grid-cols-4' 
              : 'grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 auto-rows-auto'
          }`}
        >
          {currentPhotos.map((photo, index) => {
            const url = resolveUrl(photo.photo_url);
            if (!url) return null;

            const globalIndex = startIndex + index;
            const isHovered = hoveredIndex === globalIndex;

            return (
              <motion.div
                key={photo.id}
                variants={itemVariants}
                className={`relative group cursor-pointer ${
                  viewMode === 'masonry' ? getRandomHeight(index) : 'aspect-square'
                }`}
                onMouseEnter={() => setHoveredIndex(globalIndex)}
                onMouseLeave={() => setHoveredIndex(null)}
                onClick={() => openLightbox(photo)}
              >
                <div className="relative w-full h-full rounded-xl sm:rounded-2xl overflow-hidden">
                  <Image
                    src={url}
                    alt={`${restaurantName} - Photo ${globalIndex + 1}`}
                    fill
                    className="object-cover transition-transform duration-700 group-hover:scale-110"
                    sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 25vw"
                  />

                  {/* Overlay gradient */}
                  <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-500" />

                  {/* Hover info */}
                  <div className="absolute inset-0 flex flex-col items-center justify-center opacity-0 group-hover:opacity-100 transition-all duration-500">
                    <div className="bg-black/50 backdrop-blur-xl rounded-full p-2 sm:p-3 border border-white/10">
                      <ZoomIn className="w-4 h-4 sm:w-5 sm:h-5 text-white" />
                    </div>
                    {photo.caption && (
                      <p className="absolute bottom-2 sm:bottom-3 md:bottom-4 left-2 sm:left-3 md:left-4 right-2 sm:right-3 md:right-4 text-white/80 text-[10px] sm:text-sm font-light truncate">
                        {photo.caption}
                      </p>
                    )}
                  </div>

                  {/* Photo number badge */}
                  <div className="absolute top-2 sm:top-3 right-2 sm:right-3 bg-black/40 backdrop-blur-sm px-1.5 sm:px-2 py-0.5 sm:py-1 rounded-lg text-[8px] sm:text-[10px] text-white/60">
                    #{globalIndex + 1}
                  </div>

                  {/* Corner accents */}
                  <div className="absolute top-2 sm:top-3 left-2 sm:left-3 w-4 sm:w-6 h-4 sm:h-6 border-t-2 border-l-2 border-white/0 group-hover:border-white/20 transition-all duration-300" />
                  <div className="absolute bottom-2 sm:bottom-3 right-2 sm:right-3 w-4 sm:w-6 h-4 sm:h-6 border-b-2 border-r-2 border-white/0 group-hover:border-white/20 transition-all duration-300" />
                </div>
              </motion.div>
            );
          })}
        </motion.div>
      </AnimatePresence>

      {/* Empty State */}
      {photos.length === 0 && (
        <div className="text-center py-12 sm:py-20">
          <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-full bg-white/5 flex items-center justify-center mx-auto mb-3 sm:mb-4">
            <ImageIcon className="w-6 h-6 sm:w-8 sm:h-8 text-white/20" />
          </div>
          <p className="text-white/40 text-sm sm:text-base">No photos available yet</p>
        </div>
      )}

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex flex-col sm:flex-row items-center justify-between gap-3 sm:gap-4 pt-4 sm:pt-6 border-t border-white/5">
          <div className="text-[10px] sm:text-sm text-white/30">
            Showing {startIndex + 1} - {Math.min(startIndex + perPage, photos.length)} of {photos.length}
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2">
            <button
              onClick={() => goToPage(currentPage - 1)}
              disabled={currentPage === 1}
              className="p-1.5 sm:p-2 rounded-lg border border-white/10 hover:border-accent/30 disabled:opacity-30 disabled:cursor-not-allowed transition-all duration-300 hover:bg-accent/5"
            >
              <ChevronLeft className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
            </button>

            <div className="flex gap-0.5 sm:gap-1">
              {Array.from({ length: Math.min(totalPages, 7) }, (_, i) => {
                let pageNum: number;
                if (totalPages <= 7) {
                  pageNum = i + 1;
                } else if (currentPage <= 4) {
                  pageNum = i + 1;
                } else if (currentPage >= totalPages - 3) {
                  pageNum = totalPages - 6 + i;
                } else {
                  pageNum = currentPage - 3 + i;
                }

                if (pageNum < 1 || pageNum > totalPages) return null;

                const isActive = pageNum === currentPage;
                const isEllipsis = (i === 0 && pageNum > 1) || (i === 6 && pageNum < totalPages);

                if (isEllipsis && totalPages > 7) {
                  return (
                    <span key={`ellipsis-${i}`} className="px-1.5 sm:px-2 text-white/20 text-xs sm:text-sm">…</span>
                  );
                }

                return (
                  <button
                    key={pageNum}
                    onClick={() => goToPage(pageNum)}
                    className={`min-w-[28px] sm:min-w-[36px] h-7 sm:h-9 px-2 sm:px-3 rounded-lg text-[10px] sm:text-sm font-medium transition-all duration-300 ${
                      isActive
                        ? 'bg-accent text-white shadow-lg shadow-accent/20'
                        : 'text-white/40 hover:text-white hover:bg-white/5'
                    }`}
                  >
                    {pageNum}
                  </button>
                );
              })}
            </div>

            <button
              onClick={() => goToPage(currentPage + 1)}
              disabled={currentPage === totalPages}
              className="p-1.5 sm:p-2 rounded-lg border border-white/10 hover:border-accent/30 disabled:opacity-30 disabled:cursor-not-allowed transition-all duration-300 hover:bg-accent/5"
            >
              <ChevronRight className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
            </button>
          </div>
        </div>
      )}

      {/* Lightbox */}
      <AnimatePresence>
        {selectedPhoto && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 bg-black/95 backdrop-blur-xl flex items-center justify-center p-2 sm:p-4"
            onClick={closeLightbox}
          >
            {/* Close button */}
            <button
              onClick={closeLightbox}
              className="absolute top-3 sm:top-4 md:top-6 right-3 sm:right-4 md:right-6 p-1.5 sm:p-2 rounded-full bg-white/10 hover:bg-white/20 transition-all duration-300"
            >
              <X className="w-5 h-5 sm:w-6 sm:h-6 text-white" />
            </button>

            {/* Navigation */}
            <button
              onClick={(e) => { e.stopPropagation(); navigateLightbox('prev'); }}
              className="absolute left-2 sm:left-4 md:left-8 p-2 sm:p-3 rounded-full bg-white/10 hover:bg-white/20 transition-all duration-300"
            >
              <ChevronLeft className="w-5 h-5 sm:w-6 sm:h-6 text-white" />
            </button>

            <button
              onClick={(e) => { e.stopPropagation(); navigateLightbox('next'); }}
              className="absolute right-2 sm:right-4 md:right-8 p-2 sm:p-3 rounded-full bg-white/10 hover:bg-white/20 transition-all duration-300"
            >
              <ChevronRight className="w-5 h-5 sm:w-6 sm:h-6 text-white" />
            </button>

            {/* Image */}
            <motion.div
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              className="relative w-[95vw] sm:w-[90vw] h-[70vh] sm:h-[80vh] max-w-6xl"
              onClick={(e) => e.stopPropagation()}
            >
              <Image
                src={resolveUrl(selectedPhoto.photo_url)}
                alt={selectedPhoto.caption || `${restaurantName} - Gallery`}
                fill
                className="object-contain"
                priority
                sizes="(max-width: 768px) 95vw, 90vw"
              />

              {/* Lightbox info */}
              <div className="absolute bottom-0 left-0 right-0 p-4 sm:p-6 bg-gradient-to-t from-black/80 to-transparent">
                <div className="flex flex-wrap items-center justify-between gap-3 sm:gap-4">
                  <div className="min-w-0 flex-1">
                    {selectedPhoto.caption && (
                      <p className="text-white/80 text-sm sm:text-lg font-light truncate">{selectedPhoto.caption}</p>
                    )}
                    <p className="text-white/30 text-[10px] sm:text-sm mt-0.5 sm:mt-1">
                      {restaurantName} • {photos.findIndex(p => p.id === selectedPhoto.id) + 1} of {photos.length}
                    </p>
                  </div>
                  <div className="flex items-center gap-1 sm:gap-2 shrink-0">
                    <button className="p-1.5 sm:p-2 rounded-full bg-white/10 hover:bg-white/20 transition-all duration-300">
                      <Heart className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-white" />
                    </button>
                    <button className="p-1.5 sm:p-2 rounded-full bg-white/10 hover:bg-white/20 transition-all duration-300">
                      <Share2 className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-white" />
                    </button>
                    <button className="p-1.5 sm:p-2 rounded-full bg-white/10 hover:bg-white/20 transition-all duration-300">
                      <Download className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-white" />
                    </button>
                  </div>
                </div>
              </div>
            </motion.div>

            {/* Counter */}
            <div className="absolute top-3 sm:top-4 md:top-6 left-3 sm:left-4 md:left-6 text-white/40 text-[10px] sm:text-sm">
              {photos.findIndex(p => p.id === selectedPhoto.id) + 1} / {photos.length}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}