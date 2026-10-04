'use client';

import { useState, useEffect, useRef, useCallback } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from '@/components/ui/table';
import { toast } from 'sonner';
import { Plus, Pencil, Trash2, Image as ImageIcon, RefreshCw, ScanLine, UtensilsCrossed, X, Search, ChevronLeft, ChevronRight, Loader2, Building2, ChevronDown, ChevronUp, ListChecks, QrCode } from 'lucide-react';
import MenuModal from '@/components/restaurant-admin/MenuModal';
import { apiFetch } from '@/lib/api';
import { Badge } from '@/components/ui/badge';
import { useRequirePermission } from '@/hooks/usePermission';
import Image from 'next/image';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import SubscriptionGuard from '@/components/restaurant-admin/SubscriptionGuard';
import { useAuth } from '@/context/AuthContext';
import { Skeleton } from '@/components/ui/skeleton'
import BulkMenuOcrModal from '@/components/restaurant-admin/BulkMenuOcrModal';
import BranchAvailabilityModal from '@/components/restaurant-admin/BranchAvailabilityModal';
import { planSupportsBranches } from '@/lib/branches';
import MenuOptionsDialog from '@/components/restaurant-admin/MenuOptionsDialog';
import Swal from 'sweetalert2';
interface MenuItem {
  id: number;
  name: string;
  description?: string | null;
  price: string;
  price_with_vat?: string;
  category: number;
  category_name?: string;
  image?: string;
  status: boolean;
  is_veg?: boolean | null;
  option_groups?: { id: number }[];
}

interface Category {
  id: number;
  name: string;
  status: boolean;
  /** Category cover image (first photo), shown in the staff order builder. */
  photos?: { id: number; photo_url: string; alt?: string | null }[];
}

interface MenuPhoto {
  id: number;
  object_id: number;
  photo_url: string;
}

interface Restaurant {
  id: number;
  name: string;
  venue_type: 'restaurant' | 'hotel';
  table_count: number | null;
  room_count: number | null;
  parent: number | null;
}

const PAGE_SIZE = 10;

/**
 * Items with options derive their base price from the starred default option
 * (see the Options dialog). Inline edits still work: the backend mirrors a
 * base-price edit onto that option and re-derives the stored price, so both
 * surfaces stay in agreement.
 */
function itemHasOptions(item: MenuItem): boolean {
  return Array.isArray(item.option_groups) && item.option_groups.length > 0;
}

// Mobile Menu Card Component
function MenuMobileCard({ 
  item, 
  imageUrl, 
  categoryName, 
  editingPriceId, 
  editingPriceValue, 
  setEditingPriceId, 
  setEditingPriceValue, 
  handleInlinePriceSave, 
  savingPriceId, 
  handleToggleStatus, 
  togglingStatus, 
  handleEdit, 
  handleDelete, 
  branchesEnabled, 
  setAvailabilityModal,
  onManageOptions
}: any) {
  const [expanded, setExpanded] = useState(false);

  return (
    <div className="bg-white rounded-xl border border-gray-200 p-4 mb-3 shadow-sm hover:shadow-md transition-shadow">
      <div className="flex items-start gap-3">
        {/* Image */}
        <div className="shrink-0">
          {imageUrl ? (
            <Image
              src={imageUrl}
              alt={item.name}
              width={56}
              height={56}
              className="w-14 h-14 object-cover rounded-lg border border-gray-200"
            />
          ) : (
            <div className="w-14 h-14 rounded-lg bg-gray-100 flex items-center justify-center border border-gray-200">
              <ImageIcon className="w-6 h-6 text-gray-400" />
            </div>
          )}
        </div>

        {/* Info */}
        <div className="flex-1 min-w-0">
          <div className="flex items-start justify-between gap-2">
            <div className="flex-1 min-w-0">
              <h3 className="font-semibold text-sm text-gray-900 truncate">
                {item.is_veg !== undefined && item.is_veg !== null && (
                  <span
                    className="inline-flex items-center justify-center mr-1.5 align-middle"
                    style={{
                      width: 13, height: 13, borderRadius: 3,
                      border: `1.5px solid ${item.is_veg ? '#2e7d32' : '#b3261e'}`,
                    }}
                    title={item.is_veg ? 'Veg' : 'Non-veg'}
                  >
                    <span
                      style={{
                        width: 6, height: 6, borderRadius: '50%', display: 'block',
                        background: item.is_veg ? '#2e7d32' : '#b3261e',
                      }}
                    />
                  </span>
                )}
                {item.name}
              </h3>
              <p className="text-xs text-gray-500 truncate">{categoryName || 'Uncategorized'}</p>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              {/* Status Toggle */}
              <button
                onClick={() => handleToggleStatus(item)}
                disabled={togglingStatus === item.id}
                className={`relative w-9 h-5 rounded-full transition-colors shrink-0 ${
                  item.status ? 'bg-green-500' : 'bg-gray-300'
                } ${togglingStatus === item.id ? 'opacity-50' : ''}`}
                title={item.status ? 'Available' : 'Unavailable'}
              >
                <span className={`absolute top-0.5 left-0.5 w-4 h-4 rounded-full bg-white shadow transition-transform ${
                  item.status ? 'translate-x-4' : 'translate-x-0'
                }`} />
              </button>
              <button
                onClick={() => setExpanded(!expanded)}
                className="p-1 hover:bg-gray-100 rounded-lg transition"
              >
                {expanded ? <ChevronUp className="h-4 w-4 text-gray-400" /> : <ChevronDown className="h-4 w-4 text-gray-400" />}
              </button>
            </div>
          </div>

          {/* Price - Always visible */}
          <div className="mt-1">
            {editingPriceId === item.id ? (
              <div className="flex items-center gap-1">
                <span className="text-xs text-gray-400">Rs.</span>
                <input
                  autoFocus
                  type="text"
                  value={editingPriceValue}
                  onChange={e => setEditingPriceValue(e.target.value)}
                  onBlur={() => handleInlinePriceSave(item)}
                  onKeyDown={e => { 
                    if (e.key === 'Enter') handleInlinePriceSave(item); 
                    if (e.key === 'Escape') setEditingPriceId(null); 
                  }}
                  className="w-20 border border-[#513012] rounded-lg px-2 py-1 text-sm focus:outline-none focus:ring-2 focus:ring-[#513012]/20"
                  disabled={savingPriceId === item.id}
                />
              </div>
            ) : (
              <>
                <button
                  onClick={() => { setEditingPriceId(item.id); setEditingPriceValue(item.price); }}
                  className="text-sm font-bold text-[#513012] hover:text-[#3f250e] hover:underline cursor-pointer flex items-center gap-1"
                  title={itemHasOptions(item) ? 'Editing this also updates the starred default option' : 'Click to edit price'}
                >
                  Rs. {savingPriceId === item.id ? '...' : item.price}
                  <span className="text-[10px] text-gray-400 font-normal">(click to edit)</span>
                </button>
                {(item as any).price_with_vat && (
                  <span className="text-[10px] text-green-600 font-medium">
                    → Rs. {(item as any).price_with_vat} incl. VAT
                  </span>
                )}
              </>
            )}
          </div>

          {/* Description - Show when expanded */}
          {expanded && item.description && (
            <p className="text-xs text-gray-500 mt-2">{item.description}</p>
          )}
        </div>
      </div>

      {/* Actions - Always visible */}
      <div className="flex flex-wrap items-center gap-1.5 mt-3 pt-3 border-t border-gray-100">
        {branchesEnabled && (
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setAvailabilityModal({ menuId: item.id, menuName: item.name })}
            className="text-xs h-7 px-2.5"
            title="Branch availability"
          >
            <Building2 className="h-3.5 w-3.5 mr-1" />
            Branches
          </Button>
        )}
        <Button
          variant="ghost"
          size="sm"
          onClick={() => onManageOptions(item)}
          className="text-xs h-7 px-2.5"
        >
          <ListChecks className="h-3.5 w-3.5 mr-1" />
          Options
        </Button>
        <Button
          variant="ghost"
          size="sm"
          onClick={() => handleEdit(item)}
          className="text-xs h-7 px-2.5"
        >
          <Pencil className="h-3.5 w-3.5 mr-1" />
          Edit
        </Button>
        <Button
          variant="ghost"
          size="sm"
          onClick={() => handleDelete(item.id)}
          className="text-xs h-7 px-2.5 text-red-500 hover:text-red-700 hover:bg-red-50"
        >
          <Trash2 className="h-3.5 w-3.5 mr-1" />
          Delete
        </Button>
        <span className={`ml-auto text-[10px] font-medium px-2 py-0.5 rounded-full ${
          item.status ? 'bg-green-100 text-green-700' : 'bg-gray-100 text-gray-500'
        }`}>
          {item.status ? 'Active' : 'Inactive'}
        </span>
      </div>
    </div>
  );
}

