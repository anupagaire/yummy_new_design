'use client';

import { useEffect, useRef, useState } from 'react';
import { MapPin, Loader2 } from 'lucide-react';

// Import Leaflet styles via <link> tags to avoid Turbopack PostCSS panic
// with leaflet's CSS files. JS-only import:
import L from 'leaflet';
import 'leaflet-control-geocoder';


delete (L.Icon.Default.prototype as any)._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-icon-2x.png',
  iconUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-icon.png',
  shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-shadow.png',
});

interface InteractiveLocationPickerProps {
  latitude?: string | number | null;
  longitude?: string | number | null;
  onLocationSelect: (lat: number, lng: number) => void;
  address?: string;
  restaurantName?: string;
}

export default function InteractiveLocationPicker({
  latitude,
  longitude,
  onLocationSelect,
  address,
  restaurantName,
}: InteractiveLocationPickerProps) {
  const mapRef = useRef<HTMLDivElement>(null);
  const mapInstanceRef = useRef<L.Map | null>(null);
  const markerRef = useRef<L.Marker | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [currentLat, setCurrentLat] = useState(
    latitude ? Number(latitude) : 27.7172
  );
  const [currentLng, setCurrentLng] = useState(
    longitude ? Number(longitude) : 85.324
  );

  // Update location and notify parent
  const updateLocation = (lat: number, lng: number) => {
    // ✅ Format to 6 decimal places
    const formattedLat = parseFloat(lat.toFixed(6));
    const formattedLng = parseFloat(lng.toFixed(6));

    setCurrentLat(formattedLat);
    setCurrentLng(formattedLng);
    onLocationSelect(formattedLat, formattedLng);
  };

  // Initialize map on component mount
  useEffect(() => {
    if (!mapRef.current || mapInstanceRef.current) return;

    // Create map instance
    const map = L.map(mapRef.current, {
      center: [currentLat, currentLng],
      zoom: 15,
      zoomControl: false,
    });

    // Add zoom controls to bottom right
    L.control.zoom({ position: 'bottomright' }).addTo(map);

    // Add street layer (OpenStreetMap)
    const streetLayer = L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution: '&copy; OpenStreetMap contributors',
    }).addTo(map);

    // Add satellite layer (Esri)
    const satelliteLayer = L.tileLayer(
      'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
      {
        maxZoom: 19,
        attribution: '&copy; Esri',
      }
    );

   
    const geocoder = (L.Control as any).geocoder({
      position: 'topleft',
      collapsed: false,
      geocoder: ((L.Control as any).Geocoder).photon(), 
      defaultMarkGeocode: false,
      placeholder: 'Search location...',
    });

    geocoder.on('markgeocode', function (e: any) {
      const c = e.geocode.center;
      if (markerRef.current) {
        markerRef.current.setLatLng(c);
      }
      map.fitBounds(e.geocode.bbox);
      updateLocation(c.lat, c.lng);
    });

    geocoder.addTo(map);

    // Remove default attribution text
    map.attributionControl.setPrefix(false);

    // Create draggable marker
    const marker = L.marker([currentLat, currentLng], { draggable: true }).addTo(map);
    markerRef.current = marker;

    // Handle marker drag
    marker.on('dragend', function () {
      const pos = marker.getLatLng();
      updateLocation(pos.lat, pos.lng);
    });

    // Handle map click
    map.on('click', function (e: L.LeafletMouseEvent) {
      marker.setLatLng(e.latlng);
      updateLocation(e.latlng.lat, e.latlng.lng);
    });

    // Store map instance
    mapInstanceRef.current = map;
    setIsLoading(false);

    // Cleanup on unmount
    return () => {
      if (mapInstanceRef.current) {
        mapInstanceRef.current.remove();
        mapInstanceRef.current = null;
      }
    };
  }, []);

  // Inject leaflet CSS dynamically to avoid Turbopack PostCSS panic
  useEffect(() => {
    const cssLinks: HTMLLinkElement[] = [];
    const sheets = [
      'https://unpkg.com/leaflet@1.9.4/dist/leaflet.css',
      'https://unpkg.com/leaflet-control-geocoder@2.4.0/dist/Control.Geocoder.css',
    ];
    sheets.forEach((href) => {
      if (!document.querySelector(`link[href="${href}"]`)) {
        const link = document.createElement('link');
        link.rel = 'stylesheet';
        link.href = href;
        document.head.appendChild(link);
        cssLinks.push(link);
      }
    });
    return () => { cssLinks.forEach((l) => l.remove()); };
  }, []);

  // Update marker position when props change
  useEffect(() => {
    if (
      latitude &&
      longitude &&
      markerRef.current &&
      mapInstanceRef.current
    ) {
      const lat = Number(latitude);
      const lng = Number(longitude);
      if (!isNaN(lat) && !isNaN(lng)) {
        markerRef.current.setLatLng([lat, lng]);
        mapInstanceRef.current.setView([lat, lng], 15);
        setCurrentLat(lat);
        setCurrentLng(lng);
      }
    }
  }, [latitude, longitude]);

  // Copy coordinates to clipboard
  const copyCoordinates = async () => {
    try {
      await navigator.clipboard.writeText(`${currentLat}, ${currentLng}`);
      alert(`Coordinates copied:\n${currentLat.toFixed(6)}, ${currentLng.toFixed(6)}`);
    } catch {
      alert('Unable to copy coordinates. Please select and copy manually.');
    }
  };

  return (
    <div className="space-y-4">
      {/* Map Container */}
      <div className="relative w-full">
        <div
          ref={mapRef}
          className="w-full h-[400px] rounded-xl overflow-hidden border border-gray-200 bg-gray-100"
        />
        
        {/* Loading State */}
        {isLoading && (
          <div className="absolute inset-0 flex flex-col items-center justify-center bg-gray-100 rounded-xl">
            <Loader2 className="w-8 h-8 animate-spin text-primary" />
            <span className="text-sm text-gray-500 mt-2">Loading map...</span>
          </div>
        )}
      </div>

      {/* Coordinates Display */}
      <div className="grid grid-cols-2 gap-4">
        <div className="bg-blue-50 rounded-lg p-3 border border-blue-200">
          <label className="text-xs font-semibold text-gray-600 block mb-1">
            Latitude
          </label>
          <div className="flex items-center gap-2">
            <MapPin className="w-4 h-4 text-blue-600" />
            <span className="font-mono text-sm font-medium">
              {currentLat.toFixed(6)}
            </span>
          </div>
        </div>
        <div className="bg-blue-50 rounded-lg p-3 border border-blue-200">
          <label className="text-xs font-semibold text-gray-600 block mb-1">
            Longitude
          </label>
          <div className="flex items-center gap-2">
            <MapPin className="w-4 h-4 text-blue-600" />
            <span className="font-mono text-sm font-medium">
              {currentLng.toFixed(6)}
            </span>
          </div>
        </div>
      </div>

      {/* Instructions & Actions */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
        <p className="text-xs text-gray-500">
          💡 Click on the map or drag the pin to set exact location
        </p>
        <button
          onClick={copyCoordinates}
          className="inline-flex items-center gap-2 px-4 py-2 bg-gray-100 hover:bg-gray-200 rounded-lg text-sm font-medium transition-colors"
        >
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 5H6a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2v-1M8 5a2 2 0 002 2h2a2 2 0 002-2M8 5a2 2 0 012-2h2a2 2 0 012 2m0 0h2a2 2 0 012 2v3m2 4H10m0 0l3-3m-3 3l3 3" />
          </svg>
          Copy Coordinates
        </button>
      </div>

      {/* Show address if available */}
      {address && (
        <div className="bg-gray-50 rounded-lg p-3 border border-gray-200">
          <p className="text-xs text-gray-500">📍 {address}</p>
        </div>
      )}
    </div>
  );
}