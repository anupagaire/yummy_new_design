'use client';

import { useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { MapPin, Loader2, CheckCircle2, AlertCircle } from 'lucide-react';
import InteractiveLocationPicker from './InteractiveLocationPicker';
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
    console.log('🔍 Current User:', {
      id: currentUser?.id,
      role: currentUser?.role,
      permissions: currentUser?.permissions,
      restaurantId: profile?.restaurant,
    });
    console.log('🔍 Restaurant being updated:', restaurantId);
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
      console.log('📤 Updating location for restaurant:', restaurantId);
      console.log('📤 Data:', {
        latitude: latNum,
        longitude: lngNum,
      });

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

      console.log('📥 Response status:', response.status);

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        console.error('❌ Error response:', errorData);
        throw new Error(errorData.message || 'Failed to update location');
      }

      const data = await response.json();
      console.log('✅ Success:', data);

      setSuccess(true);
      if (onUpdate) onUpdate();

      setTimeout(() => setSuccess(false), 3000);
    } catch (err: any) {
      console.error('❌ Error saving location:', err);
      setError(err.message || 'Failed to save location');
    } finally {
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
          <div className="bg-red-50 rounded-lg p-3 flex items-start gap-2">
            <AlertCircle className="w-4 h-4 text-red-500 mt-0.5" />
            <span className="text-sm text-red-600">{error}</span>
          </div>
        )}

        {success && (
          <div className="bg-green-50 rounded-lg p-3 flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-green-600" />
            <span className="text-sm text-green-600">
              Location updated successfully!
            </span>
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