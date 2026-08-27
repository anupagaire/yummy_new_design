'use client';

import { useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { MapPin, Loader2, CheckCircle2, AlertCircle } from 'lucide-react';
import dynamic from 'next/dynamic';
import { getErrorMessage } from '@/lib/errors';
const InteractiveLocationPicker = dynamic(
  () => import('./InteractiveLocationPicker'),
  { 
    ssr: false,
    loading: () => <p className="text-sm text-gray-500">Loading map...</p> 
  }
);
import { apiFetch } from '@/lib/api';
import { useAuth } from '@/context/AuthContext';

interface LocationSettingsProps {
  restaurantId: number;
  initialLatitude?: string | null;
  initialLongitude?: string | null;
  initialAddress?: string;
  restaurantName?: string;
  onUpdate?: () => void;
}

export default function LocationSettings({
  restaurantId,
  initialLatitude,
  initialLongitude,
  initialAddress,
  restaurantName,
  onUpdate,
}: LocationSettingsProps) {
  const { currentUser, profile } = useAuth();
  const [latitude, setLatitude] = useState(initialLatitude || '');
  const [longitude, setLongitude] = useState(initialLongitude || '');
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
  }, [currentUser, profile, restaurantId]);

  const handleLocationSelect = (lat: number, lng: number) => {
    // ✅ Format to 6 decimal places (max 9 digits total)
    // Latitude: -90 to 90 (2 digits before decimal + 6 after = 8 digits)
    // Longitude: -180 to 180 (3 digits before decimal + 6 after = 9 digits)
    const formattedLat = lat.toFixed(6);
    const formattedLng = lng.toFixed(6);
    
    setLatitude(formattedLat);
    setLongitude(formattedLng);
  };

  const handleSave = async () => {
    if (!latitude || !longitude) {
      setError('Please select a location on the map');
      return;
    }

    // ✅ Validate format before sending
    const latNum = parseFloat(latitude);
    const lngNum = parseFloat(longitude);
    
    if (isNaN(latNum) || isNaN(lngNum)) {
      setError('Invalid coordinates format');
      return;
    }

    // ✅ Check if total digits exceed 9
    const latDigits = latitude.replace('-', '').replace('.', '').length;
    const lngDigits = longitude.replace('-', '').replace('.', '').length;
    
    if (latDigits > 9) {
      setError(`Latitude has ${latDigits} digits. Maximum allowed is 9 digits total.`);
      return;
    }
    
    if (lngDigits > 9) {
      setError(`Longitude has ${lngDigits} digits. Maximum allowed is 9 digits total.`);
      return;
    }

    setLoading(true);
    setError('');
    setSuccess(false);

    try {
      const response = await apiFetch(
        `/api/v1/restaurant/${restaurantId}/`,
        {
          method: 'PATCH',
          body: JSON.stringify({
            latitude: latNum,
            longitude: lngNum,
          }),
        }
      );

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        console.error('❌ Error response:', errorData);
        throw new Error(errorData.message || 'Failed to update location');
      }

      await response.json();

      setSuccess(true);
      if (onUpdate) onUpdate();

      setTimeout(() => setSuccess(false), 3000);
    } catch (err: any) {
  console.error('❌ Error saving location:', err);
  setError(getErrorMessage(err) || 'Failed to save location');
}finally {
      setLoading(false);
    }
  };

  const hasLocation = latitude && longitude;

  return (
    <Card className="border border-gray-200 shadow-sm">
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-xl">
          <MapPin className="w-5 h-5 text-secondary" />
          Restaurant Location
        </CardTitle>
        <p className="text-sm text-gray-500 mt-1">
          Click on the map or drag the pin to set your restaurant&apos;s exact location.
          This will be used for:
        </p>
        <ul className="text-xs text-gray-500 mt-2 space-y-1 list-disc pl-5">
          <li>Showing accurate location on your restaurant page</li>
          <li>SEO optimization (Google will know your exact location)</li>
          <li>Better search results for customers</li>
        </ul>
      </CardHeader>

      <CardContent className="space-y-4">
        <InteractiveLocationPicker
          latitude={latitude}
          longitude={longitude}
          onLocationSelect={handleLocationSelect}
          address={initialAddress || ''}
          restaurantName={restaurantName}
        />

        {hasLocation && (
          <div className="bg-blue-50 rounded-lg p-3 flex items-center gap-2">
            <MapPin className="w-4 h-4 text-blue-600" />
            <span className="text-sm text-gray-700">
              Current Location:{' '}
              <strong>{parseFloat(latitude).toFixed(6)}</strong>,{' '}
              <strong>{parseFloat(longitude).toFixed(6)}</strong>
            </span>
          </div>
        )}

       {error && (
  <div className="animate-in slide-in-from-top-2 duration-300">
    <div className="relative px-4 py-3 rounded-xl border-2 border-red-500/50 bg-red-50 shadow-lg shadow-red-500/10">
      <div className="flex items-center gap-3">
        <div className="flex-shrink-0">
          <div className="w-6 h-6 rounded-full bg-red-500 flex items-center justify-center">
            <svg className="w-4 h-4 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
          </div>
        </div>
        <p className="flex-1 text-sm font-medium text-red-800">{error}</p>
        <button 
          onClick={() => setError('')}
          className="flex-shrink-0 p-1 rounded-lg hover:bg-red-100 transition-colors"
        >
          <svg className="w-4 h-4 text-red-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
          </svg>
        </button>
      </div>
    </div>
  </div>
)}

       {success && (
  <div className="animate-in slide-in-from-top-2 duration-300">
    <div className="relative px-4 py-3 rounded-xl border-2 border-green-500/50 bg-green-50 shadow-lg shadow-green-500/10">
      <div className="flex items-center gap-3">
        <div className="flex-shrink-0">
          <div className="w-6 h-6 rounded-full bg-green-500 flex items-center justify-center">
            <CheckCircle2 className="w-4 h-4 text-white" />
          </div>
        </div>
        <p className="flex-1 text-sm font-medium text-green-800">
          Location updated successfully!
        </p>
      </div>
    </div>
  </div>
)}

        <Button
          onClick={handleSave}
          disabled={loading || !latitude || !longitude}
          className="w-full bg-secondary hover:bg-secondary/90"
        >
          {loading ? (
            <>
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              Saving...
            </>
          ) : (
            'Save Location'
          )}
        </Button>
      </CardContent>
    </Card>
  );
}