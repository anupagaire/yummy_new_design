'use client';
import { useEffect, useState } from 'react';
import { Plus, Trash2, Upload, Loader2, ArrowLeft } from 'lucide-react';
import { useRouter } from 'next/navigation';
import Image from 'next/image';

const BASE_URL = process.env.NEXT_PUBLIC_API_URL;
import { Skeleton } from '@/components/ui/skeleton'

export default function NavbarHeroAdminPage() {
  const [data, setData] = useState<any>(null);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');
  const [token, setToken] = useState<string | null>(null);
  const [uploading, setUploading] = useState<string | null>(null); 
  const router = useRouter();

  useEffect(() => { setToken(localStorage.getItem('access_token')); }, []);

  useEffect(() => {
    if (!token) return;
    const fetchData = async () => {
      try {
        const res = await fetch(`${BASE_URL}/api/v1/website-content/navbar-hero/`, {
          headers: { 'Authorization': `Bearer ${token}` },
        });
        if (res.status === 401) { window.location.href = '/login'; return; }
        setData(await res.json());
      } catch (error) {
        console.error('Error fetching data:', error);
        setMessage('✗ Failed to load data');
      }
    };
    fetchData();
  }, [token]);

  const handleImageUpload = async (section: string, index: number | null, e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !token) return;
    
    const validTypes = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp', 'image/svg+xml'];
    
    if (!validTypes.includes(file.type)) {
      alert('Please upload a valid image file (PNG, JPG, WebP, or SVG)');
      return;
    }
    setUploading(index !== null ? `${section}-${index}` : section);
    
    const formData = new FormData();
    formData.append('photo', file);
    formData.append('purpose', section === 'logo' ? 'logo' : 'hero');
    formData.append('type', 'navbar_content');
    formData.append('alt', '');
    formData.append('object_id', '1');
    
    try {
      const res = await fetch(`${BASE_URL}/api/v1/photo/`, {
        method: 'POST',
        headers: { 'Authorization': `Bearer ${token}` },
        body: formData,
      });

      const responseData = await res.json();
      
      if (res.ok) {
        const imageUrl = `${responseData.photo_url || responseData.url}?v=${Date.now()}`;
        
        if (section === 'logo') {
          updatePath(['site_settings', 'logo', 'image'], imageUrl);
        } else if (section === 'slide' && index !== null) {
          const slides = [...data.hero_section.slides];
          slides[index] = { ...slides[index], image: imageUrl };
          updatePath(['hero_section', 'slides'], slides);
        }
        setMessage('✓ Image uploaded successfully!');
      } else {
        console.error('Upload failed:', responseData);
        setMessage(`✗ Upload failed: ${responseData.message || 'Unknown error'}`);
      }
    } catch (error) {
      console.error('Upload error:', error);
      setMessage('✗ Something went wrong during upload.');
    } finally {
      setUploading(null);
      e.target.value = '';
    }
  };

  const handleSave = async () => {
    setSaving(true);
    setMessage('');
    try {
      const res = await fetch(`${BASE_URL}/api/v1/website-content/update-navbar-hero/`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
        // bank_qr_image is a file field and bank_qr_image_url is read-only; this page
        // never edits them, so drop them to avoid sending a URL string where DRF
        // expects an uploaded file (QR uploads go through /website-content/upload-bank-qr/).
        body: JSON.stringify({
          ...data,
          site_settings: Object.fromEntries(
            Object.entries(data.site_settings ?? {}).filter(
              ([key]) => key !== 'bank_qr_image' && key !== 'bank_qr_image_url'
            )
          ),
        }),
      });
      if (!res.ok) throw new Error('Save failed');
      setMessage('✓ Saved successfully!');
    } catch (error) {
      console.error('Error saving:', error);
      setMessage('✗ Error saving.');
    } finally {
      setSaving(false);
    }
  };

  const updatePath = (path: string[], value: any) => {
    setData((prev: any) => {
      const next = structuredClone(prev);
      let obj = next;
      for (let i = 0; i < path.length - 1; i++) obj = obj[path[i]];
      obj[path[path.length - 1]] = value;
      return next;
    });
  };

  const addNavLink = () => {
    setData((prev: any) => ({
      ...prev,
      navbar: { ...prev.navbar, links: [...prev.navbar.links, { name: '', url: '' }] },
    }));
  };

  const removeNavLink = (idx: number) => {
    setData((prev: any) => ({
      ...prev,
      navbar: { ...prev.navbar, links: prev.navbar.links.filter((_: any, i: number) => i !== idx) },
    }));
  };

  if (!data) {
    return (
      <div className="max-w-7xl mx-auto p-4 sm:p-6 space-y-6">
        <div className="flex items-center gap-4 mb-2">
          <Skeleton className="h-5 w-20 bg-gray-200" />
        </div>
        <Skeleton className="h-8 w-64 bg-gray-200" />

        {/* Site Settings Skeleton */}
        <section className="border border-gray-200 rounded-xl p-4 sm:p-6">
          <Skeleton className="h-6 w-32 bg-gray-200 mb-4" />
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <Skeleton className="h-4 w-24 mb-1 bg-gray-200" />
              <Skeleton className="h-10 w-full bg-gray-200" />
            </div>
            <div>
              <Skeleton className="h-4 w-32 mb-1 bg-gray-200" />
              <Skeleton className="h-10 w-full bg-gray-200" />
            </div>
            <div className="md:col-span-2">
              <Skeleton className="h-4 w-16 mb-1 bg-gray-200" />
              <div className="flex items-center gap-4">
                <Skeleton className="w-20 h-20 rounded-lg bg-gray-200" />
                <Skeleton className="h-9 w-28 bg-gray-200" />
              </div>
            </div>
          </div>
        </section>

        {/* Navbar Links Skeleton */}
        <section className="border border-gray-200 rounded-xl p-4 sm:p-6">
          <Skeleton className="h-6 w-32 bg-gray-200 mb-4" />
          <div className="space-y-3">
            {[...Array(3)].map((_, i) => (
              <div key={i} className="flex flex-col sm:flex-row gap-2">
                <Skeleton className="flex-1 h-10 bg-gray-200" />
                <Skeleton className="flex-1 h-10 bg-gray-200" />
                <Skeleton className="h-10 w-10 bg-gray-200 shrink-0" />
              </div>
            ))}
            <Skeleton className="h-9 w-28 bg-gray-200" />
          </div>
        </section>

        {/* Navbar Buttons Skeleton */}
        <section className="border border-gray-200 rounded-xl p-4 sm:p-6">
          <Skeleton className="h-6 w-32 bg-gray-200 mb-4" />
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {[...Array(2)].map((_, i) => (
              <div key={i}>
                <Skeleton className="h-4 w-24 mb-2 bg-gray-200" />
                <div className="flex gap-2">
                  <Skeleton className="flex-1 h-10 bg-gray-200" />
                  <Skeleton className="flex-1 h-10 bg-gray-200" />
                </div>
              </div>
            ))}
          </div>
        </section>

        <div className="flex flex-col sm:flex-row items-start sm:items-center gap-4">
          <Skeleton className="h-10 w-32 bg-gray-200" />
        </div>
      </div>
    );
  }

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
          <h1 className="text-2xl sm:text-3xl font-bold text-gray-900">Navbar & Hero Content</h1>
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

      {/* Site Settings */}
      <section className="bg-white border border-gray-200 rounded-xl p-4 sm:p-6 hover:border-gray-300 transition-colors">
        <h2 className="font-semibold text-lg sm:text-xl mb-4 text-gray-800">Site Settings</h2>
        
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {/* Site Name */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1.5">Site Name</label>
            <input 
              className="w-full border rounded-lg px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#513012] focus:border-transparent"
              value={data.site_settings?.site_name ?? ''}
              onChange={e => updatePath(['site_settings', 'site_name'], e.target.value)}
              placeholder="Enter site name"
            />
          </div>
          
          {/* Logo Alt Text */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1.5">Logo Alt Text</label>
            <input 
              className="w-full border rounded-lg px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#513012] focus:border-transparent"
              value={data.site_settings?.logo?.alt ?? ''}
              onChange={e => updatePath(['site_settings', 'logo', 'alt'], e.target.value)}
              placeholder="Enter logo alt text"
            />
          </div>

          {/* Logo Upload - Full width */}
          <div className="md:col-span-2">
            <label className="block text-sm font-medium text-gray-700 mb-1.5">Logo</label>
            <div className="flex flex-col sm:flex-row items-start gap-4">
              {data.site_settings?.logo?.image && (
                <div className="relative w-24 h-24 rounded-lg overflow-hidden border border-gray-300 bg-white shrink-0">
                  <Image 
                    src={data.site_settings.logo.image} 
                    alt={data.site_settings.logo.alt || 'Logo'} 
                    sizes="96px"
                    fill 
                    className="object-contain p-2" 
                  />
                </div>
              )}
              <div className="flex-1 w-full">
                <label className="cursor-pointer inline-flex items-center gap-2 text-sm bg-gray-100 hover:bg-gray-200 text-gray-700 px-4 py-2.5 rounded-lg transition">
                  {uploading === 'logo' ? <Loader2 className="w-4 h-4 animate-spin" /> : <Upload className="w-4 h-4" />}
                  {uploading === 'logo' ? 'Uploading...' : 'Choose File'}
                  <input
                    type="file"
                    accept="image/*,.svg" 
                    className="hidden"
                    onChange={(e) => handleImageUpload('logo', null, e)}
                    disabled={uploading !== null}
                  />
                </label>
                {data.site_settings?.logo?.image && (
                  <p className="text-xs text-gray-500 mt-2 truncate max-w-full">{data.site_settings.logo.image}</p>
                )}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Navbar Links */}
      <section className="bg-white border border-gray-200 rounded-xl p-4 sm:p-6 hover:border-gray-300 transition-colors">
        <h2 className="font-semibold text-lg sm:text-xl mb-4 text-gray-800">Navbar Links</h2>
        
        <div className="space-y-3">
          {data.navbar?.links?.map((link: any, idx: number) => (
            <div key={idx} className="flex flex-col sm:flex-row gap-2 items-stretch sm:items-center">
              <input 
                className="flex-1 border rounded-lg px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#513012] focus:border-transparent"
                placeholder="Name" 
                value={link.name}
                onChange={e => { 
                  const links = [...data.navbar.links]; 
                  links[idx] = { ...links[idx], name: e.target.value }; 
                  updatePath(['navbar', 'links'], links); 
                }} 
              />
              <input
                className="flex-1 border rounded-lg px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#513012] focus:border-transparent"
                placeholder="URL (e.g., /about)" 
                value={link.url}
                onChange={e => { 
                  const links = [...data.navbar.links]; 
                  links[idx] = { ...links[idx], url: e.target.value }; 
                  updatePath(['navbar', 'links'], links); 
                }} 
              />
              <button 
                onClick={() => removeNavLink(idx)} 
                className="p-2.5 text-red-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition shrink-0"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          ))}
          <button 
            onClick={addNavLink} 
            className="flex items-center justify-center sm:justify-start gap-2 text-sm text-gray-600 hover:text-[#513012] hover:bg-gray-50 px-3 py-2 rounded-lg transition w-full sm:w-auto"
          >
            <Plus className="w-4 h-4" /> Add Link
          </button>
        </div>
      </section>

      {/* Navbar Buttons */}
      <section className="bg-white border border-gray-200 rounded-xl p-4 sm:p-6 hover:border-gray-300 transition-colors">
        <h2 className="font-semibold text-lg sm:text-xl mb-4 text-gray-800">Navbar Buttons</h2>
        
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {['login', 'register_restaurant'].map((key) => (
            <div key={key} className="space-y-2">
              <p className="text-sm font-medium text-gray-700 capitalize">
                {key.replace('_', ' ')}
              </p>
              <div className="flex flex-col sm:flex-row gap-2">
                <input 
                  className="flex-1 border rounded-lg px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#513012] focus:border-transparent"
                  placeholder="Button Text" 
                  value={data.navbar?.buttons?.[key]?.text ?? ''}
                  onChange={e => updatePath(['navbar', 'buttons', key, 'text'], e.target.value)} 
                />
                <input 
                  className="flex-1 border rounded-lg px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#513012] focus:border-transparent"
                  placeholder="Button URL" 
                  value={data.navbar?.buttons?.[key]?.url ?? ''}
                  onChange={e => updatePath(['navbar', 'buttons', key, 'url'], e.target.value)} 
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
    </div>
  );
}