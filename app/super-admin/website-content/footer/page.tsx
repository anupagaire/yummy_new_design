'use client';
import { useEffect, useState } from 'react';
import { Plus, Trash2, Upload, Loader2, ArrowLeft } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { useRouter } from 'next/navigation';
import dynamic from 'next/dynamic';
import Image from 'next/image';
import { Skeleton } from '@/components/ui/skeleton'
const ReactQuill = dynamic(() => import('react-quill-new'), { ssr: false });
import 'react-quill-new/dist/quill.snow.css';

const BASE_URL = process.env.NEXT_PUBLIC_API_URL;
const FALLBACK_LOGO = '/vertical.svg';

interface LinkItem { href: string; label: string; }
interface ContactItems { email: string; phone: string; addressLine1: string; addressLine2: string; }
interface Column { type: 'links' | 'contact'; title: string; items: LinkItem[] | ContactItems; }
interface Social { href: string; icon: string; name: string; }
interface FooterData {
  id?: number | string;
  brand: { logo: string; name: string; tagline: string; description: string; };
  columns: Column[];
  socials: Social[];
}

const DEFAULT_FOOTER_DATA: FooterData = {
  id: undefined,
  brand: { name: '', tagline: '', description: '', logo: '' },
  columns: [],
  socials: [],
};

const EMPTY_CONTACT: ContactItems = { email: '', phone: '', addressLine1: '', addressLine2: '' };

// Backend sometimes returns error fields as a string, sometimes as an array of strings.
// This normalizes both shapes into a single readable message.
function firstError(value: unknown): string | undefined {
  if (!value) return undefined;
  if (Array.isArray(value)) return typeof value[0] === 'string' ? value[0] : undefined;
  if (typeof value === 'string') return value;
  return undefined;
}

