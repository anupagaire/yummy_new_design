'use client';

import { useEffect, useState } from 'react';
import { Plus, Trash2, Upload, Loader2, ArrowLeft } from 'lucide-react';
import { useRouter } from 'next/navigation';
import Image from 'next/image';
import dynamic from 'next/dynamic';

const ReactQuill = dynamic(() => import('react-quill-new'), { ssr: false });
import 'react-quill-new/dist/quill.snow.css';

const BASE_URL = process.env.NEXT_PUBLIC_API_URL;

interface Restaurant {
  id: number;
  name: string;
  description: string;
  image: string;
  image_id?: number; 
  rating: number;
  status: string;
}

interface TestimonialsData {
  testimonials_section: {
    title: string;
    description: string;
    restaurants: Restaurant[];
  };
}

export default function TestimonialsAdminPage() {
  const [data, setData] = useState<TestimonialsData | null>(null);
  const [saving, setSaving] = useState(false);
  const [uploadingIdx, setUploadingIdx] = useState<number | null>(null);
  const [message, setMessage] = useState('');
  const [token, setToken] = useState<string | null>(null);

  const router = useRouter();

  useEffect(() => {
    setToken(localStorage.getItem('access_token'));
  }, []);

  useEffect(() => {
    if (!token) return;
    const fetchData = async () => {
      try {
        const res = await fetch(`${BASE_URL}/api/v1/website-content/testimonials/`, {
          headers: { 'Authorization': `Bearer ${token}` },
        });
        if (res.status === 401) { window.location.href = '/login'; return; }
        const json = await res.json();
        setData(json);
      } catch (error) {
        console.error("Failed to fetch testimonials", error);
        setMessage('✗ Failed to load data');
      }
    };
    fetchData();
  }, [token]);

  const handleSave = async () => {
    setSaving(true);
    setMessage('');
    try {
      const res = await fetch(`${BASE_URL}/api/v1/website-content/update-testimonials/`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`,
        },
        body: JSON.stringify(data),
      });
      if (!res.ok) throw new Error('Save failed');
      setMessage('✓ Saved successfully!');
    } catch (error) {
      console.error('Error saving:', error);
      setMessage('✗ Error saving. Try again.');
    } finally {
      setSaving(false);
    }
  };

  const updateSection = (field: 'title' | 'description', value: string) =>
    setData(prev => prev ? {
      ...prev,
      testimonials_section: { ...prev.testimonials_section, [field]: value }
    } : prev);

  const updateRestaurant = (idx: number, field: keyof Restaurant, value: any) =>
    setData(prev => {
      if (!prev) return prev;
      const restaurants = [...prev.testimonials_section.restaurants];
      restaurants[idx] = { ...restaurants[idx], [field]: value };
      return { ...prev, testimonials_section: { ...prev.testimonials_section, restaurants } };
    });

  const handleImageUpload = async (idx: number, e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !token) return;

    setUploadingIdx(idx);
    const formData = new FormData();
    
    formData.append('photo', file);
    formData.append('type', 'testimonials_section'); 
    formData.append('purpose', 'testimonial');
    formData.append('alt', data?.testimonials_section.restaurants[idx].name || 'Testimonial');
    formData.append('object_id', '1');

    try {
      const res = await fetch(`${BASE_URL}/api/v1/photo/`, {
        method: 'POST',
        headers: { 
          'Authorization': `Bearer ${token}` 
        },
        body: formData,
      });

      const responseData = await res.json();
      
      if (res.ok) {
        const imageUrl = responseData.photo_url || responseData.url;
        updateRestaurant(idx, 'image', imageUrl);
        updateRestaurant(idx, 'image_id', responseData.id);
        setMessage('✓ Image uploaded successfully!');
      } else {
        console.error("❌ Upload Error:", responseData);
        setMessage(`✗ Upload failed: ${responseData.message || 'Unknown error'}`);
      }
    } catch (error) {
      console.error('Network error:', error);
      setMessage('✗ Something went wrong during upload.');
    } finally {
      setUploadingIdx(null);
      e.target.value = '';
    }
  };

  const addRestaurant = () =>
    setData(prev => {
      if (!prev) return prev;
      const newItem: Restaurant = {
        id: Date.now(),
        name: '',
        description: '',
        image: '',
        rating: 5.0,
        status: 'Verified Customer',
      };
      return {
        ...prev,
        testimonials_section: {
          ...prev.testimonials_section,
          restaurants: [...prev.testimonials_section.restaurants, newItem],
        },
      };
    });

  const removeRestaurant = (idx: number) =>
    setData(prev => {
      if (!prev) return prev;
      const restaurants = prev.testimonials_section.restaurants.filter((_, i) => i !== idx);
      return { ...prev, testimonials_section: { ...prev.testimonials_section, restaurants } };
    });

  if (!data || !data.testimonials_section) {
    return (
      <div className="max-w-7xl mx-auto p-4 sm:p-6">
        <div className="flex items-center justify-center h-64">
          <div className="text-gray-500">Loading...</div>
        </div>
      </div>
    );
  }

  const { title, description, restaurants } = data.testimonials_section;

  return (
    <div className="max-w-7xl mx-auto p-4 sm:p-6 space-y-6">
      {/* Header with Back Button and Save */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <button 
            onClick={() => router.back()} 
            className="flex items-center gap-2 text-sm text-gray-500 hover:text-gray-700 transition-colors mb-2"
          >
            <ArrowLeft className="w-4 h-4" />
            Back
          </button>
          <h1 className="text-2xl sm:text-3xl font-bold text-gray-900">Testimonials Content</h1>
        </div>
        
        <div className="flex flex-col sm:flex-row items-start sm:items-center gap-4 w-full sm:w-auto">
          <button
            onClick={handleSave}
            disabled={saving}
            className="w-full sm:w-auto bg-[#513012] text-white px-8 py-2.5 rounded-lg hover:bg-[#6b441a] disabled:opacity-50 transition font-medium"
          >
            {saving ? 'Saving...' : 'Save Changes'}
          </button>
          {message && (
            <span className={`text-sm font-medium ${message.startsWith('✓') ? 'text-green-600' : 'text-red-500'}`}>
              {message}
            </span>
          )}
        </div>
      </div>

      {/* Section Header */}
      <section className="bg-white border border-gray-200 rounded-xl p-4 sm:p-6 hover:border-gray-300 transition-colors">
        <h2 className="font-semibold text-lg sm:text-xl mb-4 text-gray-800">Section Header</h2>
        
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {/* Title */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1.5">Title</label>
            <input
              className="w-full border rounded-lg px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#513012] focus:border-transparent"
              value={title}
              onChange={e => updateSection('title', e.target.value)}
              placeholder="Enter section title"
            />
          </div>
          
          {/* Description - Full width */}
          <div className="md:col-span-2">
            <label className="block text-sm font-medium text-gray-700 mb-1.5">Description</label>
            <ReactQuill
              value={description || ''}
              onChange={(val) => updateSection('description', val)}
              theme="snow"
              className="rounded-lg bg-white"
              placeholder="Enter section description..."
              modules={{
                toolbar: [
                  ['bold', 'italic', 'underline'],
                  [{ 'list': 'ordered'}, { 'list': 'bullet' }],
                  ['link', 'clean']
                ]
              }}
            />
          </div>
        </div>
      </section>

      {/* Restaurants / Testimonials */}
      <section className="bg-white border border-gray-200 rounded-xl p-4 sm:p-6 hover:border-gray-300 transition-colors">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 mb-4">
          <h2 className="font-semibold text-lg sm:text-xl text-gray-800">Restaurants / Testimonials</h2>
          <button
            onClick={addRestaurant}
            className="flex items-center justify-center gap-2 text-sm text-gray-600 hover:text-[#513012] hover:bg-gray-50 px-3 py-2 rounded-lg transition w-full sm:w-auto"
          >
            <Plus className="w-4 h-4" /> Add Testimonial
          </button>
        </div>
        
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {restaurants.map((r, idx) => (
            <div key={r.id} className="border border-gray-200 rounded-xl p-4 space-y-4 hover:border-gray-300 transition-colors">
              <div className="flex items-center justify-between">
                <span className="text-sm font-semibold text-gray-600">
                  #{idx + 1} {r.name && `- ${r.name}`}
                </span>
                <button
                  onClick={() => removeRestaurant(idx)}
                  className="p-1.5 text-red-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
              
              {/* Image Upload */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1.5">Image</label>
                <div className="flex flex-col sm:flex-row items-start gap-4">
                  {r.image && (
                    <div className="relative w-16 h-16 rounded-full overflow-hidden border border-gray-300 shrink-0">
                      <Image src={r.image} alt="Preview" fill className="object-cover" />
                    </div>
                  )}
                  <div className="flex-1 w-full">
                    <label className="cursor-pointer inline-flex items-center gap-2 text-sm bg-gray-100 hover:bg-gray-200 text-gray-700 px-4 py-2.5 rounded-lg transition">
                      {uploadingIdx === idx ? <Loader2 className="w-4 h-4 animate-spin" /> : <Upload className="w-4 h-4" />}
                      {uploadingIdx === idx ? 'Uploading...' : 'Choose File'}
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={(e) => handleImageUpload(idx, e)}
                        disabled={uploadingIdx !== null}
                      />
                    </label>
                    {r.image && (
                      <p className="text-xs text-gray-500 mt-2 truncate max-w-full">{r.image}</p>
                    )}
                  </div>
                </div>
              </div>

              {/* Name */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1.5">Name</label>
                <input
                  className="w-full border rounded-lg px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#513012] focus:border-transparent"
                  value={r.name}
                  onChange={e => updateRestaurant(idx, 'name', e.target.value)}
                  placeholder="Enter name"
                />
              </div>

              {/* Status */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1.5">Status</label>
                <input
                  className="w-full border rounded-lg px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#513012] focus:border-transparent"
                  value={r.status}
                  onChange={e => updateRestaurant(idx, 'status', e.target.value)}
                  placeholder="Enter status (e.g., Verified Customer)"
                />
              </div>
              
              {/* Description */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1.5">Description</label>
                <ReactQuill
                  value={r.description || ''}
                  onChange={(val) => updateRestaurant(idx, 'description', val)}
                  theme="snow"
                  className="rounded-lg bg-white"
                  placeholder="Enter testimonial description..."
                  modules={{
                    toolbar: [
                      ['bold', 'italic', 'underline'],
                      [{ 'list': 'ordered'}, { 'list': 'bullet' }],
                      ['clean']
                    ]
                  }}
                />
              </div>
              
              {/* Rating */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1.5">Rating (0–5)</label>
                <input
                  type="number"
                  min={0}
                  max={5}
                  step={0.1}
                  className="w-full sm:w-32 border rounded-lg px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#513012] focus:border-transparent"
                  value={r.rating}
                  onChange={e => updateRestaurant(idx, 'rating', parseFloat(e.target.value))}
                />
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Save Button at Bottom */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 pt-4 pb-8 border-t border-gray-200">
        <div className="text-sm text-gray-500">
          {message && (
            <span className={`font-medium ${message.startsWith('✓') ? 'text-green-600' : 'text-red-500'}`}>
              {message}
            </span>
          )}
        </div>
        <button
          onClick={handleSave}
          disabled={saving}
          className="w-full sm:w-auto bg-[#513012] text-white px-8 py-3 rounded-lg hover:bg-[#6b441a] disabled:opacity-50 transition font-medium"
        >
          {saving ? (
            <span className="flex items-center justify-center gap-2">
              <Loader2 className="w-4 h-4 animate-spin" />
              Saving...
            </span>
          ) : (
            'Save Changes'
          )}
        </button>
      </div>

      {/* Custom styles for Quill editor responsiveness */}
      <style jsx global>{`
        .quill-wrapper .ql-container {
          min-height: 80px;
          font-size: 14px;
        }
        .quill-wrapper .ql-editor {
          min-height: 80px;
        }
        @media (max-width: 640px) {
          .quill-wrapper .ql-toolbar {
            display: flex;
            flex-wrap: wrap;
            gap: 2px;
          }
          .quill-wrapper .ql-toolbar .ql-formats {
            margin-right: 2px;
          }
          .quill-wrapper .ql-toolbar button {
            padding: 2px 4px;
          }
        }
      `}</style>
    </div>
  );
}