export default function MenuPage() {
  const [menuItems, setMenuItems] = useState<MenuItem[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [menuPhotos, setMenuPhotos] = useState<Record<number, MenuPhoto>>({});
  const [loading, setLoading] = useState(true);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<MenuItem | null>(null);
  const [selectedCategoryId, setSelectedCategoryId] = useState<number | 'All'>('All');
  const [restaurantId, setRestaurantId] = useState<number | null>(null);
  const [previewImage, setPreviewImage] = useState<string | null>(null);
  const [isOcrModalOpen, setIsOcrModalOpen] = useState(false);
  const [isCategoryModalOpen, setIsCategoryModalOpen] = useState(false);
  const [newCategoryName, setNewCategoryName] = useState('');
  const [categoryStatus, setCategoryStatus] = useState(true);
  const [creatingCategory, setCreatingCategory] = useState(false);
  const [categoryCreateError, setCategoryCreateError] = useState('');
  const [searchInput, setSearchInput] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const searchDebounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const [currentPage, setCurrentPage] = useState(1);
  const [totalCount, setTotalCount] = useState(0);
  const [hasNext, setHasNext] = useState(false);
  const [hasPrevious, setHasPrevious] = useState(false);

  const totalPages = Math.max(1, Math.ceil(totalCount / PAGE_SIZE));
  const [togglingStatus, setTogglingStatus] = useState<number | null>(null);
  const [editingPriceId, setEditingPriceId] = useState<number | null>(null);
  const [editingPriceValue, setEditingPriceValue] = useState('');
  const [savingPriceId, setSavingPriceId] = useState<number | null>(null);

  const [restaurant, setRestaurant] = useState<Restaurant | null>(null);
  const [tableCountInput, setTableCountInput] = useState('');
  const [savingTableCount, setSavingTableCount] = useState(false);
  const [tableCountError, setTableCountError] = useState<string | null>(null);
  const [optionsDialog, setOptionsDialog] = useState<{ menuId: number; menuName: string; isVeg: boolean | null } | null>(null);
const [editingCategory, setEditingCategory] = useState<Category | null>(null);
const [isCategoryEditModalOpen, setIsCategoryEditModalOpen] = useState(false);
const [editCategoryName, setEditCategoryName] = useState('');
const [editCategoryStatus, setEditCategoryStatus] = useState(true);
// Category cover image (optional). Its file is uploaded after the category
// itself exists, because the photo API keys off the category's id.
const [categoryImageFile, setCategoryImageFile] = useState<File | null>(null);
const [categoryImagePreview, setCategoryImagePreview] = useState<string | null>(null);
const [editCategoryImageFile, setEditCategoryImageFile] = useState<File | null>(null);
const [editCategoryImagePreview, setEditCategoryImagePreview] = useState<string | null>(null);
const [editCategoryRemoveExisting, setEditCategoryRemoveExisting] = useState(false);
  const { profile } = useAuth();
  useRequirePermission(null);
  const isHotel = restaurant?.venue_type === 'hotel';
  const [branchesEnabled, setBranchesEnabled] = useState(false);
  const [availabilityModal, setAvailabilityModal] = useState<{ menuId: number; menuName: string; brandId: number } | null>(null);

  useEffect(() => {
    planSupportsBranches().then(setBranchesEnabled);
  }, []);
  const locationLabel = isHotel ? 'rooms' : 'tables';
  const locationLabelSingular = isHotel ? 'room' : 'table';
  const [savingVenueType, setSavingVenueType] = useState(false);
  const [venueTypeError, setVenueTypeError] = useState<string | null>(null);
  // Brand ID: brand owner's own restaurant, or branch's parent.
  const brandId = restaurant?.parent ?? profile?.restaurant ?? null;
  // Branch managers see brand items (read-only) alongside their branch items.
  const isBranchManager = !!restaurant?.parent;
  const isBrandItem = (item: MenuItem) => isBranchManager && restaurantId !== null && (item as any).restaurant !== restaurantId;

  useEffect(() => {
    if (profile?.restaurant) {
      setRestaurantId(profile.restaurant);
      fetchRestaurant(profile.restaurant);
    }
  }, [profile]);

 /**
  * Attach (or replace) a category's cover image. The category must already
  * exist — the photo API is keyed by `type=category` + the category id.
  */
 const uploadCategoryPhoto = async (categoryId: number, file: File, existingPhotoId?: number) => {
  const formData = new FormData();
  formData.append('type', 'category');
  formData.append('object_id', categoryId.toString());
  formData.append('photo', file);
  const res = existingPhotoId
    ? await apiFetch(`/api/v1/photo/${existingPhotoId}/`, { method: 'PUT', body: formData })
    : await apiFetch('/api/v1/photo/', { method: 'POST', body: formData });
  if (!res.ok) throw new Error('Category image upload failed');
 };

 const handleCreateCategory = async () => {
  if (!newCategoryName.trim() || !restaurantId) return;
  setCreatingCategory(true);
  setCategoryCreateError('');
  try {
    const res = await apiFetch('/api/v1/category/', {
      method: 'POST',
      body: JSON.stringify({
        restaurant: restaurantId,
        name: newCategoryName.trim(),
        status: categoryStatus,
      }),
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err?.detail || 'Failed to create category');
    }
    const created = await res.json().catch(() => null);
    // The image is optional and its upload must not lose the category, so a
    // failure here warns instead of throwing away the created row.
    if (created?.id && categoryImageFile) {
      try {
        await uploadCategoryPhoto(created.id, categoryImageFile);
      } catch {
        toast.error('Category created, but the image could not be uploaded');
      }
    }
    await fetchCategories();
    setNewCategoryName('');
    setCategoryStatus(true);
    setCategoryImageFile(null);
    setCategoryImagePreview(null);
    setIsCategoryModalOpen(false);
    toast.success('Category created successfully');
  } catch (err: any) {
    setCategoryCreateError(err.message || 'Something went wrong');
  } finally {
    setCreatingCategory(false);
  }
};
const handleDeleteCategory = async (categoryId: number) => {
  if (!confirm('Are you sure you want to delete this category? This will not delete menu items but they will become uncategorized.')) {
    return;
  }
  
  try {
    const res = await apiFetch(`/api/v1/category/${categoryId}/`, {
      method: 'DELETE',
    });
    
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err?.detail || 'Failed to delete category');
    }
    
    await fetchCategories();
    if (selectedCategoryId === categoryId) {
      setSelectedCategoryId('All');
    }
    toast.success('Category deleted successfully');
  } catch (err: any) {
    toast.error(err.message || 'Failed to delete category');
  }
};
const handleEditCategory = (category: Category) => {
  setEditingCategory(category);
  setEditCategoryName(category.name);
  setEditCategoryStatus(category.status);
  setEditCategoryImageFile(null);
  setEditCategoryImagePreview(category.photos?.[0]?.photo_url ?? null);
  setEditCategoryRemoveExisting(false);
  setIsCategoryEditModalOpen(true);
};

