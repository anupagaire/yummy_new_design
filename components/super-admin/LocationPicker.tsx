'use client';

import { useState } from 'react';
import { MapPin } from 'lucide-react';

interface LocationPickerProps {
  latitude?: string | number | null;
  longitude?: string | number | null;
  onLocationSelect: (lat: number, lng: number) => void;
  address?: string; // ✅ Add this
}

export default function LocationPicker({ 
  latitude, 
  longitude, 
  onLocationSelect,
  address = '' // ✅ Add default value
}: LocationPickerProps) {
  const [lat, setLat] = useState(latitude ? Number(latitude) : 27.7172);
  const [lng, setLng] = useState(longitude ? Number(longitude) : 85.3240);

  const handleLatChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = parseFloat(e.target.value);
    if (!isNaN(val) && val >= -90 && val <= 90) {
      setLat(val);
      onLocationSelect(val, lng);
    }
  };

  const handleLngChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = parseFloat(e.target.value);
    if (!isNaN(val) && val >= -180 && val <= 180) {
      setLng(val);
      onLocationSelect(lat, val);
    }
  };

  return (
    <div className="space-y-4">
      <div className="bg-blue-50 rounded-xl p-5 border border-blue-200">
        <div className="flex items-center gap-2 mb-3">
          <MapPin className="w-5 h-5 text-blue-600" />
          <span className="font-semibold text-blue-800">Set Restaurant Location</span>
        </div>
        
        <p className="text-sm text-blue-700 mb-4">
          Enter the latitude and longitude of your restaurant. 
          Find these coordinates on Google Maps by right-clicking on the exact location.
        </p>

        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="text-xs font-semibold text-gray-600 block mb-1.5">
              Latitude (-90 to 90)
            </label>
            <input
              type="number"
              step="0.000001"
              min="-90"
              max="90"
              value={lat}
              onChange={handleLatChange}
              className="w-full px-3 py-2 rounded-lg border border-gray-300 text-sm focus:border-blue-500 focus:ring-1 focus:ring-blue-500 outline-none"
            />
          </div>
          <div>
            <label className="text-xs font-semibold text-gray-600 block mb-1.5">
              Longitude (-180 to 180)
            </label>
            <input
              type="number"
              step="0.000001"
              min="-180"
              max="180"
              value={lng}
              onChange={handleLngChange}
              className="w-full px-3 py-2 rounded-lg border border-gray-300 text-sm focus:border-blue-500 focus:ring-1 focus:ring-blue-500 outline-none"
            />
          </div>
        </div>

        <div className="mt-4">
          <a
            href={`https://www.google.com/maps?q=${lat},${lng}`}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 text-sm text-blue-600 hover:text-blue-800 underline"
          >
            📍 Open in Google Maps to find exact coordinates
            <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14" />
            </svg>
          </a>
        </div>
      </div>

      {/* Static map preview */}
      <div className="relative w-full h-[200px] rounded-xl overflow-hidden border border-gray-200 bg-gray-100">
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <MapPin className="w-8 h-8 text-gray-400 mb-2" />
          <p className="text-sm text-gray-500 font-medium">
            📍 {lat.toFixed(6)}, {lng.toFixed(6)}
          </p>
          {address && (
            <p className="text-xs text-gray-400 mt-1">
              {address}
            </p>
          )}
        </div>
      </div>

      <p className="text-xs text-gray-400 text-center">
        💡 Tip: Right-click on any location in Google Maps to copy coordinates
      </p>
    </div>
  );
}