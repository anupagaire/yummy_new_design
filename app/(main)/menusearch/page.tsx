'use client';
import { Suspense, useState, useEffect } from 'react';
import { useSearchParams } from 'next/navigation';
import MenuComparison from '@/components/home/MenuComparision';

// ── Skeleton Loader ─────────────────────────────────────────
function MenuSearchSkeleton() {
  return (
    <div className="min-h-screen bg-[#FAF9F6]">
      {/* Header Skeleton */}
      <div className="bg-gradient-to-br from-primaryvia-[#132842] to-primarypy-14 px-4">
        <div className="max-w-7xl mx-auto">
          <div className="h-3 w-24 bg-accent/30 rounded-full mx-auto mb-3 animate-pulse" />
          <div className="h-8 w-64 bg-white/20 rounded-full mx-auto mb-2 animate-pulse" />
          <div className="h-8 w-48 bg-accent/20 rounded-full mx-auto mb-2 animate-pulse" />
          <div className="h-4 w-56 bg-white/10 rounded-full mx-auto mb-8 animate-pulse" />
        </div>
      </div>

      {/* Content Skeleton */}
      <div className="max-w-7xl mx-auto px-6 sm:px-12 lg:px-16 py-10">
        {/* Filters Skeleton */}
        <div className="flex flex-col sm:flex-row gap-4 mb-8">
          <div className="h-12 flex-1 bg-white rounded-xl border border-primary/5 animate-pulse" />
          <div className="h-12 w-40 bg-white rounded-xl border border-primary/5 animate-pulse" />
          <div className="h-12 w-32 bg-secondary/20 rounded-xl animate-pulse" />
        </div>

        {/* Cards Grid Skeleton */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {[...Array(6)].map((_, i) => (
            <div key={i} className="bg-white rounded-2xl border border-primary/5 overflow-hidden animate-pulse">
              <div className="relative h-48 bg-primary/5">
                <div className="absolute top-3 left-3 h-5 w-16 rounded-full bg-accent/30" />
                <div className="absolute top-3 right-3 h-6 w-12 rounded-full bg-secondary/20" />
              </div>
              <div className="p-5 space-y-3">
                <div className="h-5 bg-primary/10 rounded-full w-3/4" />
                <div className="h-3 bg-primary/5 rounded-full w-1/2" />
                <div className="flex items-center gap-1.5">
                  <div className="w-3 h-3 rounded-full bg-accent/30" />
                  <div className="h-3 bg-primary/5 rounded-full w-1/3" />
                </div>
                <div className="pt-3 border-t border-primary/5">
                  <div className="flex justify-between">
                    <div className="h-4 bg-secondary/20 rounded-full w-20" />
                    <div className="h-4 bg-primary/10 rounded-full w-16" />
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

function MenuSearchContent() {
  const searchParams = useSearchParams();
  const q = searchParams.get('q') ?? '';
  const cityFromUrl = searchParams.get('city') ?? '';
  const [selectedCity, setSelectedCity] = useState(cityFromUrl);

  // Keep local state in sync if the URL changes (e.g. new search from hero)
  useEffect(() => {
    setSelectedCity(cityFromUrl);
  }, [cityFromUrl]);

  return (
    <div className="min-h-screen bg-[#FAF9F6]">
      {/* Header */}
      <div className="relative bg-gradient-to-br from-primaryvia-[#132842] to-primarypy-14 px-4 overflow-hidden">
        {/* Background Blobs */}
        <div className="absolute top-0 right-0 w-[400px] h-[400px] bg-accent/10 rounded-full blur-[100px] -translate-y-1/2 translate-x-1/4" />
        <div className="absolute bottom-0 left-0 w-[300px] h-[300px] bg-secondary/10 rounded-full blur-[100px] translate-y-1/2 -translate-x-1/4" />
        
        <div className="relative z-10 max-w-7xl mx-auto">
          <p className="text-accent text-xs font-semibold uppercase tracking-widest mb-3 text-center">
            Menu Finder
          </p>
          <h1 className="text-white text-3xl sm:text-4xl font-bold text-center mb-2 leading-tight">
            Compare Dishes Across <br />
            <span className="text-accent">Favourite Restaurant</span>
          </h1>
          <p className="text-white/70 text-sm text-center mb-8">
            Ranked by rating · Filter by price
          </p>
        </div>

        {/* Bottom accent line */}
        <div className="absolute bottom-0 left-0 right-0 h-px bg-gradient-to-r from-transparent via-accent/40 to-transparent" />
      </div>

      <MenuComparison
        isHomePage={false}
        initialQuery={q}
        selectedCity={selectedCity}
        onCityChange={setSelectedCity}
      />
    </div>
  );
}

export default function MenuSearchPage() {
  return (
    <Suspense fallback={<MenuSearchSkeleton />}>
      <MenuSearchContent />
    </Suspense>
  );
}