'use client';
import { useEffect, useState } from 'react';
import { Plus, Trash2, Upload, Loader2, ArrowLeft } from 'lucide-react';
import { useRouter } from 'next/navigation';
import Image from 'next/image';
import dynamic from 'next/dynamic';

const ReactQuill = dynamic(() => import('react-quill-new'), { ssr: false });
import 'react-quill-new/dist/quill.snow.css';

const BASE_URL = process.env.NEXT_PUBLIC_API_URL;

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

export default function AboutAdminPage() {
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
        const res = await fetch(`${BASE_URL}/api/v1/website-content/about-page/`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (res.status === 401) { window.location.href = '/login'; return; }
        const json = await res.json();
        setData(json.aboutPageContent ?? json);
      } catch (error) {
        console.error('Error fetching data:', error);
        setMessage('✗ Failed to load data');
      }
    };
    fetchData();
  }, [token]);

  const handleImageUpload = async (section: string, index: number | null, e: React.ChangeEvent<HTMLInputElement>) => {
    const rawFile = e.target.files?.[0];
    if (!rawFile || !token) return;

    setUploading(index !== null ? `${section}-${index}` : section);
    
    try {
      const file = await compressImage(rawFile);
      
      const formData = new FormData();
      formData.append('photo', file);
      formData.append('purpose', section);
      formData.append('type', 'about_page_content');
      formData.append('alt', '');
      formData.append('object_id', '1');

      const res = await fetch(`${BASE_URL}/api/v1/photo/`, {
        method: 'POST',
        headers: { 'Authorization': `Bearer ${token}` },
        body: formData,
      });

      const responseData = await res.json();
      
      if (res.ok) {
        const imageUrl = responseData.photo_url || responseData.url;
        
        if (section === 'introSection') {
          updatePath(['introSection', 'image'], imageUrl);
        } else if (section === 'vibes.images' && index !== null) {
          const arr = [...(data.vibes?.images ?? [])];
          arr[index] = imageUrl;
          updatePath(['vibes', 'images'], arr);
        } else if (section === 'features' && index !== null) {
          const arr = [...(data.features ?? [])];
          arr[index] = { ...arr[index], image: imageUrl };
          updatePath(['features'], arr);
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
      const res = await fetch(`${BASE_URL}/api/v1/website-content/update-about-page/`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ aboutPageContent: data }),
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

  if (!data) {
    return (
      <div className="max-w-7xl mx-auto p-6">
        <div className="flex items-center justify-center h-64">
          <div className="text-gray-500">Loading...</div>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto p-4 sm:p-6 space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <button 
            onClick={() => router.back()} 
            className="flex items-center gap-2 text-sm text-gray-500 hover:text-gray-700 transition-colors mb-2"
          >
            <ArrowLeft className="w-4 h-4" />
            Back
          </button>
          <h1 className="text-2xl sm:text-3xl font-bold text-gray-900">About Page Content</h1>
        </div>
        
        {/* Save Button */}
        <div className="flex items-center gap-4 w-full sm:w-auto">
          <button
            onClick={handleSave}
            disabled={saving}
            className="w-full sm:w-auto bg-[#513012] text-white px-8 py-2.5 rounded-lg hover:opacity-90 disabled:opacity-50 transition font-medium"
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

      {/* ── INTRO SECTION ── */}
      <section className="bg-white border border-gray-200 rounded-xl p-4 sm:p-6">
        <h2 className="font-semibold text-lg sm:text-xl mb-4 text-gray-800">Intro Section</h2>
        
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {/* Heading */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1.5">Heading</label>
            <input
              className="w-full border rounded-lg px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#513012] focus:border-transparent"
              value={data.introSection?.heading ?? ''}
              onChange={e => updatePath(['introSection', 'heading'], e.target.value)}
              placeholder="Enter heading"
            />
          </div>
          
          {/* Sub Heading */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1.5">Sub Heading</label>
            <ReactQuill
              value={data.introSection?.subHeading ?? ''}
              onChange={(val) => updatePath(['introSection', 'subHeading'], val)}
              theme="snow"
              className="rounded-lg bg-white"
              placeholder="Enter sub heading..."
              modules={{
                toolbar: [
                  ['bold', 'italic', 'underline'],
                  [{ 'list': 'ordered'}, { 'list': 'bullet' }],
                  ['clean']
                ]
              }}
            />
          </div>

          {/* Image Upload - Full width */}
          <div className="md:col-span-2">
            <label className="block text-sm font-medium text-gray-700 mb-1.5">Intro Image</label>
            <div className="flex flex-col sm:flex-row items-start gap-4">
              {data.introSection?.image && (
                <div className="relative w-24 h-24 rounded-lg overflow-hidden border border-gray-300 shrink-0">
                  <Image 
                    src={data.introSection.image} 
                    alt="Intro"
                    fill
                    className="object-cover"
                    sizes="96px"
                  />
                </div>
              )}
              <label className="cursor-pointer flex items-center gap-2 text-sm bg-gray-100 hover:bg-gray-200 text-gray-700 px-4 py-2.5 rounded-lg transition">
                {uploading === 'introSection' ? <Loader2 className="w-4 h-4 animate-spin" /> : <Upload className="w-4 h-4" />}
                {uploading === 'introSection' ? 'Uploading...' : 'Choose File'}
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => handleImageUpload('introSection', null, e)}
                  disabled={uploading !== null}
                />
              </label>
              {data.introSection?.image && (
                <p className="text-xs text-gray-500 truncate max-w-full">{data.introSection.image}</p>
              )}
            </div>
          </div>

          {/* Paragraphs - Full width */}
          <div className="md:col-span-2">
            <label className="block text-sm font-medium text-gray-700 mb-2">Paragraphs</label>
            <div className="space-y-4">
              {(data.introSection?.paragraphs ?? []).map((p: string, i: number) => (
                <div key={i} className="space-y-2 border border-gray-100 rounded-lg p-4">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-gray-500">Paragraph #{i + 1}</span>
                    <button
                      onClick={() => {
                        const arr = data.introSection.paragraphs.filter((_: any, j: number) => j !== i);
                        updatePath(['introSection', 'paragraphs'], arr);
                      }}
                      className="p-2 text-red-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                  <ReactQuill
                    value={p}
                    onChange={(val) => {
                      const arr = [...data.introSection.paragraphs];
                      arr[i] = val;
                      updatePath(['introSection', 'paragraphs'], arr);
                    }}
                    theme="snow"
                    className="rounded-lg bg-white"
                    placeholder="Enter paragraph content..."
                    modules={{
                      toolbar: [
                        ['bold', 'italic', 'underline'],
                        [{ 'list': 'ordered'}, { 'list': 'bullet' }],
                        ['link', 'clean']
                      ]
                    }}
                  />
                </div>
              ))}
            </div>
            <button
              onClick={() => updatePath(['introSection', 'paragraphs'], [...(data.introSection?.paragraphs ?? []), ''])}
              className="flex items-center justify-center gap-2 text-sm text-gray-600 hover:text-[#513012] hover:bg-gray-50 px-3 py-2 rounded-lg transition mt-3 w-full sm:w-auto"
            >
              <Plus className="w-4 h-4" /> Add Paragraph
            </button>
          </div>
        </div>
      </section>

      {/* ── VISION SECTION ── */}
      <section className="bg-white border border-gray-200 rounded-xl p-4 sm:p-6">
        <h2 className="font-semibold text-lg sm:text-xl mb-4 text-gray-800">Vision Section</h2>
        
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {(['left', 'right'] as const).map(side => (
            <div key={side} className="space-y-4">
              <p className="text-sm font-semibold text-gray-600 capitalize border-b pb-2">{side} Column</p>
              
              {/* Title */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1.5">Title</label>
                <input
                  className="w-full border rounded-lg px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#513012] focus:border-transparent"
                  value={data.visionSection?.[side]?.title ?? ''}
                  onChange={e => updatePath(['visionSection', side, 'title'], e.target.value)}
                  placeholder={`Enter ${side} column title`}
                />
              </div>
              
              {/* Content Lines */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Content Lines</label>
                <div className="space-y-3">
                  {(data.visionSection?.[side]?.content ?? []).map((line: string, i: number) => (
                    <div key={i} className="space-y-2 border border-gray-100 rounded-lg p-3">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-semibold text-gray-500">Line #{i + 1}</span>
                        <button
                          onClick={() => {
                            const arr = data.visionSection[side].content.filter((_: any, j: number) => j !== i);
                            updatePath(['visionSection', side, 'content'], arr);
                          }}
                          className="p-2 text-red-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                      <ReactQuill
                        value={line}
                        onChange={(val) => {
                          const arr = [...data.visionSection[side].content];
                          arr[i] = val;
                          updatePath(['visionSection', side, 'content'], arr);
                        }}
                        theme="snow"
                        className="rounded-lg bg-white"
                        placeholder="Enter content line..."
                        modules={{
                          toolbar: [
                            ['bold', 'italic', 'underline'],
                            [{ 'list': 'ordered'}, { 'list': 'bullet' }],
                            ['clean']
                          ]
                        }}
                      />
                    </div>
                  ))}
                </div>
                <button
                  onClick={() => updatePath(['visionSection', side, 'content'], [...(data.visionSection?.[side]?.content ?? []), ''])}
                  className="flex items-center justify-center gap-2 text-sm text-gray-600 hover:text-[#513012] hover:bg-gray-50 px-3 py-2 rounded-lg transition mt-3 w-full"
                >
                  <Plus className="w-4 h-4" /> Add Line
                </button>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* ── VIBES SECTION ── */}
      <section className="bg-white border border-gray-200 rounded-xl p-4 sm:p-6">
        <h2 className="font-semibold text-lg sm:text-xl mb-4 text-gray-800">Vibes Section</h2>
        
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {/* Title */}
          <div className="md:col-span-2">
            <label className="block text-sm font-medium text-gray-700 mb-1.5">Section Title</label>
            <input
              className="w-full border rounded-lg px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#513012] focus:border-transparent"
              value={data.vibes?.title ?? ''}
              onChange={e => updatePath(['vibes', 'title'], e.target.value)}
              placeholder="Enter vibes section title"
            />
          </div>
          
          {/* Images */}
          <div className="md:col-span-2">
            <label className="block text-sm font-medium text-gray-700 mb-2">Images</label>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {(data.vibes?.images ?? []).map((url: string, i: number) => (
                <div key={i} className="space-y-2 border border-gray-100 rounded-lg p-3">
                  <div className="flex flex-wrap gap-2 items-center">
                    <label className="cursor-pointer flex items-center gap-2 text-sm bg-gray-100 hover:bg-gray-200 text-gray-700 px-3 py-2 rounded-lg transition flex-1">
                      {uploading === `vibes.images-${i}` ? <Loader2 className="w-4 h-4 animate-spin" /> : <Upload className="w-4 h-4" />}
                      {uploading === `vibes.images-${i}` ? 'Uploading...' : 'Upload'}
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={(e) => handleImageUpload('vibes.images', i, e)}
                        disabled={uploading !== null}
                      />
                    </label>
                    <button
                      onClick={() => {
                        const arr = data.vibes.images.filter((_: any, j: number) => j !== i);
                        updatePath(['vibes', 'images'], arr);
                      }}
                      className="p-2 text-red-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition shrink-0"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                  {url && (
                    <div className="relative w-full h-32 rounded-lg overflow-hidden border border-gray-200">
                      <Image 
                        src={url} 
                        alt={`Vibe ${i + 1}`}
                        fill
                        className="object-cover"
                        sizes="(max-width: 640px) 100vw, 300px"
                      />
                    </div>
                  )}
                </div>
              ))}
            </div>
            <button
              onClick={() => updatePath(['vibes', 'images'], [...(data.vibes?.images ?? []), ''])}
              className="flex items-center justify-center gap-2 text-sm text-gray-600 hover:text-[#513012] hover:bg-gray-50 px-3 py-2 rounded-lg transition mt-3 w-full sm:w-auto"
            >
              <Plus className="w-4 h-4" /> Add Image Slot
            </button>
          </div>
        </div>
      </section>

      {/* ── FEATURES SECTION ── */}
      <section className="bg-white border border-gray-200 rounded-xl p-4 sm:p-6">
        <h2 className="font-semibold text-lg sm:text-xl mb-4 text-gray-800">Features</h2>
        
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {(data.features ?? []).map((feature: any, idx: number) => (
            <div key={idx} className="border border-gray-200 rounded-xl p-4 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-sm font-semibold text-gray-600">Feature #{idx + 1}</span>
                <button
                  onClick={() => {
                    const arr = data.features.filter((_: any, i: number) => i !== idx);
                    updatePath(['features'], arr);
                  }}
                  className="p-1.5 text-red-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
              
              {/* Title */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1.5">Title</label>
                <input
                  className="w-full border rounded-lg px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#513012] focus:border-transparent"
                  value={feature.title ?? ''}
                  onChange={e => {
                    const arr = [...data.features];
                    arr[idx] = { ...arr[idx], title: e.target.value };
                    updatePath(['features'], arr);
                  }}
                  placeholder="Enter feature title"
                />
              </div>
              
              {/* Description */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1.5">Description</label>
                <ReactQuill
                  value={feature.description ?? ''}
                  onChange={(val) => {
                    const arr = [...data.features];
                    arr[idx] = { ...arr[idx], description: val };
                    updatePath(['features'], arr);
                  }}
                  theme="snow"
                  className="rounded-lg bg-white"
                  placeholder="Enter feature description..."
                  modules={{
                    toolbar: [
                      ['bold', 'italic', 'underline'],
                      [{ 'list': 'ordered'}, { 'list': 'bullet' }],
                      ['clean']
                    ]
                  }}
                />
              </div>
              
              {/* Feature Image */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1.5">Feature Image (optional)</label>
                <div className="flex flex-col sm:flex-row items-start gap-4">
                  {feature.image && (
                    <div className="relative w-20 h-20 rounded-lg overflow-hidden border border-gray-300 shrink-0">
                      <Image 
                        src={feature.image} 
                        alt={feature.title || 'Feature image'}
                        fill
                        className="object-cover"
                        sizes="80px"
                      />
                    </div>
                  )}
                  <label className="cursor-pointer flex items-center gap-2 text-sm bg-gray-100 hover:bg-gray-200 text-gray-700 px-4 py-2.5 rounded-lg transition">
                    {uploading === `features-${idx}` ? <Loader2 className="w-4 h-4 animate-spin" /> : <Upload className="w-4 h-4" />}
                    {uploading === `features-${idx}` ? 'Uploading...' : 'Choose File'}
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => handleImageUpload('features', idx, e)}
                      disabled={uploading !== null}
                    />
                  </label>
                </div>
                {feature.image && (
                  <p className="text-xs text-gray-500 mt-2 truncate max-w-full">{feature.image}</p>
                )}
              </div>
            </div>
          ))}
        </div>
        
        <button
          onClick={() => updatePath(['features'], [...(data.features ?? []), { title: '', description: '', image: '' }])}
          className="flex items-center justify-center gap-2 text-sm text-gray-600 border border-dashed border-gray-300 hover:border-[#513012] hover:text-[#513012] hover:bg-gray-50 px-4 py-3 rounded-lg transition w-full mt-4"
        >
          <Plus className="w-4 h-4" /> Add Feature
        </button>
      </section>

      {/* ── SAVE BUTTON (Bottom) ── */}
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