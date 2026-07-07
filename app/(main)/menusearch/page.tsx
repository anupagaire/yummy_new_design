'use client';
import { Suspense, useState, useEffect } from 'react';
import { useSearchParams } from 'next/navigation';
import MenuComparison from '@/components/home/MenuComparision';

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
    <div className="min-h-screen bg-[#fdf8f3] py-12">
      {/* Header */}
      <div className="bg-gradient-to-br from-primary via-[#132842] to-primary py-14 px-4">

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
    <Suspense fallback={
      <div className="min-h-screen bg-[#fdf8f3] flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin w-8 h-8 border-2 border-secondary border-t-transparent rounded-full mx-auto mb-3" />
          <p className="text-secondary text-sm">Loading...</p>
        </div>
      </div>
    }>
      <MenuSearchContent />
    </Suspense>
  );
}