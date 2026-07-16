'use client';
import { useEffect, useState } from 'react';
import { Plus, Trash2, Upload, Loader2 } from 'lucide-react';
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
      const res = await fetch(`${BASE_URL}/api/v1/website-content/navbar-hero/`, {
        headers: { 'Authorization': `Bearer ${token}` },
      });
      if (res.status === 401) { window.location.href = '/login'; return; }
      setData(await res.json());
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
  
  
  try {
    const res = await fetch(`${BASE_URL}/api/v1/photo/`, {
      method: 'POST',
      headers: { 'Authorization': `Bearer ${token}` },
      body: formData,
    });

    const responseData = await res.json();
    
    if (res.ok) {
      const imageUrl = `${responseData.photo_url}?v=${Date.now()}`;
      
      if (section === 'logo') {
        updatePath(['site_settings', 'logo', 'image'], imageUrl);
  } else if (section === 'slide' && index !== null) {
        const slides = [...data.hero_section.slides];
        slides[index] = { ...slides[index], image: imageUrl };
        updatePath(['hero_section', 'slides'], slides);
      }
    } else {
      console.error('Upload failed:', responseData);
      alert(`Upload failed: ${JSON.stringify(responseData.errors || responseData.message || 'Backend does not support SVG')}`);
    }
  } catch (error) {
    console.error('Upload error:', error);
    alert('Something went wrong during upload.');
  } finally {
    setUploading(null);
  }
};

  const handleSave = async () => {
    setSaving(true);
    setMessage('');
    const res = await fetch(`${BASE_URL}/api/v1/website-content/update-navbar-hero/`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
      body: JSON.stringify(data),
    });
    setSaving(false);
    setMessage(res.ok ? '✓ Saved successfully!' : '✗ Error saving.');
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
    <div className="max-w-2xl mx-auto p-6 space-y-8">
      {/* Back Button Skeleton */}
      <Skeleton className="h-5 w-20 bg-gray-200" />
      
      {/* Header Skeleton */}
      <Skeleton className="h-8 w-64 bg-gray-200" />

      {/* Site Settings Card Skeleton */}
      <section className="border border-gray-200 rounded-xl p-5 space-y-3">
        <Skeleton className="h-6 w-32 bg-gray-200" />
        <div>
          <Skeleton className="h-4 w-24 mb-1 bg-gray-200" />
          <Skeleton className="h-10 w-full bg-gray-200" />
        </div>
        <div>
          <Skeleton className="h-4 w-16 mb-1 bg-gray-200" />
          <div className="flex items-center gap-4">
            <Skeleton className="w-20 h-20 rounded-lg bg-gray-200" />
            <Skeleton className="h-9 w-28 bg-gray-200" />
          </div>
        </div>
        <div>
          <Skeleton className="h-4 w-24 mb-1 bg-gray-200" />
          <Skeleton className="h-10 w-full bg-gray-200" />
        </div>
      </section>

      {/* Navbar Links Card Skeleton */}
      <section className="border border-gray-200 rounded-xl p-5 space-y-3">
        <Skeleton className="h-6 w-32 bg-gray-200" />
        {[...Array(3)].map((_, i) => (
          <div key={i} className="flex gap-2 items-center">
            <Skeleton className="flex-1 h-10 bg-gray-200" />
            <Skeleton className="flex-1 h-10 bg-gray-200" />
            <Skeleton className="h-10 w-10 bg-gray-200" />
          </div>
        ))}
        <Skeleton className="h-9 w-28 bg-gray-200" />
      </section>

      {/* Navbar Buttons Card Skeleton */}
      <section className="border border-gray-200 rounded-xl p-5 space-y-3">
        <Skeleton className="h-6 w-32 bg-gray-200" />
        {[...Array(2)].map((_, i) => (
          <div key={i}>
            <Skeleton className="h-4 w-24 mb-2 bg-gray-200" />
            <div className="flex gap-2">
              <Skeleton className="flex-1 h-10 bg-gray-200" />
              <Skeleton className="flex-1 h-10 bg-gray-200" />
            </div>
          </div>
        ))}
      </section>

      {/* Save Button Skeleton */}
      <div className="flex items-center gap-4">
        <Skeleton className="h-10 w-32 bg-gray-200" />
      </div>
    </div>
  );
}
  return (
    <div className="max-w-2xl mx-auto p-6 space-y-8">
      <button onClick={() => router.back()} className="flex items-center gap-1 text-sm text-secondary hover:text-secondary mb-2">
        ← Back
      </button>
      <h1 className="text-2xl font-bold text-secondary">Navbar & Hero Content</h1>

     
      <section className="border border-gray-200 rounded-xl p-5 space-y-3">
        <h2 className="font-semibold text-lg">Site Settings</h2>
        <div>
          <label className="block text-sm font-medium mb-1">Site Name</label>
          <input className="w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-secondary/30"
            value={data.site_settings?.site_name ?? ''}
            onChange={e => updatePath(['site_settings', 'site_name'], e.target.value)} />
        </div>
        
       
        <div>
          <label className="block text-sm font-medium mb-1">Logo</label>
          <div className="flex items-center gap-4">
            {data.site_settings?.logo?.image && (
              <div className="relative w-20 h-20 rounded-lg overflow-hidden border border-gray-300 bg-white">
                <Image 
                  src={data.site_settings.logo.image} 
                  alt={data.site_settings.logo.alt || 'Logo'} 
                   sizes="80px"
                  fill 
                  className="object-contain p-2" 
                />
              </div>
            )}
            <label className="cursor-pointer flex items-center gap-2 text-sm bg-gray-100 hover:bg-gray-200 text-gray-700 px-3 py-2 rounded-lg transition">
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
          </div>
          {data.site_settings?.logo?.image && (
            <p className="text-xs text-secondary mt-1 truncate">{data.site_settings.logo.image}</p>
          )}
        </div>

        <div>
          <label className="block text-sm font-medium mb-1">Logo Alt Text</label>
          <input className="w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-secondary/30"
            value={data.site_settings?.logo?.alt ?? ''}
            onChange={e => updatePath(['site_settings', 'logo', 'alt'], e.target.value)} />
        </div>
      </section>

     
      <section className="border border-gray-200 rounded-xl p-5 space-y-3">
        <h2 className="font-semibold text-lg">Navbar Links</h2>
        {data.navbar?.links?.map((link: any, idx: number) => (
          <div key={idx} className="flex gap-2 items-center">
            <input className="flex-1 border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-secondary/30"
              placeholder="Name" value={link.name}
              onChange={e => { const links = [...data.navbar.links]; links[idx] = { ...links[idx], name: e.target.value }; updatePath(['navbar', 'links'], links); }} />
            <input
             className="flex-1 border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-secondary/30"
              placeholder="URL" value={link.url}
              onChange={e => { const links = [...data.navbar.links]; links[idx] = { ...links[idx], url: e.target.value }; updatePath(['navbar', 'links'], links); }} />
            <button 
            onClick={() => removeNavLink(idx)} className="p-2 text-red-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition">
              <Trash2
               className="w-4 h-4" />
            </button>
          </div>
        ))}
        <button onClick={addNavLink} className="flex items-center gap-2 text-sm text-secondary hover:bg-secondary/5 px-3 py-2 rounded-lg transition">
          <Plus className="w-4 h-4" /> Add Link
        </button>
      </section>

   
      <section className="border border-gray-200 rounded-xl p-5 space-y-3">
        <h2 className="font-semibold text-lg">Navbar Buttons</h2>
        {['login', 'register_restaurant'].map((key) => (
          <div key={key}>
            <p className="text-sm font-medium capitalize mb-2">{key.replace('_', ' ')}</p>
            <div className="flex gap-2">
              <input className="flex-1 border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-secondary/30"
                placeholder="Text" value={data.navbar?.buttons?.[key]?.text ?? ''}
                onChange={e => updatePath(['navbar', 'buttons', key, 'text'], e.target.value)} />
              <input className="flex-1 border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-secondary/30"
                placeholder="URL" value={data.navbar?.buttons?.[key]?.url ?? ''}
                onChange={e => updatePath(['navbar', 'buttons', key, 'url'], e.target.value)} />
            </div>
          </div>
        ))}
      </section>


    
      <div className="flex items-center gap-4">
        <button onClick={handleSave} disabled={saving} className="bg-secondary text-white px-8 py-2.5 rounded-lg hover:opacity-90 disabled:opacity-50 transition font-medium">
          {saving ? 'Saving...' : 'Save Changes'}
        </button>
        {message && <span className={`text-sm font-medium ${message.startsWith('✓') ? 'text-green-600' : 'text-red-500'}`}>{message}</span>}
      </div>
    </div>
  );
}