export default function FooterContentPage() {
  const [data, setData] = useState<FooterData>(DEFAULT_FOOTER_DATA);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');
  const [uploading, setUploading] = useState(false);
  const [logoError, setLogoError] = useState(false);
  const { currentUser } = useAuth();
  const router = useRouter();

  const token = typeof window !== 'undefined' ? localStorage.getItem('access_token') : null;

  useEffect(() => {
    const fetchFooter = async () => {
      try {
        const res = await fetch(`${BASE_URL}/api/v1/website-content/footer/`, {
          headers: { 'Authorization': `Bearer ${token}` },
        });
        if (!res.ok) throw new Error('Failed to fetch footer data');
        const json = await res.json();

        setData({
          // Capture the real DB id for this footer record so we can use it as object_id later.
          id: json.id ?? json.pk ?? json.data?.id,
          brand: { ...DEFAULT_FOOTER_DATA.brand, ...(json.brand || {}) },
          columns: Array.isArray(json.columns) ? json.columns : DEFAULT_FOOTER_DATA.columns,
          socials: Array.isArray(json.socials) ? json.socials : DEFAULT_FOOTER_DATA.socials,
        });
      } catch (error) {
        console.error('Error fetching footer:', error);
        setMessage('✗ Failed to load footer data.');
      } finally {
        setLoading(false);
      }
    };

    if (token) fetchFooter();
    else setLoading(false);
  }, [token]);

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !token) return;

    // object_id must reference a real row. If we never got one back from GET /footer/,
    // there's nothing valid to attach the photo to yet.
    if (!data.id) {
      setMessage('✗ No footer record found yet. Click "Save Changes" once first, then try uploading the logo again.');
      e.target.value = '';
      return;
    }

    setUploading(true);
    setMessage('');
    setLogoError(false);

    const formData = new FormData();
    formData.append('photo', file);
    formData.append('purpose', 'logo');
    formData.append('type', 'footer_content'); // confirm this matches the enum your backend expects
    formData.append('alt', data.brand.name || 'Footer Logo');
    formData.append('object_id', String(data.id));

    try {
      const res = await fetch(`${BASE_URL}/api/v1/photo/`, {
        method: 'POST',
        headers: { 'Authorization': `Bearer ${token}` },
        body: formData,
      });

      const responseData = await res.json();

      if (res.ok) {
        const imageUrl = responseData.photo_url || responseData.url || responseData.data?.photo_url;
        if (imageUrl) {
          setData(prev => ({ ...prev, brand: { ...prev.brand, logo: imageUrl } }));
          setMessage('✓ Logo uploaded successfully! Don\'t forget to Save Changes.');
        } else {
          setMessage('✓ Upload successful but no image URL returned.');
        }
      } else {
        console.error('Upload failed:', responseData);
        const errorMsg =
          firstError(responseData.errors?.object_id) ||
          firstError(responseData.errors?.photo) ||
          firstError(responseData.errors?.type) ||
          responseData.message ||
          'Upload failed';
        setMessage(`✗ ${errorMsg}`);
      }
    } catch (error) {
      console.error('Upload error:', error);
      setMessage('✗ Something went wrong during upload.');
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  };

  const updateBrand = (field: keyof typeof DEFAULT_FOOTER_DATA.brand, value: string) =>
    setData(prev => ({ ...prev, brand: { ...prev.brand, [field]: value } }));

  const addColumn = (type: 'links' | 'contact') =>
    setData(prev => ({
      ...prev,
      columns: [
        ...prev.columns,
        type === 'links'
          ? { type: 'links', title: 'Quick Links', items: [] as LinkItem[] }
          : { type: 'contact', title: 'Contact', items: { ...EMPTY_CONTACT } },
      ],
    }));

  const removeColumn = (colIdx: number) =>
    setData(prev => ({
      ...prev,
      columns: prev.columns.filter((_, i) => i !== colIdx),
    }));

  const updateColumnTitle = (colIdx: number, title: string) =>
    setData(prev => {
      const columns = [...prev.columns];
      columns[colIdx] = { ...columns[colIdx], title };
      return { ...prev, columns };
    });

  const updateLinkItem = (colIdx: number, itemIdx: number, field: 'href' | 'label', value: string) =>
    setData(prev => {
      const columns = [...prev.columns];
      const items = [...(columns[colIdx].items as LinkItem[])];
      items[itemIdx] = { ...items[itemIdx], [field]: value };
      columns[colIdx] = { ...columns[colIdx], items };
      return { ...prev, columns };
    });

  const addLinkItem = (colIdx: number) =>
    setData(prev => {
      const columns = [...prev.columns];
      const items = [...(columns[colIdx].items as LinkItem[]), { href: '', label: '' }];
      columns[colIdx] = { ...columns[colIdx], items };
      return { ...prev, columns };
    });

  const removeLinkItem = (colIdx: number, itemIdx: number) =>
    setData(prev => {
      const columns = [...prev.columns];
      const items = (columns[colIdx].items as LinkItem[]).filter((_, i) => i !== itemIdx);
      columns[colIdx] = { ...columns[colIdx], items };
      return { ...prev, columns };
    });

  const updateContact = (colIdx: number, field: keyof ContactItems, value: string) =>
    setData(prev => {
      const columns = [...prev.columns];
      columns[colIdx] = {
        ...columns[colIdx],
        items: { ...(columns[colIdx].items as ContactItems), [field]: value }
      };
      return { ...prev, columns };
    });

  const updateSocial = (idx: number, field: keyof Social, value: string) =>
    setData(prev => {
      const socials = [...prev.socials];
      socials[idx] = { ...socials[idx], [field]: value };
      return { ...prev, socials };
    });

  const addSocial = () =>
    setData(prev => ({ ...prev, socials: [...prev.socials, { href: '', icon: '', name: '' }] }));

  const removeSocial = (idx: number) =>
    setData(prev => ({ ...prev, socials: prev.socials.filter((_, i) => i !== idx) }));

  const handleSave = async () => {
  setSaving(true);
  setMessage('');
  try {
    const res = await fetch(`${BASE_URL}/api/v1/website-content/update-footer/`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${token}`,
      },
      body: JSON.stringify(data),
    });
    if (!res.ok) throw new Error('Save failed');

    // Don't trust the PATCH response to include the id — re-fetch to be sure.
    if (!data.id) {
      const refetch = await fetch(`${BASE_URL}/api/v1/website-content/footer/`, {
        headers: { 'Authorization': `Bearer ${token}` },
      });
      if (refetch.ok) {
        const json = await refetch.json();
        console.log('Footer GET response:', json); // TEMP: check DevTools console for the real shape
        const id = json.id ?? json.pk ?? json.data?.id;
        if (id) setData(prev => ({ ...prev, id }));
      }
    }

    setMessage('✓ Saved successfully!');
  } catch (error) {
    console.error('Error saving footer:', error);
    setMessage('✗ Error saving. Try again.');
  } finally {
    setSaving(false);
  }
};
  if (loading) {
    return (
      <div className="max-w-2xl mx-auto p-4 sm:p-6 space-y-6 sm:space-y-8">
        <Skeleton className="h-5 w-20 bg-gray-200" />
        <Skeleton className="h-8 w-48 bg-gray-200" />

        <section className="border border-gray-200 rounded-xl p-4 sm:p-5">
          <Skeleton className="h-6 w-24 bg-gray-200 mb-4" />
          <div className="space-y-4">
            <div>
              <Skeleton className="h-4 w-16 mb-1 bg-gray-200" />
              <div className="flex flex-col sm:flex-row items-start gap-4">
                <Skeleton className="w-20 h-20 rounded-lg bg-gray-200 shrink-0" />
                <div className="flex-1 w-full space-y-2">
                  <Skeleton className="h-9 w-32 bg-gray-200" />
                  <Skeleton className="h-3 w-48 bg-gray-200" />
                  <Skeleton className="h-10 w-full bg-gray-200" />
                </div>
              </div>
            </div>
            <div>
              <Skeleton className="h-4 w-16 mb-1 bg-gray-200" />
              <Skeleton className="h-10 w-full bg-gray-200" />
            </div>
            <div>
              <Skeleton className="h-4 w-20 mb-1 bg-gray-200" />
              <Skeleton className="h-10 w-full bg-gray-200" />
            </div>
            <div>
              <Skeleton className="h-4 w-24 mb-1 bg-gray-200" />
              <Skeleton className="h-32 w-full bg-gray-200" />
            </div>
          </div>
        </section>

        {[...Array(2)].map((_, i) => (
          <section key={i} className="border border-gray-200 rounded-xl p-4 sm:p-5">
            <Skeleton className="h-6 w-32 bg-gray-200 mb-4" />
            <div className="space-y-3">
              {[...Array(3)].map((_, j) => (
                <div key={j} className="flex flex-col sm:flex-row gap-2 items-stretch sm:items-center">
                  <Skeleton className="flex-1 h-10 bg-gray-200" />
                  <Skeleton className="flex-1 h-10 bg-gray-200" />
                  <Skeleton className="h-10 w-10 bg-gray-200 shrink-0" />
                </div>
              ))}
              <Skeleton className="h-9 w-28 bg-gray-200" />
            </div>
          </section>
        ))}

        <section className="border border-gray-200 rounded-xl p-4 sm:p-5">
          <Skeleton className="h-6 w-32 bg-gray-200 mb-4" />
          <div className="space-y-3">
            {[...Array(3)].map((_, i) => (
              <div key={i} className="flex flex-wrap gap-2 items-center">
                <Skeleton className="w-20 sm:w-24 h-10 bg-gray-200" />
                <Skeleton className="flex-1 min-w-[120px] h-10 bg-gray-200" />
                <Skeleton className="flex-1 min-w-[120px] h-10 bg-gray-200" />
                <Skeleton className="h-10 w-10 bg-gray-200 shrink-0" />
              </div>
            ))}
            <Skeleton className="h-9 w-28 bg-gray-200" />
          </div>
        </section>

        <div className="flex flex-col sm:flex-row items-start sm:items-center gap-4">
          <Skeleton className="h-10 w-32 bg-gray-200" />
        </div>
      </div>
    );
  }

  const showFallbackLogo = !data.brand.logo || logoError;

  return (
    <div className="max-w-2xl mx-auto p-4 sm:p-6 space-y-6 sm:space-y-8">
      {/* Back Button */}
      <button 
        onClick={() => router.back()} 
        className="flex items-center gap-2 text-sm text-gray-500 hover:text-gray-700 transition-colors mb-2"
      >
        <ArrowLeft className="w-4 h-4" />
        Back
      </button>
      
      <h1 className="text-2xl sm:text-3xl font-bold text-gray-900">Footer Content</h1>

      {/* BRAND SECTION */}
      <section className="border border-gray-200 rounded-xl p-4 sm:p-6 hover:border-gray-300 transition-colors">
        <h2 className="font-semibold text-lg sm:text-xl mb-4 text-gray-800">Brand Information</h2>
        <div className="space-y-4">

          {/* LOGO UPLOAD */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1.5">Logo</label>
            <div className="flex flex-col sm:flex-row items-start gap-4">
              <div className="w-24 h-24 sm:w-20 sm:h-20 border-2 border-dashed border-gray-300 rounded-lg overflow-hidden bg-gray-50 flex items-center justify-center shrink-0 relative">
                <Image
                  src={showFallbackLogo ? FALLBACK_LOGO : data.brand.logo}
                  alt="Logo Preview"
                  fill
                  sizes="(max-width: 640px) 96px, 80px"
                  className="object-contain p-2"
                  onError={() => setLogoError(true)}
                />
              </div>

              <div className="flex-1 w-full space-y-3">
                <div className="flex flex-wrap items-center gap-2">
                  <label className="cursor-pointer flex items-center gap-2 text-sm bg-gray-100 hover:bg-gray-200 text-gray-700 px-4 py-2.5 rounded-lg transition inline-flex">
                    {uploading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Upload className="w-4 h-4" />}
                    {uploading ? 'Uploading...' : 'Choose File'}
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={handleImageUpload}
                      disabled={uploading}
                    />
                  </label>
                  <span className="text-xs text-gray-500">JPG, PNG, SVG, WebP</span>
                </div>

                <input
                  className="w-full border rounded-lg px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#513012] focus:border-transparent"
                  placeholder="Or paste image URL here..."
                  value={data.brand.logo}
                  onChange={e => {
                    setLogoError(false);
                    updateBrand('logo', e.target.value);
                  }}
                />
              </div>
            </div>
          </div>

          {/* Brand Name */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1.5">Name</label>
            <input
              className="w-full border rounded-lg px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#513012] focus:border-transparent"
              value={data.brand.name ?? ''}
              onChange={e => updateBrand('name', e.target.value)}
              placeholder="Enter brand name"
            />
          </div>

          {/* Tagline */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1.5">Tagline</label>
            <input
              className="w-full border rounded-lg px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#513012] focus:border-transparent"
              value={data.brand.tagline ?? ''}
              onChange={e => updateBrand('tagline', e.target.value)}
              placeholder="Enter tagline"
            />
          </div>

          {/* Description with Quill */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1.5">Description</label>
            <div className="quill-wrapper">
              <ReactQuill
                value={data.brand.description ?? ''}
                onChange={(val) => updateBrand('description', val)}
                theme="snow"
                className="rounded-lg bg-white"
                placeholder="Enter footer brand description..."
                modules={{
                  toolbar: [
                    [{ 'header': [1, 2, 3, false] }],
                    ['bold', 'italic', 'underline', 'strike'],
                    [{ 'list': 'ordered'}, { 'list': 'bullet' }],
                    ['link', 'clean']
                  ]
                }}
              />
            </div>
          </div>
        </div>
      </section>

      {/* COLUMNS SECTION */}
      {data.columns.map((col, colIdx) => (
        <section key={colIdx} className="border border-gray-200 rounded-xl p-4 sm:p-6 hover:border-gray-300 transition-colors">
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 mb-4">
            <input
              className="font-semibold text-lg sm:text-xl border-b-2 border-transparent hover:border-gray-300 focus:border-[#513012] focus:outline-none flex-1 w-full"
              value={col.title ?? ''}
              placeholder="Column Title"
              onChange={e => updateColumnTitle(colIdx, e.target.value)}
            />
            <button
              onClick={() => removeColumn(colIdx)}
              className="p-2 text-red-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition shrink-0"
              title="Remove column"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          </div>

          {col.type === 'links' ? (
            <div className="space-y-3">
              {(col.items as LinkItem[]).map((item, itemIdx) => (
                <div key={itemIdx} className="flex flex-col sm:flex-row gap-2 items-stretch sm:items-center">
                  <input
                    className="flex-1 border rounded-lg px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#513012] focus:border-transparent"
                    placeholder="Label"
                    value={item.label ?? ''}
                    onChange={e => updateLinkItem(colIdx, itemIdx, 'label', e.target.value)}
                  />
                  <input
                    className="flex-1 border rounded-lg px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#513012] focus:border-transparent"
                    placeholder="URL (e.g. /about)"
                    value={item.href ?? ''}
                    onChange={e => updateLinkItem(colIdx, itemIdx, 'href', e.target.value)}
                  />
                  <button 
                    onClick={() => removeLinkItem(colIdx, itemIdx)} 
                    className="p-2 text-red-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition shrink-0"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
              <button 
                onClick={() => addLinkItem(colIdx)} 
                className="flex items-center gap-2 text-sm text-gray-600 hover:text-[#513012] hover:bg-gray-50 px-3 py-2 rounded-lg transition w-full sm:w-auto justify-center sm:justify-start"
              >
                <Plus className="w-4 h-4" /> Add Link
              </button>
            </div>
          ) : (
            <div className="space-y-3">
              {(['addressLine1', 'addressLine2', 'phone', 'email'] as const).map(field => (
                <div key={field}>
                  <label className="block text-sm font-medium text-gray-700 mb-1 capitalize">
                    {field.replace(/([A-Z])/g, ' $1').trim()}
                  </label>
                  <input
                    className="w-full border rounded-lg px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#513012] focus:border-transparent"
                    value={(col.items as ContactItems)?.[field] ?? ''}
                    onChange={e => updateContact(colIdx, field, e.target.value)}
                    placeholder={`Enter ${field.replace(/([A-Z])/g, ' $1').trim()}`}
                  />
                </div>
              ))}
            </div>
          )}
        </section>
      ))}

      {/* ADD COLUMN BUTTONS */}
      <div className="flex flex-col sm:flex-row gap-3">
        <button
          onClick={() => addColumn('links')}
          className="flex items-center justify-center gap-2 text-sm text-gray-600 border border-gray-300 hover:border-[#513012] hover:text-[#513012] hover:bg-gray-50 px-4 py-2.5 rounded-lg transition"
        >
          <Plus className="w-4 h-4" /> Add Links Column
        </button>
        <button
          onClick={() => addColumn('contact')}
          className="flex items-center justify-center gap-2 text-sm text-gray-600 border border-gray-300 hover:border-[#513012] hover:text-[#513012] hover:bg-gray-50 px-4 py-2.5 rounded-lg transition"
        >
          <Plus className="w-4 h-4" /> Add Contact Column
        </button>
      </div>

      {/* SOCIALS SECTION */}
      <section className="border border-gray-200 rounded-xl p-4 sm:p-6 hover:border-gray-300 transition-colors">
        <h2 className="font-semibold text-lg sm:text-xl mb-4 text-gray-800">Social Links</h2>
        <div className="space-y-3">
          {data.socials.map((s, idx) => (
            <div key={idx} className="flex flex-wrap gap-2 items-center">
              <input
                className="w-20 sm:w-24 border rounded-lg px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#513012] focus:border-transparent"
                placeholder="Icon"
                value={s.icon ?? ''}
                onChange={e => updateSocial(idx, 'icon', e.target.value)}
              />
              <input
                className="flex-1 min-w-[100px] border rounded-lg px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#513012] focus:border-transparent"
                placeholder="Name"
                value={s.name ?? ''}
                onChange={e => updateSocial(idx, 'name', e.target.value)}
              />
              <input
                className="flex-1 min-w-[100px] border rounded-lg px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#513012] focus:border-transparent"
                placeholder="URL"
                value={s.href ?? ''}
                onChange={e => updateSocial(idx, 'href', e.target.value)}
              />
              <button 
                onClick={() => removeSocial(idx)} 
                className="p-2 text-red-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition shrink-0"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          ))}
          <button 
            onClick={addSocial} 
            className="flex items-center justify-center sm:justify-start gap-2 text-sm text-gray-600 hover:text-[#513012] hover:bg-gray-50 px-3 py-2 rounded-lg transition w-full sm:w-auto"
          >
            <Plus className="w-4 h-4" /> Add Social Link
          </button>
        </div>
      </section>

      {/* SAVE SECTION */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center gap-4 pt-2">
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
        {message && (
          <span className={`text-sm font-medium ${message.startsWith('✓') ? 'text-green-600' : 'text-red-500'} break-words`}>
            {message}
          </span>
        )}
      </div>

      {/* Custom styles for Quill editor responsiveness */}
      <style jsx global>{`
        .quill-wrapper .ql-container {
          min-height: 120px;
          font-size: 14px;
        }
        .quill-wrapper .ql-editor {
          min-height: 120px;
        }
        @media (max-width: 640px) {
          .quill-wrapper .ql-toolbar {
            display: flex;
            flex-wrap: wrap;
            gap: 4px;
          }
          .quill-wrapper .ql-toolbar .ql-formats {
            margin-right: 4px;
          }
          .quill-wrapper .ql-toolbar button {
            padding: 4px 6px;
          }
        }
      `}</style>
    </div>
  );
}