const handleUpdateCategory = async () => {
  if (!editingCategory || !editCategoryName.trim()) return;
  
  try {
    const res = await apiFetch(`/api/v1/category/${editingCategory.id}/`, {
      method: 'PATCH',
      body: JSON.stringify({
        name: editCategoryName.trim(),
        status: editCategoryStatus,
      }),
    });
    
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err?.detail || 'Failed to update category');
    }

    const existingPhotoId = editingCategory.photos?.[0]?.id;
    if (editCategoryRemoveExisting && existingPhotoId) {
      await apiFetch(`/api/v1/photo/${existingPhotoId}/`, { method: 'DELETE' }).catch(() => {});
    }
    if (editCategoryImageFile) {
      try {
        await uploadCategoryPhoto(editingCategory.id, editCategoryImageFile, existingPhotoId);
      } catch {
        toast.error('Category updated, but the image could not be uploaded');
      }
    }

    await fetchCategories();
    setIsCategoryEditModalOpen(false);
    setEditingCategory(null);
    setEditCategoryImageFile(null);
    setEditCategoryImagePreview(null);
    setEditCategoryRemoveExisting(false);
    toast.success('Category updated successfully');
  } catch (err: any) {
    toast.error(err.message || 'Failed to update category');
  }
};
  const fetchRestaurant = async (id: number) => {
    try {
      const res = await apiFetch(`/api/v1/restaurant/${id}/`);
      const data = await res.json();
      setRestaurant(data);
    } catch (err) {
      console.error('Failed to fetch restaurant details', err);
    }
  };

  useEffect(() => {
    if (searchDebounceRef.current) clearTimeout(searchDebounceRef.current);
    searchDebounceRef.current = setTimeout(() => {
      setSearchQuery(searchInput.trim());
    }, 400);
    return () => {
      if (searchDebounceRef.current) clearTimeout(searchDebounceRef.current);
    };
  }, [searchInput]);

  useEffect(() => {
    if (!restaurantId) return;
    setCurrentPage(1);
    fetchMenuItems(1, searchQuery, selectedCategoryId);
  }, [restaurantId, searchQuery, selectedCategoryId]);

  useEffect(() => {
    if (!restaurantId) return;
    fetchCategories();
    fetchMenuPhotos();
    fetchRestaurant(restaurantId);
  }, [restaurantId]);

  const fetchCategories = async () => {
    if (!restaurantId) return;
    try {
      const res = await apiFetch(`/api/v1/category/?restaurant=${restaurantId}`);
      const data = await res.json();
      let cats = Array.isArray(data) ? data : data.results || [];
      // Branch managers also need brand categories (for brand items display).
      if (isBranchManager && brandId && brandId !== restaurantId) {
        const brandRes = await apiFetch(`/api/v1/category/?restaurant=${brandId}`);
        if (brandRes.ok) {
          const brandData = await brandRes.json();
          const brandCats = Array.isArray(brandData) ? brandData : brandData.results || [];
          cats = [...brandCats, ...cats];
        }
      }
      setCategories(cats);
    } catch (err) { console.error(err); }
  };

  const fetchMenuItems = useCallback(async (
    page: number = 1,
    search: string = '',
    categoryId: number | 'All' = 'All',
  ) => {
    if (!restaurantId) return;
    setLoading(true);
    try {
      const params = new URLSearchParams();
      params.set('page', String(page));
      params.set('page_size', String(PAGE_SIZE));
      if (categoryId !== 'All') params.set('category', String(categoryId));

      let url: string;

    if (search) {
      // Search mode — use search endpoint with restaurant filter
      params.set('q', search);
      params.set('restaurant', String(restaurantId));
      url = `/api/v1/menu/search/?${params.toString()}`;
    } else {
      // Normal listing — backend scope filter handles brand+branch items.
      // Only pass restaurant param for brand owners (not branch managers)
      // so branch managers see both brand and branch items.
      if (!isBranchManager) {
        params.set('restaurant', String(restaurantId));
      }
      url = `/api/v1/menu/?${params.toString()}`;
    }

      const res = await apiFetch(url);
      const data = await res.json();

      if (Array.isArray(data)) {
        setMenuItems(data);
        setTotalCount(data.length);
        setHasNext(false);
        setHasPrevious(false);
      } else {
        setMenuItems(data.results || []);
        setTotalCount(data.count ?? (data.results || []).length);
        setHasNext(Boolean(data.next));
        setHasPrevious(Boolean(data.previous));
      }
      setCurrentPage(page);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  }, [restaurantId]);

  const fetchMenuPhotos = async () => {
    if (!restaurantId) return;
    try {
      const photoMap: Record<number, MenuPhoto> = {};
      let url: string | null = `/api/v1/menu/?restaurant=${restaurantId}&page_size=100`;
      
      while (url) {
        const res = await apiFetch(url);
        const data = await res.json();
        const items = data.results ?? [];
        
        items.forEach((item: any) => {
          const photo = item.photos?.[0];
          if (photo?.photo_url) {
            photoMap[item.id] = {
              id: photo.id,
              object_id: item.id,
              photo_url: photo.photo_url,
            };
          }
        });

        if (data.next) {
          try {
            const nextUrl = new URL(data.next);
            url = nextUrl.pathname + nextUrl.search;
          } catch {
            url = data.next;
          }
        } else {
          url = null;
        }
      }

      setMenuPhotos(photoMap);
    } catch (err) {
      console.error('Failed to fetch menu photos', err);
    }
  };

  const fetchAll = async () => {
    if (!restaurantId) return;
    setLoading(true);
    try {
      await Promise.all([
        fetchCategories(),
        fetchMenuItems(currentPage, searchQuery, selectedCategoryId),
        fetchMenuPhotos(),
        fetchRestaurant(restaurantId),
      ]);
    } catch (err) {
      console.error('fetchAll error:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleSaveTableCount = async () => {
    if (!restaurantId) return;
    const count = parseInt(tableCountInput, 10);
    if (!count || count < 1) {
      setTableCountError(`Please enter a valid number of ${locationLabel} (minimum 1).`);
      return;
    }
    const field = isHotel ? 'room_count' : 'table_count';
    setSavingTableCount(true);
    setTableCountError(null);
    try {
      const res = await apiFetch(`/api/v1/restaurant/${restaurantId}/`, {
        method: 'PATCH',
        body: JSON.stringify({ [field]: count }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        const fieldError = err?.errors?.[field]?.[0]
          || err?.errors?.non_field_errors?.[0]
          || err?.detail
          || `Failed to update ${locationLabelSingular} count`;
        throw new Error(fieldError);
      }
      await fetchRestaurant(restaurantId);
      setTableCountInput('');
    } catch (err: any) {
      setTableCountError(err.message || 'Something went wrong');
    } finally {
      setSavingTableCount(false);
    }
  };

  const handleSetVenueType = async (type: 'restaurant' | 'hotel') => {
    if (!restaurantId) return;
    setSavingVenueType(true);
    setVenueTypeError(null);
    try {
      const res = await apiFetch(`/api/v1/restaurant/${restaurantId}/`, {
        method: 'PATCH',
        body: JSON.stringify({ venue_type: type }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err?.detail || err?.errors?.venue_type?.[0] || 'Failed to set venue type');
      }
      await fetchRestaurant(restaurantId);
    } catch (err: any) {
      setVenueTypeError(err.message || 'Something went wrong');
    } finally {
      setSavingVenueType(false);
    }
  };

  const handleMenuSubmit = async (payload: any, selectedFile: File | null) => {
    if (!restaurantId) return;
    const isEditing = !!editingItem;
    const url = isEditing ? `/api/v1/menu/${editingItem!.id}/` : `/api/v1/menu/`;

    const res = await apiFetch(url, {
      method: isEditing ? 'PATCH' : 'POST',
      body: JSON.stringify(payload),
    });

    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err?.detail || 'Failed to save menu item');
    }

    const menuData = await res.json();
    const menuId: number = isEditing ? editingItem!.id : menuData.id;
    const existingPhoto = menuPhotos[menuId];

    if (selectedFile && menuId) {
      const formData = new FormData();
      formData.append('type', 'menu');
      formData.append('object_id', menuId.toString());
      formData.append('photo', selectedFile);

      if (existingPhoto) {
        await apiFetch(`/api/v1/photo/${existingPhoto.id}/`, {
          method: 'PUT',
          body: formData,
        }).catch(console.error);
      } else {
        await apiFetch('/api/v1/photo/', {
          method: 'POST',
          body: formData,
        }).catch(console.error);
      }
    }

    // Web-picked image (from the image-search row): download it server-side
    // and store as a real Photo, replacing the menu's existing photo if any.
    const webImageUrl = payload.web_image_url as string | undefined;
    if (webImageUrl && menuId) {
      await apiFetch('/api/v1/photo/from-url/', {
        method: 'POST',
        body: JSON.stringify({
          type: 'menu',
          object_id: menuId,
          url: webImageUrl,
          ...(existingPhoto ? { photo_id: existingPhoto.id } : {}),
        }),
      }).catch(console.error);
    }

    // Direct pasted image URL (the "Paste direct image URL" box). The backend
    // Menu serializer has no `image` field, so the bare URL used to be silently
    // dropped. Attach it exactly like a web-picked image: download server-side
    // into a real Photo (replacing the menu's current photo when editing).
    // Skipped when the URL is unchanged from the already-attached photo
    // (the save-edit-without-touching-the-image case).
    const directImageUrl = payload.image as string | undefined;
    const attachedImageUrl = existingPhoto?.photo_url || (editingItem as any)?.image;
    const isDirectUrl =
      typeof directImageUrl === 'string' &&
      /^https?:\/\//i.test(directImageUrl.trim()) &&
      directImageUrl !== attachedImageUrl &&
      !payload.copy_photos_from; // "similar photos" already copies via the backend
    if (isDirectUrl && menuId) {
      await apiFetch('/api/v1/photo/from-url/', {
        method: 'POST',
        body: JSON.stringify({
          type: 'menu',
          object_id: menuId,
          url: directImageUrl,
          ...(existingPhoto ? { photo_id: existingPhoto.id } : {}),
        }),
      }).catch(console.error);
    }

    await fetchAll();
    setIsModalOpen(false);
    setEditingItem(null);
  };

  const handleEdit = (item: MenuItem) => {
    const photo = menuPhotos[item.id];
    setEditingItem({
      ...item,
      image: photo?.photo_url || item.image || '',
    });
    setIsModalOpen(true);
  };

  const handleToggleStatus = async (item: MenuItem) => {
    setTogglingStatus(item.id);
    try {
      const res = await apiFetch(`/api/v1/menu/${item.id}/`, {
        method: 'PATCH',
        body: JSON.stringify({ status: !item.status }),
      });
      if (res.ok) {
        setMenuItems(prev => prev.map(m => m.id === item.id ? { ...m, status: !m.status } : m));
      }
    } catch { /* ignore */ }
    finally { setTogglingStatus(null); }
  };

  const handleInlinePriceSave = async (item: MenuItem) => {
    const newPrice = editingPriceValue.trim();
    if (!newPrice || newPrice === item.price) { setEditingPriceId(null); return; }
    setSavingPriceId(item.id);
    try {
      const res = await apiFetch(`/api/v1/menu/${item.id}/`, {
        method: 'PATCH',
        body: JSON.stringify({ price: newPrice }),
      });
      if (res.ok) {
        // Use the server's recalculated values so the VAT-inclusive line (and
        // anything else derived from the price) stays in step with the base
        // price instead of holding the pre-edit amount until a refetch.
        const updated = await res.json().catch(() => null);
        setMenuItems(prev => prev.map(m => m.id === item.id ? {
          ...m,
          price: updated?.price ?? newPrice,
          price_with_vat: updated?.price_with_vat ?? m.price_with_vat,
        } : m));
      } else {
        // e.g. the new price can't be mirrored onto the item's default options.
        const err = await res.json().catch(() => ({}));
        toast.error(err.price?.[0] || err.detail || 'Could not update price');
      }
    } catch { /* ignore */ }
    finally { setSavingPriceId(null); setEditingPriceId(null); }
  };

const handleDelete = async (id: number) => {
  const result = await Swal.fire({
    title: 'Are you sure?',
    text: 'This menu item will be permanently deleted. This action cannot be undone.',
    icon: 'warning',
    showCancelButton: true,
    confirmButtonText: 'Yes, Delete',
    cancelButtonText: 'Cancel',
    confirmButtonColor: '#dc2626',
    cancelButtonColor: '#9a7458',
    reverseButtons: true,
    customClass: {
      popup: 'rounded-2xl',
      confirmButton: 'rounded-xl font-semibold',
      cancelButton: 'rounded-xl font-semibold',
    },
  });

  if (!result.isConfirmed) return;

  try {
    await apiFetch(`/api/v1/menu/${id}/`, { method: 'DELETE' });
    const isLastItemOnPage = menuItems.length === 1 && currentPage > 1;
    const targetPage = isLastItemOnPage ? currentPage - 1 : currentPage;
    await fetchMenuItems(targetPage, searchQuery, selectedCategoryId);
    await fetchMenuPhotos();

    Swal.fire({
      title: 'Deleted!',
      text: 'Menu item has been deleted successfully.',
      icon: 'success',
      timer: 2000,
      showConfirmButton: false,
      customClass: { popup: 'rounded-2xl' },
    });
  } catch {
    Swal.fire({
      title: 'Failed!',
      text: 'Could not delete menu item. Please try again.',
      icon: 'error',
      confirmButtonColor: '#513012',
      customClass: {
        popup: 'rounded-2xl',
        confirmButton: 'rounded-xl font-semibold',
      },
    });
  }
};
  const filteredItems = menuItems;

  const goToPage = (page: number) => {
    if (page < 1 || page > totalPages || page === currentPage) return;
    fetchMenuItems(page, searchQuery, selectedCategoryId);
  };

  const [dineLocationCount, setDineLocationCount] = useState<number | null>(null);

  // Fetch DineLocation count as a safety net — table_count may lag behind
  // when tables are added via the QR page before the backend syncs.
  useEffect(() => {
    if (!restaurantId) return;
    apiFetch('/api/v1/dine-locations/?page_size=1')
      .then((r) => r.json())
      .then((data) => {
        const total = typeof data?.count === 'number' ? data.count : (Array.isArray(data) ? data.length : 0);
        setDineLocationCount(total);
      })
      .catch(() => {});
  }, [restaurantId]);

  const hasNoLocations = restaurant && (
    isHotel
      ? (!restaurant.room_count || restaurant.room_count < 1) && (dineLocationCount === null || dineLocationCount < 1)
      : (!restaurant.table_count || restaurant.table_count < 1) && (dineLocationCount === null || dineLocationCount < 1)
  );

  if (!loading && hasNoLocations) {
    return (
      <div className="px-4 sm:px-6 lg:px-8 py-6">
        <div className="mb-6">
          <h2 className="text-3xl font-bold ">Menu Management</h2>
          <p className="text-gray-600 mt-1">Manage your restaurant menu items and categories</p>
        </div>

        <Card className="max-w-lg mx-auto mt-16 border-2 border-dashed border-secondary/30">
          <CardContent className="flex flex-col items-center text-center py-12 gap-6">
            <div className="bg-secondary/10 rounded-full p-5">
              <UtensilsCrossed className="w-10 h-10 text-secondary" />
            </div>

            {!restaurant?.venue_type ? null : (
              <div className="w-full">
                <Label className="text-left block text-sm font-medium mb-2">
                  What type of venue do you run?
                </Label>
                <div className="grid grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={() => handleSetVenueType('restaurant')}
                    disabled={savingVenueType}
                    className={`flex flex-col items-center gap-1.5 py-4 px-3 rounded-xl border-2 transition-all ${
                      !isHotel
                        ? 'border-secondary bg-secondary/5'
                        : 'border-gray-200 hover:border-secondary/40'
                    }`}
                  >
                    <span className="text-2xl">🍽️</span>
                    <span className="text-sm font-semibold text-secondary">Restaurant</span>
                    <span className="text-[11px] text-gray-500">Tables</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleSetVenueType('hotel')}
                    disabled={savingVenueType}
                    className={`flex flex-col items-center gap-1.5 py-4 px-3 rounded-xl border-2 transition-all ${
                      isHotel
                        ? 'border-secondary bg-secondary/5'
                        : 'border-gray-200 hover:border-secondary/40'
                    }`}
                  >
                    <span className="text-2xl">🏨</span>
                    <span className="text-sm font-semibold text-secondary">Hotel</span>
                    <span className="text-[11px] text-gray-500">Rooms</span>
                  </button>
                </div>
                {savingVenueType && (
                  <p className="text-xs text-secondary mt-2">Saving…</p>
                )}
                {venueTypeError && (
                  <p className="text-sm text-red-600 bg-red-50 border border-red-200 rounded p-2 text-left mt-2">
                    {venueTypeError}
                  </p>
                )}
              </div>
            )}

            <div>
              <h3 className="text-xl font-bold text-secondary mb-2">
                Set Up {isHotel ? 'Rooms' : 'Tables'} First
              </h3>
              <p className="text-secondary text-sm leading-relaxed">
                {isHotel
                  ? 'You need to add rooms to your hotel before managing menu items. Rooms let guests choose their location while ordering.'
                  : 'You need to add tables to your restaurant before managing menu items. Tables let customers choose their seat while ordering.'}
              </p>
            </div>

            {/* Tables/rooms are managed in ONE place: the QR Menu Codes page.
                That page owns named DineLocation rows (and keeps table_count in
                sync), so we no longer ask for a raw count here. */}
            <div className="w-full space-y-3">
              <p className="text-sm text-secondary leading-relaxed">
                {isHotel
                  ? 'Add your rooms on the QR Menu Codes page — it is the single place where rooms and their QR codes are created and managed.'
                  : 'Add your tables on the QR Menu Codes page — it is the single place where tables and their QR codes are created and managed.'}
              </p>
              <a
                href="/restaurant-admin/menu/qr"
                className="inline-flex items-center justify-center gap-2 w-full px-4 py-2.5 rounded-lg font-semibold text-white bg-secondary hover:bg-[#3d2209] transition-colors"
              >
                <QrCode className="w-4 h-4" />
                Manage {isHotel ? 'Rooms' : 'Tables'} &amp; QR Codes
              </a>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <>
    <SubscriptionGuard>
<div className="px-3 sm:px-4 md:px-6 lg:px-8 py-4 sm:py-6 space-y-4 sm:space-y-6">
         <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
  <div>
    <h2 className="text-xl sm:text-2xl md:text-3xl font-bold">Menu Management</h2>
    <p className="text-gray-600 mt-1 text-sm">
  Manage your restaurant menu items and categories
  {isHotel
    ? (restaurant?.room_count ? (
        <span className="ml-2 inline-flex items-center gap-1 text-xs bg-green-100 text-green-700 px-2 py-0.5 rounded-full font-medium">
          <UtensilsCrossed className="w-3 h-3" />
          {restaurant.room_count} rooms
        </span>
      ) : null)
    : (restaurant?.table_count ? (
        <span className="ml-2 inline-flex items-center gap-1 text-xs bg-green-100 text-green-700 px-2 py-0.5 rounded-full font-medium">
          <UtensilsCrossed className="w-3 h-3" />
          {restaurant.table_count} tables
        </span>
      ) : null)}
</p>
  </div>

  <div className="flex flex-wrap gap-2">
    <Button onClick={fetchAll} variant="outline" size="sm">
      <RefreshCw className="h-4 w-4 sm:mr-2" />
      <span className="hidden sm:inline">Refresh</span>
    </Button>
    <Button
      onClick={() => { setNewCategoryName(''); setCategoryCreateError(''); setCategoryImageFile(null); setCategoryImagePreview(null); setIsCategoryModalOpen(true); }}
      variant="outline"
      size="sm"
    >
      <Plus className="h-4 w-4 sm:mr-2" />
      <span className="hidden sm:inline">Add Category</span>
      <span className="sm:hidden">Category</span>
    </Button>
    <Button
      onClick={() => { setEditingItem(null); setIsModalOpen(true); }}
      className="bg-secondary hover:bg-[#3d2209]"
      size="sm"
    >
      <Plus className="h-4 w-4 sm:mr-2" />
      <span className="hidden sm:inline">Add New Item</span>
      <span className="sm:hidden">Add Item</span>
    </Button>
    <Button onClick={() => setIsOcrModalOpen(true)} variant="outline" size="sm">
      <ScanLine className="h-4 w-4 sm:mr-2" />
      <span className="hidden sm:inline">Scan Paper Menu</span>
      <span className="sm:hidden">Scan</span>
    </Button>
  </div>
</div>
        {/* Search */}
        <div className="relative max-w-sm">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
          <Input
            type="text"
            placeholder="Search menu items..."
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            className="pl-9 pr-8"
          />
          {searchInput && (
            <button
              onClick={() => setSearchInput('')}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
              aria-label="Clear search"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>

<div className="flex gap-2 overflow-x-auto pb-2 scrollbar-hide" style={{ scrollbarWidth: 'none', msOverflowStyle: 'none' }}>
  <Button
    variant={selectedCategoryId === 'All' ? 'default' : 'outline'}
    onClick={() => setSelectedCategoryId('All')}
    className="shrink-0"
    size="sm"
  >
    All
  </Button>
  {categories.map((cat) => (
    <div key={cat.id} className="flex items-center gap-0.5 shrink-0 group">
      <Button
        variant={selectedCategoryId === cat.id ? 'default' : 'outline'}
        onClick={() => setSelectedCategoryId(cat.id)}
        size="sm"
        className="rounded-r-none"
      >
        {cat.name}
      </Button>
     
    </div>
  ))}
</div>        <Card className="shadow-sm hover:shadow-md transition-shadow">
          <CardHeader className="px-4 sm:px-6 pt-4 sm:pt-6 pb-2">
            <CardTitle className="text-sm sm:text-base">
              Menu Items ({totalCount})
              {searchQuery ? (
                <span className="ml-2 text-sm font-normal text-gray-500">
                  — results for &quot;{searchQuery}&quot;
                </span>
              ) : null}
            </CardTitle>
          </CardHeader>
          <CardContent className="px-2 sm:px-6 pb-4 sm:pb-6">
           {loading ? (
  <div className="space-y-4">
    {/* Desktop Table Skeleton */}
    <div className="hidden md:block">
      <div className="flex items-center gap-4 pb-4 border-b">
        {[...Array(6)].map((_, i) => (
          <Skeleton key={i} className="h-5 w-20 bg-gray-200" />
        ))}
      </div>
      {[...Array(5)].map((_, i) => (
        <div key={i} className="flex items-center gap-4 py-3 border-b border-gray-100">
          <Skeleton className="h-12 w-12 rounded bg-gray-200" />
          <Skeleton className="h-4 w-32 bg-gray-200" />
          <Skeleton className="h-4 w-24 bg-gray-200" />
          <Skeleton className="h-4 w-20 bg-gray-200" />
          <Skeleton className="h-6 w-16 bg-gray-200" />
          <div className="flex gap-2 ml-auto">
            <Skeleton className="h-8 w-8 rounded bg-gray-200" />
            <Skeleton className="h-8 w-8 rounded bg-gray-200" />
          </div>
        </div>
      ))}
    </div>

    {/* Mobile Card Skeleton */}
    <div className="md:hidden space-y-3">
      {[...Array(4)].map((_, i) => (
        <div key={i} className="bg-white rounded-xl border border-gray-200 p-4">
          <div className="flex items-start gap-3">
            <Skeleton className="w-14 h-14 rounded-lg bg-gray-200" />
            <div className="flex-1 space-y-2">
              <Skeleton className="h-4 w-32 bg-gray-200" />
              <Skeleton className="h-3 w-24 bg-gray-200" />
              <Skeleton className="h-4 w-20 bg-gray-200" />
            </div>
          </div>
          <div className="flex gap-2 mt-3 pt-3 border-t border-gray-100">
            <Skeleton className="h-7 w-16 bg-gray-200" />
            <Skeleton className="h-7 w-16 bg-gray-200" />
            <Skeleton className="h-7 w-16 bg-gray-200" />
          </div>
        </div>
      ))}
    </div>

    <div className="flex items-center justify-between mt-4 pt-4 border-t">
      <Skeleton className="h-4 w-40 bg-gray-200" />
      <div className="flex gap-2">
        <Skeleton className="h-8 w-20 bg-gray-200" />
        <Skeleton className="h-8 w-20 bg-gray-200" />
      </div>
    </div>
  </div>
) : filteredItems.length === 0 ? (
              <p className="text-center py-8 sm:py-12 text-gray-500 text-sm">
                {searchQuery ? `No menu items match "${searchQuery}".` : 'No menu items yet.'}
              </p>
            ) : (
              <>
                {/* Desktop Table View */}
                <div className="hidden md:block overflow-x-auto">
                <Table className="min-w-[640px]">
                  <TableHeader>
                    <TableRow>
                      <TableHead className="text-xs">Image</TableHead>
                      <TableHead className="text-xs">Name</TableHead>
                      <TableHead className="text-xs">Category</TableHead>
                      <TableHead className="text-xs">Price</TableHead>
                      <TableHead className="text-xs">Status</TableHead>
                      <TableHead className="text-right text-xs">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filteredItems.map((item) => {
                      const imageUrl = menuPhotos[item.id]?.photo_url || item.image;
                      return (
                        <TableRow key={item.id}>
                          <TableCell>
                            {imageUrl ? (
                              <Image
                                src={imageUrl}
                                alt={item.name}
                                width={48}
                                height={48}
                                className="w-12 h-12 object-cover rounded border cursor-pointer hover:opacity-80 transition"
                                onClick={() => setPreviewImage(imageUrl)}
                              />
                            ) : (
                              <ImageIcon className="w-8 h-8 text-secondary" />
                            )}
                          </TableCell>
                          <TableCell className="font-medium">
                            {item.is_veg !== undefined && item.is_veg !== null && (
                              <span
                                className="inline-flex items-center justify-center mr-1.5 align-middle"
                                style={{
                                  width: 13, height: 13, borderRadius: 3,
                                  border: `1.5px solid ${item.is_veg ? '#2e7d32' : '#b3261e'}`,
                                }}
                                title={item.is_veg ? 'Veg' : 'Non-veg'}
                              >
                                <span
                                  style={{
                                    width: 6, height: 6, borderRadius: '50%', display: 'block',
                                    background: item.is_veg ? '#2e7d32' : '#b3261e',
                                  }}
                                />
                              </span>
                            )}
                            {item.name}
                            {isBrandItem(item) && (
                              <span className="ml-1.5 inline-flex items-center px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider bg-blue-100 text-blue-700 rounded-full">
                                Brand
                              </span>
                            )}
                          </TableCell>
                          <TableCell>
                            {item.category_name
                              || categories.find((c) => c.id === item.category)?.name
                              || '-'}
                          </TableCell>
                          <TableCell>
                            {editingPriceId === item.id ? (
                              <div className="flex items-center gap-1">
                                <span className="text-xs text-gray-400">Rs.</span>
                                <input
                                  autoFocus
                                  type="text"
                                  value={editingPriceValue}
                                  onChange={e => setEditingPriceValue(e.target.value)}
                                  onBlur={() => handleInlinePriceSave(item)}
                                  onKeyDown={e => { if (e.key === 'Enter') handleInlinePriceSave(item); if (e.key === 'Escape') setEditingPriceId(null); }}
                                  className="w-20 border border-secondary rounded px-2 py-1 text-sm focus:outline-none focus:ring-1 focus:ring-secondary"
                                  disabled={savingPriceId === item.id}
                                />
                              </div>
                            ) : (
                              <>
                                <button
                                  onClick={() => { setEditingPriceId(item.id); setEditingPriceValue(item.price); }}
                                  className={`text-sm cursor-pointer ${isBrandItem(item) ? 'text-gray-400 cursor-not-allowed' : 'hover:text-secondary hover:underline'}`}
                                  title={isBrandItem(item) ? 'Brand item — cannot edit' : itemHasOptions(item) ? 'Editing this also updates the starred default option' : 'Click to edit price'}
                                  disabled={isBrandItem(item)}
                                >
                                  Rs. {savingPriceId === item.id ? '...' : item.price}
                                  <span className="text-[10px] text-gray-400 font-normal">(edit)</span>
                                </button>
                                {itemHasOptions(item) && !isBrandItem(item) && (
                                  <span className="block text-[10px] text-gray-400">base = default option</span>
                                )}
                              </>
                            )}
                          </TableCell>
                          <TableCell>
                            <button
                              onClick={() => handleToggleStatus(item)}
                              disabled={togglingStatus === item.id || isBrandItem(item)}
                              className={`relative w-11 h-6 rounded-full transition-colors ${
                                item.status ? 'bg-green-500' : 'bg-gray-300'
                              } ${togglingStatus === item.id || isBrandItem(item) ? 'opacity-50 cursor-not-allowed' : ''}`}
                              title={isBrandItem(item) ? 'Brand item — cannot toggle' : item.status ? 'Click to mark unavailable' : 'Click to mark available'}
                            >
                              <span className={`absolute top-0.5 left-0.5 w-5 h-5 rounded-full bg-white shadow transition-transform ${
                                item.status ? 'translate-x-5' : 'translate-x-0'
                              }`} />
                            </button>
                          </TableCell>
                          <TableCell className="text-right">
                            {branchesEnabled && (
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => brandId && setAvailabilityModal({ menuId: item.id, menuName: item.name, brandId })}
                                title="Branch availability"
                                className="h-8 w-8 p-0"
                              >
                                <Building2 className="h-4 w-4 text-primary/60" />
                              </Button>
                            )}
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => setOptionsDialog({ menuId: item.id, menuName: item.name, isVeg: item.is_veg ?? null })}
                              title="Veg badge & variants"
                            >
                              <ListChecks className="h-4 w-4" />
                            </Button>
                            {!isBrandItem(item) && (
                              <Button variant="ghost" size="sm" onClick={() => handleEdit(item)}>
                                <Pencil className="h-4 w-4" />
                              </Button>
                            )}
                            {!isBrandItem(item) && (
                              <Button variant="ghost" size="sm" onClick={() => handleDelete(item.id)}>
                                <Trash2 className="h-4 w-4 text-red-500" />
                              </Button>
                            )}
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
                </div>

                {/* Mobile Card View */}
                <div className="md:hidden">
                  {filteredItems.map((item) => {
                    const imageUrl = menuPhotos[item.id]?.photo_url || item.image;
                    const categoryName = item.category_name
                      || categories.find((c) => c.id === item.category)?.name
                      || '-';
                    return (
                      <MenuMobileCard
                        key={item.id}
                        item={item}
                        imageUrl={imageUrl}
                        categoryName={categoryName}
                        editingPriceId={editingPriceId}
                        editingPriceValue={editingPriceValue}
                        setEditingPriceId={setEditingPriceId}
                        setEditingPriceValue={setEditingPriceValue}
                        handleInlinePriceSave={handleInlinePriceSave}
                        savingPriceId={savingPriceId}
                        handleToggleStatus={handleToggleStatus}
                        togglingStatus={togglingStatus}
                        handleEdit={handleEdit}
                        handleDelete={handleDelete}
                        branchesEnabled={branchesEnabled}
                        setAvailabilityModal={setAvailabilityModal}
                        onManageOptions={(item: MenuItem) =>
                          setOptionsDialog({ menuId: item.id, menuName: item.name, isVeg: item.is_veg ?? null })
                        }
                      />
                    );
                  })}
                </div>

                {/* Pagination */}
                <div className="flex flex-col sm:flex-row items-center justify-between gap-3 mt-4 pt-4 border-t">
                  <p className="text-xs text-gray-500 order-2 sm:order-1">
                    <span className="hidden sm:inline">Page </span>{currentPage}/{totalPages}
                    <span className="hidden sm:inline"> &middot; {totalCount} total item{totalCount === 1 ? '' : 's'}</span>
                  </p>
                  <div className="flex items-center gap-1.5 order-1 sm:order-2">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => goToPage(currentPage - 1)}
                      disabled={!hasPrevious || currentPage <= 1}
                      className="h-8 px-2.5 text-xs"
                    >
                      <ChevronLeft className="h-3.5 w-3.5" />
                      <span className="hidden xs:inline ml-0.5">Prev</span>
                    </Button>
                    <div className="flex items-center gap-0.5">
                      {[...Array(Math.min(5, totalPages))].map((_, i) => {
                        let pageNum;
                        if (totalPages <= 5) {
                          pageNum = i + 1;
                        } else if (currentPage <= 3) {
                          pageNum = i + 1;
                          if (i === 4) pageNum = totalPages;
                        } else if (currentPage >= totalPages - 2) {
                          pageNum = totalPages - 4 + i;
                        } else {
                          pageNum = currentPage - 2 + i;
                        }
                        
                        if (i === 3 && totalPages > 5 && currentPage <= 3) {
                          return <span key="ellipsis1" className="px-1 text-xs text-gray-400">…</span>;
                        }
                        if (i === 1 && totalPages > 5 && currentPage >= totalPages - 2) {
                          return <span key="ellipsis2" className="px-1 text-xs text-gray-400">…</span>;
                        }
                        if (i === 2 && totalPages > 5 && currentPage > 3 && currentPage < totalPages - 2) {
                          return <span key="ellipsis3" className="px-1 text-xs text-gray-400">…</span>;
                        }
                        
                        return (
                          <Button
                            key={pageNum}
                            variant={currentPage === pageNum ? 'default' : 'outline'}
                            size="sm"
                            onClick={() => goToPage(pageNum)}
                            className={`h-8 min-w-[28px] px-2 text-xs ${
                              currentPage === pageNum ? 'bg-secondary hover:bg-[#3d2209]' : ''
                            }`}
                          >
                            {pageNum}
                          </Button>
                        );
                      })}
                    </div>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => goToPage(currentPage + 1)}
                      disabled={!hasNext && currentPage >= totalPages}
                      className="h-8 px-2.5 text-xs"
                    >
                      <span className="hidden xs:inline mr-0.5">Next</span>
                      <ChevronRight className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </div>
              </>
            )}
          </CardContent>
        </Card>

        <MenuModal
          isOpen={isModalOpen}
          onClose={() => { setIsModalOpen(false); setEditingItem(null); }}
          editingItem={editingItem}
          onSubmit={handleMenuSubmit}
          categories={categories}
          restaurantId={restaurantId!}
          onCategoryCreated={fetchCategories}
        />
        <BulkMenuOcrModal
  isOpen={isOcrModalOpen}
  onClose={() => setIsOcrModalOpen(false)}
  categories={categories}
  restaurantId={restaurantId!}
  onImported={fetchAll}
/>
      </div>

      {previewImage && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center  backdrop-blur-sm"
          onClick={() => setPreviewImage(null)}
        >
          <div className="relative max-w-lg w-full mx-4" onClick={(e) => e.stopPropagation()}>
            <button
              onClick={() => setPreviewImage(null)}
              className="absolute -top-10 right-0 text-white text-sm flex items-center gap-1 hover:opacity-70"
            >
              <X className="w-5 h-5" /> Close
            </button>
            <Image
              src={previewImage}
              alt="preview"
              width={800}
              height={600}
              className="w-full max-h-[80vh] object-contain rounded-xl shadow-2xl"
            />
          </div>
        </div>
      )}
   {isCategoryModalOpen && (
  <div
    className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 px-4"
    onClick={() => setIsCategoryModalOpen(false)}
  >
    <div
      className="bg-white rounded-2xl p-6 w-full max-w-lg max-h-[90vh] overflow-y-auto shadow-xl"
      onClick={(e) => e.stopPropagation()}
    >
      <h2 className="text-lg font-bold text-gray-800 mb-4">Add Category</h2>

      <div className="space-y-4">
        <div>
          <label className="text-sm font-medium text-gray-700 block mb-1">
            Category Name *
          </label>
          <Input
            value={newCategoryName}
            onChange={(e) => setNewCategoryName(e.target.value)}
            placeholder="e.g. Starters, Main Course..."
            onKeyDown={(e) => { if (e.key === 'Enter') handleCreateCategory(); }}
          />
        </div>

        <div className="flex items-center justify-between">
          <label className="text-sm font-medium text-gray-700">Active</label>
          <button
            type="button"
            onClick={() => setCategoryStatus((s) => !s)}
            className={`relative w-11 h-6 rounded-full transition-colors ${
              categoryStatus ? 'bg-secondary' : 'bg-gray-200'
            }`}
          >
            <span className={`absolute top-0.5 left-0.5 w-5 h-5 rounded-full bg-white shadow transition-transform ${
              categoryStatus ? 'translate-x-5' : 'translate-x-0'
            }`} />
          </button>
        </div>

        <div>
          <label className="text-sm font-medium text-gray-700 block mb-1">Category Image (optional)</label>
          <div className="flex items-center gap-3">
            <div className="relative h-16 w-24 shrink-0 overflow-hidden rounded-lg border border-gray-200 bg-gray-50">
              {categoryImagePreview ? (
                <Image src={categoryImagePreview} alt="Category" fill unoptimized className="object-cover" sizes="96px" />
              ) : (
                <span className="flex h-full w-full items-center justify-center"><ImageIcon className="h-5 w-5 text-gray-300" /></span>
              )}
            </div>
            <label className="cursor-pointer rounded-lg border border-gray-200 px-3 py-1.5 text-xs font-medium text-gray-600 hover:bg-gray-50">
              {categoryImagePreview ? 'Change image' : 'Upload image'}
              <input
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (!file) return;
                  setCategoryImageFile(file);
                  setCategoryImagePreview(URL.createObjectURL(file));
                }}
              />
            </label>
            {categoryImagePreview && (
              <button
                type="button"
                onClick={() => { setCategoryImageFile(null); setCategoryImagePreview(null); }}
                className="text-xs text-gray-400 hover:text-red-500"
              >
                Remove
              </button>
            )}
          </div>
        </div>

        {categoryCreateError && (
          <p className="text-sm text-red-600 bg-red-50 border border-red-200 rounded p-2">
            {categoryCreateError}
          </p>
        )}
      </div>

      <div className="flex gap-3 mt-6 mb-6">
        <Button
          variant="outline"
          className="flex-1"
          onClick={() => setIsCategoryModalOpen(false)}
          disabled={creatingCategory}
        >
          Cancel
        </Button>
        <Button
          className="flex-1 bg-secondary hover:bg-[#3d2209]"
          onClick={handleCreateCategory}
          disabled={creatingCategory || !newCategoryName.trim()}
        >
          {creatingCategory ? (
            <><Loader2 className="w-4 h-4 mr-2 animate-spin" /> Creating...</>
          ) : 'Create Category'}
        </Button>
      </div>

      {/* 👇 NEW: Category List Section */}
      <div className="border-t border-gray-200 pt-4 mt-2">
        <div className="flex items-center justify-between mb-3">
          <h3 className="text-sm font-semibold text-gray-700">
            Existing Categories ({categories.length})
          </h3>
          <span className="text-xs text-gray-400">Click name to filter</span>
        </div>

        {categories.length === 0 ? (
          <p className="text-sm text-gray-400 text-center py-4">
            No categories yet. Create your first category above!
          </p>
        ) : (
          <div className="space-y-2 max-h-60 overflow-y-auto">
            {categories.map((cat) => (
              <div
                key={cat.id}
                className="flex items-center justify-between p-2.5 bg-gray-50 rounded-lg hover:bg-gray-100 transition-colors group"
              >
                <div className="flex items-center gap-3 min-w-0 flex-1">
                  {/* Status Dot */}
                  <span className={`w-2 h-2 rounded-full shrink-0 ${
                    cat.status ? 'bg-green-500' : 'bg-gray-300'
                  }`} />
                  
                  {/* Category Name */}
                  <button
                    onClick={() => {
                      setSelectedCategoryId(cat.id);
                      setIsCategoryModalOpen(false);
                    }}
                    className="text-sm text-gray-800 hover:text-secondary hover:underline truncate"
                  >
                    {cat.name}
                  </button>
                  
                  {/* Status Badge */}
                  <span className={`text-[10px] font-medium px-2 py-0.5 rounded-full shrink-0 ${
                    cat.status 
                      ? 'bg-green-100 text-green-700' 
                      : 'bg-gray-100 text-gray-500'
                  }`}>
                    {cat.status ? 'Active' : 'Inactive'}
                  </span>
                </div>

                {/* Action Buttons */}
                <div className="flex items-center gap-0.5 opacity-0 group-hover:opacity-100 transition-opacity shrink-0">
                  <button
                    onClick={() => {
                      setIsCategoryModalOpen(false);
                      handleEditCategory(cat);
                    }}
                    className="p-1.5 hover:bg-blue-50 rounded"
                    title="Edit category"
                  >
                    <Pencil className="h-3.5 w-3.5 text-gray-400 hover:text-blue-600" />
                  </button>
                  <button
                    onClick={() => {
                      setIsCategoryModalOpen(false);
                      handleDeleteCategory(cat.id);
                    }}
                    className="p-1.5 hover:bg-red-50 rounded"
                    title="Delete category"
                  >
                    <Trash2 className="h-3.5 w-3.5 text-gray-400 hover:text-red-500" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Quick action: Click to filter by category */}
        <p className="text-[10px] text-gray-400 mt-3 text-center">
          💡 Click any category name to filter menu items
        </p>
      </div>
    </div>
  </div>
)}
        

        
{isCategoryEditModalOpen && editingCategory && (
  <div
    className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 px-4"
    onClick={() => setIsCategoryEditModalOpen(false)}
  >
    <div
      className="bg-white rounded-2xl p-6 w-full max-w-sm shadow-xl"
      onClick={(e) => e.stopPropagation()}
    >
      <h2 className="text-lg font-bold text-gray-800 mb-4">Edit Category</h2>

      <div className="space-y-4">
        <div>
          <label className="text-sm font-medium text-gray-700 block mb-1">
            Category Name *
          </label>
          <Input
            value={editCategoryName}
            onChange={(e) => setEditCategoryName(e.target.value)}
            placeholder="e.g. Starters, Main Course..."
            onKeyDown={(e) => { if (e.key === 'Enter') handleUpdateCategory(); }}
          />
        </div>

        <div className="flex items-center justify-between">
          <label className="text-sm font-medium text-gray-700">Active</label>
          <button
            type="button"
            onClick={() => setEditCategoryStatus((s) => !s)}
            className={`relative w-11 h-6 rounded-full transition-colors ${
              editCategoryStatus ? 'bg-secondary' : 'bg-gray-200'
            }`}
          >
            <span className={`absolute top-0.5 left-0.5 w-5 h-5 rounded-full bg-white shadow transition-transform ${
              editCategoryStatus ? 'translate-x-5' : 'translate-x-0'
            }`} />
          </button>
        </div>

        <div>
          <label className="text-sm font-medium text-gray-700 block mb-1">Category Image (optional)</label>
          <div className="flex items-center gap-3">
            <div className="relative h-16 w-24 shrink-0 overflow-hidden rounded-lg border border-gray-200 bg-gray-50">
              {editCategoryImagePreview ? (
                <Image src={editCategoryImagePreview} alt="Category" fill unoptimized className="object-cover" sizes="96px" />
              ) : (
                <span className="flex h-full w-full items-center justify-center"><ImageIcon className="h-5 w-5 text-gray-300" /></span>
              )}
            </div>
            <label className="cursor-pointer rounded-lg border border-gray-200 px-3 py-1.5 text-xs font-medium text-gray-600 hover:bg-gray-50">
              {editCategoryImagePreview ? 'Change image' : 'Upload image'}
              <input
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (!file) return;
                  setEditCategoryImageFile(file);
                  setEditCategoryImagePreview(URL.createObjectURL(file));
                  setEditCategoryRemoveExisting(false);
                }}
              />
            </label>
            {editCategoryImagePreview && (
              <button
                type="button"
                onClick={() => { setEditCategoryImageFile(null); setEditCategoryImagePreview(null); setEditCategoryRemoveExisting(true); }}
                className="text-xs text-gray-400 hover:text-red-500"
              >
                Remove
              </button>
            )}
          </div>
        </div>
      </div>

      <div className="flex gap-3 mt-6">
        <Button
          variant="outline"
          className="flex-1"
          onClick={() => setIsCategoryEditModalOpen(false)}
        >
          Cancel
        </Button>
        <Button
          className="flex-1 bg-secondary hover:bg-[#3d2209]"
          onClick={handleUpdateCategory}
          disabled={!editCategoryName.trim()}
        >
          Update Category
        </Button>
      </div>
    </div>
  </div>
)}


    </SubscriptionGuard>

    {availabilityModal && (
      <BranchAvailabilityModal
        menuId={availabilityModal.menuId}
        menuName={availabilityModal.menuName}
        brandId={availabilityModal.brandId}
        onClose={() => setAvailabilityModal(null)}
      />
    )}

    {optionsDialog && (
      <MenuOptionsDialog
        menuId={optionsDialog.menuId}
        menuName={optionsDialog.menuName}
        isVeg={optionsDialog.isVeg}
        open
        onClose={() => setOptionsDialog(null)}
        onSaved={(v) =>
          setMenuItems((items) =>
            items.map((i) =>
              i.id === optionsDialog.menuId ? { ...i, is_veg: v } : i,
            ),
          )
        }
        onChanged={() =>
          fetchMenuItems(currentPage, searchQuery, selectedCategoryId)
        }
      />
    )}
    </>
  );
}