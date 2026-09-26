'use client';

import { useState } from 'react';
import { MapPin, LocateFixed, X, Search } from 'lucide-react';

interface SearchAndFilterBarProps {
  search: string;
  onSearchChange: (search: string) => void;
  selectedCity: string;
  onCityChange: (city: string) => void;
  onClear: () => void;
  availableCities: string[];
  locationBanner?: string;
  onLocationBannerChange?: (banner: string) => void;
  onLocationChange?: (lat: number | null, lng: number | null, radius: number) => void;
}

const RADIUS_OPTIONS = [2, 5, 10, 25, 50];

function CityPickerModal({
  cities,
  selectedCity,
  onSelect,
  onClear,
  open,
  onClose,
  onOpen,
  disabled = false,
}: {
  cities: string[];
  selectedCity: string;
  onSelect: (city: string) => void;
  onClear: () => void;
  open: boolean;
  onClose: () => void;
  onOpen: () => void;
  disabled?: boolean;
}) {
  const [query, setQuery] = useState('');

  const filtered = cities.filter((c) =>
    c.toLowerCase().includes(query.toLowerCase())
  );

  return (
    <>
      <button
        onClick={onOpen}
        disabled={disabled}
        className="flex items-center gap-2 px-4 py-2.5 rounded-full border-2 border-primary/15 text-primary text-sm font-medium hover:border-primary/40 transition-all bg-white shrink-0 disabled:opacity-50 disabled:cursor-not-allowed"
      >
        <MapPin size={14} className="text-secondary" />
        <span className="truncate max-w-25 sm:max-w-none">
          {selectedCity ? selectedCity : 'Select City'}
        </span>
        {selectedCity && (
          <span
            onClick={(e) => {
              e.stopPropagation();
              onClear();
            }}
            className="ml-0.5 text-primary/50 hover:text-secondary transition-colors"
          >
            <X size={13} />
          </span>
        )}
      </button>

      {open && (
        <div
          className="fixed inset-0 z-50 bg-primary/50 flex items-end sm:items-center justify-center p-4"
          onClick={onClose}
        >
          <div
            className="bg-white rounded-2xl w-full max-w-md p-5 sm:p-6 relative max-h-[80vh] flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header */}
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-bold text-primary">Select a City</h3>
              <button onClick={onClose} className="text-primary/50 hover:text-secondary transition-colors">
                <X size={20} />
              </button>
            </div>

            {/* Search input */}
            <div className="relative mb-4">
              <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-primary/40" />
              <input
                type="text"
                placeholder="Search city..."
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                autoFocus
                className="w-full pl-9 pr-4 py-2.5 rounded-xl border border-gray-200 text-sm focus:outline-none focus:ring-2 focus:ring-secondary/40 focus:border-secondary"
              />
            </div>

            {/* City grid — scrollable */}
            <div className="overflow-y-auto flex-1">
              <button
                onClick={() => {
                  onClear();
                  onClose();
                }}
                className={`w-full text-left px-4 py-2.5 rounded-xl text-sm mb-2 transition-all font-medium
                  ${!selectedCity
                    ? 'bg-primary text-white'
                    : 'text-gray-600 hover:bg-gray-50'}`}
              >
                🌐 All Cities
              </button>

              {filtered.length === 0 ? (
                <p className="text-center text-primary/50 text-sm py-6">No city found</p>
              ) : (
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {filtered.map((city) => (
                    <button
                      key={city}
                      onClick={() => {
                        onSelect(city);
                        onClose();
                        setQuery('');
                      }}
                      className={`flex items-center gap-1.5 px-3 py-2.5 rounded-xl text-sm border transition-all font-medium
                        ${selectedCity === city
                          ? 'bg-primary text-white border-primary'
                          : 'bg-white text-gray-600 border-gray-200 hover:border-primary/40 hover:text-primary'}`}
                    >
                      <MapPin size={12} className={selectedCity === city ? 'text-accent' : 'text-primary/40'} />
                      <span className="truncate">{city}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
}

export default function SearchAndFilterBar({
  search,
  onSearchChange,
  selectedCity,
  onCityChange,
  onClear,
  availableCities,
  locationBanner = '',
  onLocationBannerChange,
  onLocationChange,
}: SearchAndFilterBarProps) {
  const [detecting, setDetecting] = useState(false);
  const [cityModalOpen, setCityModalOpen] = useState(false);
  const [radius, setRadius] = useState(10);
  const [nearMeActive, setNearMeActive] = useState(false);

  const handleDetectLocation = () => {
    if (!navigator.geolocation) {
      alert('Geolocation is not supported by your browser.');
      return;
    }
    setDetecting(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const lat = pos.coords.latitude;
        const lng = pos.coords.longitude;
        setDetecting(false);
        setNearMeActive(true);
        onCityChange(''); // mutually exclusive with city filter
        onLocationChange?.(lat, lng, radius);
        onLocationBannerChange?.(`Showing restaurants within ${radius}km of you`);
      },
      (err) => {
        setDetecting(false);
        if (err.code === err.PERMISSION_DENIED) {
          alert('Location permission denied. Please allow location access and try again.');
        } else {
          alert('Could not get your location. Please select a city manually.');
        }
      }
    );
  };

  const handleRadiusChange = (newRadius: number) => {
    setRadius(newRadius);
    if (nearMeActive) {
      navigator.geolocation.getCurrentPosition((pos) => {
        onLocationChange?.(pos.coords.latitude, pos.coords.longitude, newRadius);
        onLocationBannerChange?.(`Showing restaurants within ${newRadius}km of you`);
      });
    }
  };

  const clearNearMe = () => {
    setNearMeActive(false);
    onLocationChange?.(null, null, radius);
    onLocationBannerChange?.('');
  };

  const handleCitySelect = (city: string) => {
    setNearMeActive(false);
    onLocationChange?.(null, null, radius);
    onCityChange(city);
    onLocationBannerChange?.('');
  };

  return (
    <div className="w-full">
   
      <div className="flex justify-center mb-4 px-1">
        <div className="relative w-full max-w-md">
          <Search size={16} className="absolute left-4 top-1/2 -translate-y-1/2 text-primary/40" />
          <input
            type="text"
            placeholder="Search venues..."
            value={search}
            onChange={(e) => onSearchChange(e.target.value)}
            className="w-full pl-11 pr-4 py-3 rounded-xl border-2 border-primary/10 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-secondary/30 focus:border-secondary transition-all"
          />
        </div>
      </div>

      <div className="flex flex-wrap justify-center items-center gap-2 mb-3 px-1">
        <button
          onClick={handleDetectLocation}
          disabled={detecting}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-full text-sm font-semibold transition-all disabled:opacity-60 shrink-0 ${
            nearMeActive
              ? 'bg-secondary text-white'
              : 'bg-accent/15 text-primary border-2 border-accent/40 hover:bg-accent/25'
          }`}
        >
          <LocateFixed size={14} className={detecting ? 'animate-spin' : ''} />
          {detecting ? 'Detecting...' : 'Near Me'}
        </button>

        {/* Rendered unconditionally (disabled until the city list arrives):
            conditionally mounting it made the filter row grow after the
            restaurants loaded, shifting the results grid and the footer. */}
        <CityPickerModal
          cities={availableCities}
          selectedCity={selectedCity}
          onSelect={handleCitySelect}
          onClear={() => {
            onClear();
            onLocationBannerChange?.('');
          }}
          open={cityModalOpen}
          onClose={() => setCityModalOpen(false)}
          onOpen={() => setCityModalOpen(true)}
          disabled={availableCities.length === 0}
        />
      </div>

      {nearMeActive && (
        <div className="flex flex-wrap justify-center items-center gap-1.5 mb-4 px-1">
          <span className="text-xs text-primary/50 font-medium mr-1">Radius:</span>
          {RADIUS_OPTIONS.map((km) => (
            <button
              key={km}
              onClick={() => handleRadiusChange(km)}
              className={`px-3 py-1.5 rounded-full text-xs font-semibold border-2 transition-all ${
                radius === km
                  ? 'bg-primary text-white border-primary'
                  : 'bg-white border-gray-200 text-gray-600 hover:border-primary/40'
              }`}
            >
              {km}km
            </button>
          ))}
        </div>
      )}
      {locationBanner && (
        <div className="flex items-center justify-center mb-4 px-1">
          <div className="flex items-center gap-2 bg-accent/15 border-2 border-accent/40 text-primary text-xs sm:text-sm px-4 py-2 rounded-full max-w-full">
            <MapPin size={13} className="text-secondary shrink-0" />
            <span className="truncate">{locationBanner}</span>
            <button onClick={clearNearMe} className="ml-1 text-primary/50 hover:text-secondary transition-colors shrink-0">
              <X size={13} />
            </button>
          </div>
        </div>
      )}

      {selectedCity && !locationBanner && (
        <div className="flex justify-center mb-4 px-1">
          <span className="flex items-center gap-2 bg-primary/5 border-2 border-primary/10 text-primary text-xs sm:text-sm px-4 py-1.5 rounded-full max-w-full">
            <MapPin size={13} className="text-secondary shrink-0" />
            <span className="truncate">
              Showing restaurants in <strong>{selectedCity}</strong>
            </span>
            <button
              onClick={() => onClear()}
              className="ml-1 text-primary/50 hover:text-secondary transition-colors shrink-0"
            >
              <X size={13} />
            </button>
          </span>
        </div>
      )}
    </div>
  );
}