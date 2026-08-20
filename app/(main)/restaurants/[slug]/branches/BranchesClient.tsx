'use client';

import Link from 'next/link';
import Image from 'next/image';
import { useState } from 'react';
import { MapPin, ExternalLink, Search } from 'lucide-react';

/* ── Types ─────────────────────────────────────────────────────────────── */
interface Branch {
  id: number;
  name: string;
  address: string;
  city: string;
  latitude?: string | null;
  longitude?: string | null;
  cover_photo?: string | null;
  menu_count?: number;
}

/* ── Component ─────────────────────────────────────────────────────────── */
export default function BranchesClient({
  branches,
  brandSlug,
  restaurantName,
  brandLatitude,
  brandLongitude,
}: {
  branches: Branch[];
  brandSlug: string;
  restaurantName: string;
  brandLatitude?: string | number | null;
  brandLongitude?: string | number | null;
}) {
  const [search, setSearch] = useState('');

  const filteredBranches = branches.filter(
    (b) =>
      b.name.toLowerCase().includes(search.toLowerCase()) ||
      b.city.toLowerCase().includes(search.toLowerCase()) ||
      b.address.toLowerCase().includes(search.toLowerCase())
  );

  // Map
  const branchesWithCoords = branches.filter(
    (b) => b.latitude && b.longitude && parseFloat(b.latitude) !== 0 && parseFloat(b.longitude) !== 0
  );

  const buildMapUrl = () => {
    if (branchesWithCoords.length > 0) {
      if (branchesWithCoords.length === 1) {
        const b = branchesWithCoords[0];
        return `https://www.google.com/maps?q=${b.latitude},${b.longitude}&z=14&output=embed`;
      }
      const markers = branchesWithCoords.map((b) => `${b.latitude},${b.longitude}`).join('|');
      return `https://www.google.com/maps?q=${markers}&z=12&output=embed`;
    }
    if (brandLatitude && brandLongitude) {
      return `https://www.google.com/maps?q=${brandLatitude},${brandLongitude}&z=14&output=embed`;
    }
    return null;
  };

  const mapUrl = buildMapUrl();

  return (
    <div>
      {/* Search */}
      <div className="max-w-md mb-8">
        <div className="relative">
          <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search branches by name, city or address..."
            className="w-full pl-12 pr-4 py-3.5 bg-white border border-gray-200 rounded-2xl text-sm text-gray-800 placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-amber-500/30 focus:border-amber-500 shadow-sm transition-all"
          />
        </div>
      </div>

      {/* Branch Grid */}
      {filteredBranches.length === 0 ? (
        <div className="text-center py-16 bg-white rounded-2xl border border-gray-100">
          <p className="text-4xl mb-3">🔍</p>
          <p className="text-gray-500 text-sm font-medium">
            {search ? 'No branches match your search.' : 'No branches found.'}
          </p>
        </div>
      ) : (
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {filteredBranches.map((branch, index) => (
            <Link
              key={branch.id}
              href={`/restaurants/${brandSlug}/branch/${branch.id}`}
              className="group bg-white rounded-2xl border border-gray-100 overflow-hidden hover:shadow-lg hover:border-amber-200 transition-all duration-300 flex flex-col"
            >
              {/* Cover Photo */}
              {branch.cover_photo ? (
                <div className="relative h-44 overflow-hidden">
                  <Image
                    src={branch.cover_photo}
                    alt={branch.name}
                    fill
                    className="object-cover group-hover:scale-105 transition-transform duration-500"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/50 to-transparent" />
                  <div className="absolute top-3 left-3">
                    <span className="text-xs font-bold text-white bg-amber-500/90 px-2.5 py-1 rounded-full backdrop-blur-sm">
                      #{index + 1}
                    </span>
                  </div>
                  {branch.menu_count !== undefined && branch.menu_count > 0 && (
                    <div className="absolute top-3 right-3">
                      <span className="text-xs font-bold text-white bg-black/40 px-2.5 py-1 rounded-full backdrop-blur-sm">
                        {branch.menu_count} items
                      </span>
                    </div>
                  )}
                </div>
              ) : (
                <div className="h-44 bg-gradient-to-br from-amber-50 to-orange-50 flex items-center justify-center">
                  <div className="w-16 h-16 rounded-2xl bg-amber-100 flex items-center justify-center">
                    <MapPin className="w-8 h-8 text-amber-600" />
                  </div>
                </div>
              )}

              <div className="p-5 flex-1 flex flex-col">
                <h3 className="font-bold text-gray-900 text-base group-hover:text-amber-700 transition-colors mb-2">
                  {branch.name}
                </h3>

                <div className="flex items-center gap-1.5 text-gray-400 mb-4">
                  <MapPin className="w-3.5 h-3.5 shrink-0" />
                  <p className="text-sm truncate">{branch.address}{branch.city ? `, ${branch.city}` : ''}</p>
                </div>

                <div className="mt-auto flex items-center justify-between pt-4 border-t border-gray-100">
                  <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-amber-600 group-hover:text-amber-700 transition-colors">
                    View Branch
                    <ExternalLink className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" />
                  </span>
                  <div className="w-8 h-8 rounded-full bg-amber-50 group-hover:bg-amber-100 flex items-center justify-center transition-colors">
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" className="text-amber-600">
                      <path d="M9 18l6-6-6-6" />
                    </svg>
                  </div>
                </div>
              </div>
            </Link>
          ))}
        </div>
      )}

      {/* Map Section */}
      {mapUrl && (
        <section className="mt-12">
          <div className="flex items-center justify-between mb-6">
            <div>
              <p className="text-[10px] font-bold tracking-[0.2em] uppercase text-gray-400 mb-1">Find Us</p>
              <h2 className="text-2xl font-bold text-gray-900">
                All Locations <span className="text-amber-600">Map</span>
              </h2>
            </div>
            {brandLatitude && brandLongitude && (
              <a
                href={`https://www.google.com/maps/dir/?api=1&destination=${brandLatitude},${brandLongitude}`}
                target="_blank"
                rel="noopener noreferrer"
                className="hidden sm:inline-flex items-center gap-2 px-4 py-2 rounded-full border border-amber-200 text-sm font-semibold text-amber-700 hover:bg-amber-50 transition-colors"
              >
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M3 11l19-9-9 19-2-8-8-2z" />
                </svg>
                Get Directions
              </a>
            )}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
            <div className="lg:col-span-2 relative rounded-2xl overflow-hidden aspect-[16/10] border border-gray-200">
              <iframe
                src={mapUrl}
                width="100%"
                height="100%"
                style={{ border: 0 }}
                loading="lazy"
                allowFullScreen
                referrerPolicy="no-referrer-when-downgrade"
                title={`${restaurantName} branch locations`}
              />
            </div>

            <div className="bg-white rounded-2xl border border-gray-100 p-5 overflow-y-auto max-h-[500px]">
              <h3 className="font-bold text-gray-900 mb-4">{branches.length} Locations</h3>
              <div className="space-y-3">
                {branches.map((branch) => (
                  <Link
                    key={branch.id}
                    href={`/restaurants/${brandSlug}/branch/${branch.id}`}
                    className="flex items-start gap-3 p-3 rounded-xl hover:bg-amber-50 transition-colors group"
                  >
                    <div className="w-8 h-8 rounded-lg bg-amber-100 flex items-center justify-center shrink-0 group-hover:bg-amber-200 transition-colors">
                      <MapPin className="w-4 h-4 text-amber-600" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-semibold text-gray-900 group-hover:text-amber-700 transition-colors truncate">{branch.name}</p>
                      <p className="text-xs text-gray-400 truncate mt-0.5">{branch.address}{branch.city ? `, ${branch.city}` : ''}</p>
                    </div>
                    <ExternalLink className="w-3.5 h-3.5 text-gray-300 group-hover:text-amber-500 shrink-0 mt-1 transition-colors" />
                  </Link>
                ))}
              </div>
            </div>
          </div>
        </section>
      )}

      {/* Back Link */}
      <div className="mt-10 text-center">
        <Link
          href={`/restaurants/${brandSlug}`}
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl border border-gray-200 text-sm font-semibold text-gray-600 hover:bg-gray-50 hover:border-gray-300 transition-all"
        >
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M19 12H5M12 19l-7-7 7-7" />
          </svg>
          Back to {restaurantName}
        </Link>
      </div>
    </div>
  );
}
