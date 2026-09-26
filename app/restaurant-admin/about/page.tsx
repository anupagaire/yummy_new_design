'use client';

import { memo, useCallback, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Upload, Loader2, Save, Trash2, Plus, Image as ImageIcon, Globe, Eye, EyeOff } from 'lucide-react';
import Image from 'next/image';
import dynamic from 'next/dynamic';
import { apiFetch } from '@/lib/api';
import { useAuth } from '@/context/AuthContext';
import { Skeleton } from '@/components/ui/skeleton'
const ReactQuill = dynamic(() => import('react-quill-new'), { ssr: false });
import 'react-quill-new/dist/quill.snow.css';

async function compressImage(
  file: File,
  targetSizeKB = 300,
  maxWidth = 1600,
): Promise<File> {
  if (file.size / 1024 <= targetSizeKB) {
    return file;
  }

  const imageBitmap = await createImageBitmap(file);

  let { width, height } = imageBitmap;
  if (width > maxWidth) {
    height = Math.round((height * maxWidth) / width);
    width = maxWidth;
  }

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return file;
  ctx.drawImage(imageBitmap, 0, 0, width, height);

  let quality = 0.9;
  let blob: Blob | null = await new Promise((resolve) =>
    canvas.toBlob(resolve, 'image/jpeg', quality),
  );

  while (blob && blob.size / 1024 > targetSizeKB && quality > 0.1) {
    quality -= 0.1;
    blob = await new Promise((resolve) =>
      canvas.toBlob(resolve, 'image/jpeg', quality),
    );
  }

  if (!blob) return file;

  return new File([blob], file.name.replace(/\.[^/.]+$/, '.jpg'), {
    type: 'image/jpeg',
    lastModified: Date.now(),
  });
}

interface Photo {
  id?: number;
  photo_url: string;
  alt: string;
  purpose: string;
}

interface AboutData {
  id?: number;
  restaurant: number;
  section_type: string;
  title: string;
  subtitle: string;
  content: string;
  meta_title: string;
  meta_description: string;
  is_published: boolean;
  photos: Photo[];
}

// Mobile Photo Card Component
//
// Memoized: the parent re-renders on every editor keystroke and on Save, but a
// photo card holds a next/image and a file input, and none of its props change
// when the title, content or saving state does.
const PhotoMobileCard = memo(function PhotoMobileCard({
  photo,
  index,
  uploading,
  onUpload,
  onRemove,
  onUpdateAlt,
}: {
  photo: Photo;
  index: number;
  uploading: number | null;
  onUpload: (index: number, e: React.ChangeEvent<HTMLInputElement>) => void;
  onRemove: (index: number) => void;
  onUpdateAlt: (index: number, field: keyof Photo, value: string) => void;

}) {
  return (
    <div className="bg-white border border-gray-200 rounded-xl p-3 sm:p-4 space-y-3">
      <div className="flex items-start justify-between">
        <span className="text-xs sm:text-sm font-semibold text-gray-500">Photo #{index + 1}</span>
        <button
          onClick={() => onRemove(index)}
          className="p-1.5 text-red-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition"
        >
          <Trash2 className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
        </button>
      </div>

      <div className="flex flex-col xs:flex-row items-start xs:items-center gap-3">
        {photo.photo_url ? (
          <div className="relative w-full xs:w-20 h-48 xs:h-20 rounded-lg overflow-hidden border border-gray-200 bg-gray-50 flex-shrink-0">
            <Image
              src={photo.photo_url}
              alt={photo.alt || 'Photo'}
              fill
              className="object-cover"
            />
          </div>
        ) : (
          <div className="w-full xs:w-20 h-32 xs:h-20 rounded-lg border-2 border-dashed border-gray-200 flex items-center justify-center bg-gray-50 flex-shrink-0">
            <ImageIcon className="w-6 h-6 text-gray-300" />
          </div>
        )}
        
        <div className="flex-1 w-full">
          <label className="cursor-pointer flex items-center justify-center xs:justify-start gap-1.5 text-xs sm:text-sm bg-gray-100 hover:bg-gray-200 text-gray-700 px-3 py-2 rounded-lg transition w-full xs:w-auto">
            {uploading === index ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Upload className="w-3.5 h-3.5" />
            )}
            {uploading === index ? 'Uploading...' : photo.photo_url ? 'Replace' : 'Upload'}
            <input
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => onUpload(index, e)}
              disabled={uploading !== null}
            />
          </label>
        </div>
      </div>

      <div>
        <label className="block text-xs font-medium text-gray-600 mb-1">Alt Text</label>
        <input
          type="text"
          value={photo.alt}
onChange={e => onUpdateAlt(index, 'alt', e.target.value)}
          className="w-full border border-gray-200 rounded-lg px-3 py-1.5 sm:py-2 text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-[#513012]/20 focus:border-[#513012]"
          placeholder="Describe this image"
        />
      </div>

      {photo.photo_url && (
        <p className="text-[10px] sm:text-xs text-gray-400 truncate">{photo.photo_url}</p>
      )}
    </div>
  );
});

/**
 * The Quill editor is the heaviest node on this page. Its value only changes
 * when the user edits it, so it lives in its own memoized component: a Save
 * click (which flips `saving`/`message`) or typing in another field must not
 * re-render the whole editor subtree on the interaction path.
 */
const AboutContentEditor = memo(function AboutContentEditor({
  value,
  onChange,
}: {
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <ReactQuill
      value={value}
      onChange={onChange}
      theme="snow"
      className="bg-white rounded-lg"
      placeholder="Write your restaurant's story..."
    />
  );
});

export default function RestaurantAboutAdminPage() {
  const { profile } = useAuth();
  const router = useRouter();
  
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState<number | null>(null);
  const [message, setMessage] = useState('');
  const [data, setData] = useState<AboutData>({
    restaurant: profile?.restaurant || 0,
    section_type: 'about',
    title: '',
    subtitle: '',
    content: '',
    meta_title: '',
    meta_description: '',
    is_published: true,
    photos: [],
  });

  const fetchAboutData = useCallback(async () => {
    try {
      setLoading(true);
      
      const res = await apiFetch(`/api/v1/restaurant-site/restaurant/${profile?.restaurant}/about/`);
      
      if (res.ok) {
        const jsonData = await res.json();
        
        if (jsonData.id) {
          try {
            const photosRes = await fetch(
              `${process.env.NEXT_PUBLIC_API_URL}/api/v1/photo/?type=restaurant_website_section&purpose=about&object_id=${jsonData.id}`,
              { cache: 'no-store' }
            );
            
            if (photosRes.ok) {
              const photosData = await photosRes.json();
              const photos = photosData.results || photosData || [];
              
              jsonData.photos = photos.map((p: any) => ({
                id: p.id,
                photo_url: p.photo_url,
                alt: p.alt || '',
                purpose: p.purpose || 'about',
              }));
            }
          } catch (photoError) {
            console.error('Photo fetch error:', photoError);
          }
        }
        
        setData(jsonData);
      } else if (res.status === 404) {
        setData(prev => ({ ...prev, restaurant: profile?.restaurant || 0 }));
      }
    } catch (error) {
      console.error('Fetch error:', error);
    } finally {
      setLoading(false);
    }
  }, [profile?.restaurant]);

  useEffect(() => {
    if (!profile?.restaurant) return;
    fetchAboutData();
  }, [profile, fetchAboutData]);

  const handleImageUpload = useCallback(async (index: number, e: React.ChangeEvent<HTMLInputElement>) => {
    const rawFile = e.target.files?.[0];
    if (!rawFile || !profile?.restaurant) return;

    if (!data.id) {
      alert('⚠️ Please save the about page FIRST before uploading photos!');
      return;
    }

    setUploading(index);
    try {
      const file = await compressImage(rawFile); 

      const formData = new FormData();
      formData.append('photo', file); 
      formData.append('type', 'restaurant_website_section');
      formData.append('purpose', 'about');
      formData.append('object_id', String(data.id));

      const token = localStorage.getItem('access_token');
      if (!token) {
        alert('Authentication required.');
        return;
      }

      const res = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/api/v1/photo/`, {
        method: 'POST',
        headers: { 'Authorization': `Bearer ${token}` },
        body: formData,
      });

      if (res.ok) {
        setMessage('✓ Image uploaded successfully!');
        await fetchAboutData();
      } else {
        const errorData = await res.json().catch(() => ({}));
        alert(`Upload failed: ${JSON.stringify(errorData)}`);
      }
    } catch (error) {
      console.error('Upload error:', error);
      alert('Network error during upload.');
    } finally {
      setUploading(null);
    }
  }, [data.id, profile?.restaurant, fetchAboutData]);

  const addPhoto = useCallback(() => {
    setData(prev => ({
      ...prev,
      photos: [...prev.photos, { photo_url: '', alt: '', purpose: 'about' }],
    }));
  }, []);

  const removePhoto = useCallback(async (index: number) => {
    const photo = data.photos[index];
    
    if (photo.id) {
      try {
        const token = localStorage.getItem('access_token');
        await fetch(`${process.env.NEXT_PUBLIC_API_URL}/api/v1/photo/${photo.id}/`, {
          method: 'DELETE',
          headers: { 'Authorization': `Bearer ${token}` },
        });
      } catch (error) {
        console.error('Photo delete error:', error);
      }
    }
    
    setData(prev => ({
      ...prev,
      photos: prev.photos.filter((_, i) => i !== index),
    }));
  }, [data.photos]);

  const updatePhoto = useCallback((index: number, field: keyof Photo, value: string) => {
    setData(prev => {
      const photos = [...prev.photos];
      photos[index] = { ...photos[index], [field]: value };
      return { ...prev, photos };
    });
  }, []);

  const handleContentChange = useCallback((value: string) => {
    setData(prev => ({ ...prev, content: value }));
  }, []);

  const handleSave = async () => {
    setSaving(true);
    setMessage('');

    try {
      const method = data.id ? 'PATCH' : 'POST';
      const url = `/api/v1/restaurant-site/restaurant/${profile?.restaurant}/about/`;

      const { photos, ...aboutData } = data;
      
      const res = await apiFetch(url, {
        method,
        body: JSON.stringify(aboutData),
      });

      if (res.ok) {
        const savedData = await res.json();
        
        setData({ ...savedData, photos: data.photos });
        setMessage('✓ Saved successfully!');
      } else {
        const errorData = await res.json();
        setMessage(`✗ Error: ${JSON.stringify(errorData)}`);
      }
    } catch (error) {
      console.error('Save error:', error);
      setMessage('✗ Failed to save');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="max-w-4xl mx-auto px-3 sm:px-4 md:px-6 lg:px-8 py-4 sm:py-6 space-y-4 sm:space-y-6">
        {/* Header Skeleton */}
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
          <div className="space-y-1.5">
            <Skeleton className="h-6 sm:h-9 w-32 sm:w-40 bg-gray-200" />
            <Skeleton className="h-3 sm:h-5 w-48 sm:w-64 bg-gray-200" />
          </div>
          <Skeleton className="h-9 sm:h-10 w-full sm:w-32 bg-gray-200 rounded-lg" />
        </div>

        {/* Basic Info Card Skeleton */}
        <div className="bg-white border border-gray-200 rounded-xl p-4 sm:p-6 space-y-3 sm:space-y-4">
          <Skeleton className="h-5 sm:h-7 w-32 sm:w-48 bg-gray-200" />
          
          <div className="space-y-1.5">
            <Skeleton className="h-3 sm:h-4 w-12 sm:w-16 bg-gray-200" />
            <Skeleton className="h-9 sm:h-10 w-full bg-gray-200" />
          </div>

          <div className="space-y-1.5">
            <Skeleton className="h-3 sm:h-4 w-16 sm:w-20 bg-gray-200" />
            <Skeleton className="h-9 sm:h-10 w-full bg-gray-200" />
          </div>

          <div className="space-y-1.5">
            <Skeleton className="h-3 sm:h-4 w-16 sm:w-20 bg-gray-200" />
            <Skeleton className="h-28 sm:h-32 w-full bg-gray-200" />
          </div>

          <div className="flex items-center gap-2">
            <Skeleton className="w-4 h-4 bg-gray-200" />
            <Skeleton className="h-3 sm:h-4 w-32 sm:w-48 bg-gray-200" />
          </div>
        </div>

        {/* SEO Card Skeleton */}
        <div className="bg-white border border-gray-200 rounded-xl p-4 sm:p-6 space-y-3 sm:space-y-4">
          <Skeleton className="h-5 sm:h-7 w-28 sm:w-40 bg-gray-200" />
          
          <div className="space-y-1.5">
            <Skeleton className="h-3 sm:h-4 w-20 sm:w-24 bg-gray-200" />
            <Skeleton className="h-9 sm:h-10 w-full bg-gray-200" />
          </div>

          <div className="space-y-1.5">
            <Skeleton className="h-3 sm:h-4 w-28 sm:w-32 bg-gray-200" />
            <Skeleton className="h-16 sm:h-20 w-full bg-gray-200" />
          </div>
        </div>

        {/* Photos Card Skeleton */}
        <div className="bg-white border border-gray-200 rounded-xl p-4 sm:p-6 space-y-3 sm:space-y-4">
          <div className="flex items-center justify-between">
            <Skeleton className="h-5 sm:h-7 w-32 sm:w-40 bg-gray-200" />
            <Skeleton className="h-8 sm:h-9 w-24 sm:w-28 bg-gray-200" />
          </div>

          {[...Array(2)].map((_, i) => (
            <div key={i} className="border border-gray-200 rounded-lg p-3 sm:p-4 space-y-3">
              <div className="flex items-start justify-between">
                <Skeleton className="h-4 w-16 sm:w-20 bg-gray-200" />
                <Skeleton className="h-6 w-6 bg-gray-200" />
              </div>

              <div className="flex flex-col xs:flex-row items-start xs:items-center gap-3">
                <Skeleton className="w-full xs:w-20 h-32 xs:h-20 rounded-lg bg-gray-200" />
                <Skeleton className="h-8 w-full xs:w-24 bg-gray-200" />
              </div>

              <div className="space-y-1">
                <Skeleton className="h-3 w-12 sm:w-16 bg-gray-200" />
                <Skeleton className="h-8 sm:h-9 w-full bg-gray-200" />
              </div>
            </div>
          ))}
        </div>

        {/* Bottom Save Button Skeleton */}
        <div className="flex justify-end">
          <Skeleton className="h-10 sm:h-12 w-full sm:w-44 bg-gray-200 rounded-lg" />
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto px-3 sm:px-4 md:px-6 lg:px-8 py-4 sm:py-6 space-y-4 sm:space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between sm:items-center gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl md:text-3xl font-bold text-[#513012] flex items-center gap-2">
            <Globe className="w-5 h-5 sm:w-6 sm:h-6" /> About Page
          </h1>
          <p className="text-gray-500 text-xs sm:text-sm mt-0.5">Manage your restaurant&apos;s about page content</p>
        </div>
        <button
          onClick={handleSave}
          disabled={saving}
          className="flex items-center justify-center gap-2 bg-[#513012] hover:bg-[#3f250e] text-white px-4 sm:px-6 py-2 sm:py-2.5 rounded-lg disabled:opacity-50 transition w-full sm:w-auto"
        >
          {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
          {saving ? 'Saving...' : 'Save Changes'}
        </button>
      </div>

      {/* Message */}
      {message && (
        <div className={`p-3 sm:p-4 rounded-lg text-sm ${message.startsWith('✓') ? 'bg-green-50 text-green-700 border border-green-100' : 'bg-red-50 text-red-700 border border-red-100'}`}>
          {message}
        </div>
      )}

      {/* Basic Info */}
      <div className="bg-white border border-gray-200 rounded-xl p-4 sm:p-6 space-y-3 sm:space-y-4 shadow-sm hover:shadow-md transition-shadow">
        <h2 className="text-base sm:text-lg md:text-xl font-semibold text-[#513012]">Basic Information</h2>
        
        <div className="space-y-1.5">
          <label className="block text-xs sm:text-sm font-medium text-gray-700">Title</label>
          <input
            type="text"
            value={data.title}
            onChange={e => setData(prev => ({ ...prev, title: e.target.value }))}
            className="w-full border border-gray-200 rounded-lg px-3 sm:px-4 py-1.5 sm:py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#513012]/20 focus:border-[#513012]"
            placeholder="About Our Restaurant"
          />
        </div>

        <div className="space-y-1.5">
          <label className="block text-xs sm:text-sm font-medium text-gray-700">Subtitle</label>
          <input
            type="text"
            value={data.subtitle}
            onChange={e => setData(prev => ({ ...prev, subtitle: e.target.value }))}
            className="w-full border border-gray-200 rounded-lg px-3 sm:px-4 py-1.5 sm:py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#513012]/20 focus:border-[#513012]"
            placeholder="A brief tagline"
          />
        </div>

        <div className="space-y-1.5">
          <label className="block text-xs sm:text-sm font-medium text-gray-700">Content</label>
          <div className="prose prose-sm max-w-none">
            <AboutContentEditor value={data.content} onChange={handleContentChange} />
          </div>
        </div>

        <div className="flex items-center gap-2 pt-1">
          <button
            type="button"
            onClick={() => setData(prev => ({ ...prev, is_published: !prev.is_published }))}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs sm:text-sm font-medium transition ${
              data.is_published 
                ? 'bg-green-50 text-green-700 hover:bg-green-100' 
                : 'bg-gray-100 text-gray-500 hover:bg-gray-200'
            }`}
          >
            {data.is_published ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
            {data.is_published ? 'Published' : 'Draft'}
          </button>
          <span className="text-xs text-gray-400">
            {data.is_published ? 'Visible to customers' : 'Hidden from customers'}
          </span>
        </div>
      </div>

      {/* SEO */}
      <div className="bg-white border border-gray-200 rounded-xl p-4 sm:p-6 space-y-3 sm:space-y-4 shadow-sm hover:shadow-md transition-shadow">
        <h2 className="text-base sm:text-lg md:text-xl font-semibold text-[#513012]">SEO Settings</h2>
        
        <div className="space-y-1.5">
          <label className="block text-xs sm:text-sm font-medium text-gray-700">Meta Title</label>
          <input
            type="text"
            value={data.meta_title}
            onChange={e => setData(prev => ({ ...prev, meta_title: e.target.value }))}
            className="w-full border border-gray-200 rounded-lg px-3 sm:px-4 py-1.5 sm:py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#513012]/20 focus:border-[#513012]"
            placeholder="SEO title for search engines"
          />
        </div>

        <div className="space-y-1.5">
          <label className="block text-xs sm:text-sm font-medium text-gray-700">Meta Description</label>
          <textarea
            value={data.meta_description}
            onChange={e => setData(prev => ({ ...prev, meta_description: e.target.value }))}
            rows={3}
            className="w-full border border-gray-200 rounded-lg px-3 sm:px-4 py-1.5 sm:py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#513012]/20 focus:border-[#513012] resize-none"
            placeholder="Brief description for search engines"
          />
        </div>
      </div>

      {/* Photos */}
      <div className="bg-white border border-gray-200 rounded-xl p-4 sm:p-6 space-y-3 sm:space-y-4 shadow-sm hover:shadow-md transition-shadow">
        <div className="flex flex-col xs:flex-row items-start xs:items-center justify-between gap-2">
          <h2 className="text-base sm:text-lg md:text-xl font-semibold text-[#513012] flex items-center gap-2">
            <ImageIcon className="w-4 h-4 sm:w-5 sm:h-5" /> Photos ({data.photos.length})
          </h2>
          <button
            onClick={addPhoto}
            disabled={!data.id}
            className="flex items-center gap-1.5 text-xs sm:text-sm text-[#513012] hover:bg-[#513012]/5 px-3 py-1.5 rounded-lg transition disabled:opacity-50 disabled:cursor-not-allowed w-full xs:w-auto justify-center"
          >
            <Plus className="w-3.5 h-3.5 sm:w-4 sm:h-4" /> Add Photo
          </button>
        </div>

        {!data.id && (
          <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-3 sm:p-4 text-xs sm:text-sm text-yellow-800">
            ⚠️ Please save the about page first before adding photos.
          </div>
        )}

        {data.photos.length === 0 ? (
          <div className="text-center py-8 sm:py-12">
            <ImageIcon className="w-10 h-10 sm:w-12 sm:h-12 mx-auto text-gray-200 mb-2" />
            <p className="text-gray-400 text-sm">No photos yet. Click &quot;Add Photo&quot; to get started.</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-3 sm:gap-4">
            {data.photos.map((photo, index) => (
              <PhotoMobileCard
                key={photo.id || index}
                photo={photo}
                index={index}
                uploading={uploading}
                onUpload={handleImageUpload}
                onRemove={removePhoto}
                onUpdateAlt={updatePhoto}
                
              />
            ))}
          </div>
        )}
      </div>

      {/* Bottom Save Button */}
      <div className="flex justify-end pt-2">
        <button
          onClick={handleSave}
          disabled={saving}
          className="flex items-center gap-2 bg-[#513012] hover:bg-[#3f250e] text-white px-6 sm:px-8 py-2.5 sm:py-3 rounded-lg disabled:opacity-50 transition font-medium w-full sm:w-auto justify-center"
        >
          {saving ? <Loader2 className="w-4 h-4 sm:w-5 sm:h-5 animate-spin" /> : <Save className="w-4 h-4 sm:w-5 sm:h-5" />}
          {saving ? 'Saving...' : 'Save All Changes'}
        </button>
      </div>
    </div>
  );
}