'use client';

import { useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import {
  Table, TableBody, TableCell,
  TableHead, TableHeader, TableRow,
} from '@/components/ui/table';
import { Plus, Search, Trash2, RefreshCw, Pencil, ChevronLeft, ChevronRight, MapPin, Store, User, Phone, Mail } from 'lucide-react';
import AddUserModal from '@/components/super-admin/AddUserModal';
import EditUserModal from '@/components/super-admin/EditUserModal';
import { apiFetch } from '@/lib/api';
import Swal from 'sweetalert2';
const Toast = Swal.mixin({
  toast: true,
  position: 'top-end',
  showConfirmButton: false,
  timer: 2500,
  timerProgressBar: true,
  didOpen: (t) => {
    t.addEventListener('mouseenter', Swal.stopTimer);
    t.addEventListener('mouseleave', Swal.resumeTimer);
  },
});
const BASE_URL = process.env.NEXT_PUBLIC_API_URL;
import { Skeleton } from '@/components/ui/skeleton'
export interface RestaurantAdmin {
  id: number;
  email: string;
  fullName: string;
  phone: string;
  role: string;
  restaurantName: string;
  restaurantId?: number;
  restaurantStatus?: boolean;
  address?: string;
  city?: string;
  latitude?: string;    
  longitude?: string;
}

interface Restaurant {
  id: number;
  name: string;
}
async function toggleRestaurantStatus(id: number, currentStatus: boolean, token: string) {
  const res = await fetch(`${BASE_URL}/api/v1/restaurant/${id}/`, {
    method: 'PATCH',
    headers: { 
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${token}`
    },
    body: JSON.stringify({ status: !currentStatus }),
  });
  return res.ok;
}
export default function UsersPage() {
  const [users, setUsers] = useState<RestaurantAdmin[]>([]);
  const [restaurants, setRestaurants] = useState<Restaurant[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [editingUser, setEditingUser] = useState<RestaurantAdmin | null>(null);
const [token, setToken] = useState('');
const [currentPage, setCurrentPage] = useState(1);
const ITEMS_PER_PAGE = 10;

useEffect(() => {
  const t = localStorage.getItem('access_token') ?? '';
  setToken(t);
}, []);
  const fetchUsers = async () => {
  setLoading(true);
  try {
    const [restaurantsRes, usersRes] = await Promise.all([
      apiFetch('/api/v1/restaurant/?page_size=100'),
      apiFetch('/api/v1/user/?page_size=100'),
    ]);

    const restaurantsData = await restaurantsRes.json();
    const usersData = await usersRes.json();

    const rawRestaurants = restaurantsData.results ?? restaurantsData.data ?? [];
    const rawUsers = usersData.data ?? usersData.results ?? [];

    setRestaurants(rawRestaurants.map((r: any) => ({ id: r.id, name: r.name })));

    const adminUsers: RestaurantAdmin[] = rawUsers
      .filter((u: any) =>
        u.roles?.some((r: any) => r.name === 'Admin' || r.name === 'AdminGroup')
      )
      .map((u: any) => {
        const restaurant = rawRestaurants.find((r: any) => r.id === u.restaurant);
        return {
          id: u.id,
          email: u.email,
          fullName: `${u.first_name || ''} ${u.last_name || ''}`.trim() || '-',
          phone: u.contact_no || '-',
          role: u.roles?.[0]?.name ?? 'Admin',
          restaurantId: u.restaurant,
          restaurantName: restaurant?.name ?? '-',
          restaurantStatus: restaurant?.status ?? true,
          address: restaurant?.address ?? '',
          city: restaurant?.city ?? '',
          latitude: restaurant?.latitude ?? '',     
longitude: restaurant?.longitude ?? '', 
        };
      });

    
    const assignedRestaurantIds = new Set(adminUsers.map((u) => u.restaurantId));

   
    const unassignedRestaurants: RestaurantAdmin[] = rawRestaurants
      .filter((r: any) => !assignedRestaurantIds.has(r.id))
      .map((r: any) => ({
        id: -r.id, 
        email: '-',
        fullName: '-',
        phone: '-',
        role: 'No Admin',
        restaurantId: r.id,
        restaurantName: r.name,
        restaurantStatus: r.status ?? true,
        address: r.address ?? '',
        city: r.city ?? '',
      }));

    setUsers([...adminUsers, ...unassignedRestaurants]);
  } catch (err) {
    console.error('Error fetching users:', err);
  } finally {
    setLoading(false);
  }
};
  useEffect(() => {
    fetchUsers();
  }, []);

  const handleSave = () => {
    fetchUsers();
  };

 const handleDelete = async (id: number) => {
  const result = await Swal.fire({
    title: 'Delete this admin?',
    text: 'Are you sure you want to delete this admin?',
    icon: 'warning',
    showCancelButton: true,
    confirmButtonText: 'Yes, delete',
    cancelButtonText: 'Cancel',
    confirmButtonColor: '#dc2626',
    cancelButtonColor: '#6b7280',
  });

  if (!result.isConfirmed) return;

  try {
    const res = await apiFetch(`/api/v1/user/${id}/`, {
      method: 'DELETE',
    });

    if (res.status === 204 || res.status === 200) {
      setUsers(prev => prev.filter(u => u.id !== id));
      Toast.fire({ icon: 'success', title: 'Admin deleted' });
    } else {
      const err = await res.json().catch(() => ({}));
      const errorMessage = err.message || err.errors?.detail || 'Failed to delete admin.';
      Toast.fire({ icon: 'error', title: errorMessage });
    }
  } catch (err) {
    console.error(err);
    Toast.fire({ icon: 'error', title: 'Network error while deleting' });
  }
};

  const filteredUsers = users.filter((u) =>
  (u.fullName ?? '').toLowerCase().includes(searchTerm.toLowerCase()) ||
  (u.email ?? '').toLowerCase().includes(searchTerm.toLowerCase()) ||
  (u.restaurantName ?? '').toLowerCase().includes(searchTerm.toLowerCase())
);
const totalPages = Math.ceil(filteredUsers.length / ITEMS_PER_PAGE);
const paginatedUsers = filteredUsers.slice(
  (currentPage - 1) * ITEMS_PER_PAGE,
  currentPage * ITEMS_PER_PAGE
);

const UserMobileCard = ({ user }: { user: RestaurantAdmin }) => (
  <div className="bg-white border border-gray-200 rounded-xl p-4 mb-3 shadow-sm hover:shadow-md transition-shadow">
    <div className="flex justify-between items-start mb-3">
      <div className="flex-1">
        <h3 className="font-semibold text-gray-900 text-sm flex items-center gap-2">
          <User className="h-4 w-4 text-gray-400" />
          {user.fullName}
        </h3>
        <div className="flex items-center gap-1 text-xs text-gray-500 mt-0.5">
          <Mail className="h-3 w-3" />
          <span>{user.email}</span>
        </div>
        <div className="flex items-center gap-1 text-xs text-gray-500">
          <Phone className="h-3 w-3" />
          <span>{user.phone}</span>
        </div>
      </div>
      <span className={`px-2.5 py-1 rounded-full text-xs font-medium ${
        user.role === 'No Admin' 
          ? 'bg-gray-100 text-gray-500' 
          : 'bg-primary/10 text-primary'
      }`}>
        {user.role}
      </span>
    </div>

    <div className="border-t border-gray-100 pt-3">
      <div className="flex items-start gap-2 mb-2">
        <Store className="h-4 w-4 text-gray-400 mt-0.5 flex-shrink-0" />
        <div className="flex-1">
          <p className="font-medium text-sm text-gray-900">{user.restaurantName}</p>
          {user.address && (
            <p className="text-xs text-gray-600">{user.address}</p>
          )}
          {user.city && (
            <p className="text-xs text-gray-500">{user.city}</p>
          )}
          {user.latitude && user.longitude && (
            <a
              href={`https://www.google.com/maps?q=${user.latitude},${user.longitude}`}
              target="_blank"
              rel="noopener noreferrer"
              className="text-xs text-blue-500 underline inline-flex items-center gap-1 mt-1"
            >
              <MapPin className="h-3 w-3" />
              View on Maps
            </a>
          )}
        </div>
      </div>
    </div>

    <div className="flex flex-wrap gap-2 mt-3 pt-3 border-t border-gray-100">
      <Button
        variant="outline"
        size="sm"
        onClick={() => setEditingUser(user)}
        className="flex-1 text-xs"
      >
        <Pencil className="h-3.5 w-3.5 mr-1" />
        Edit
      </Button>
      <Button
        variant="destructive"
        size="sm"
        onClick={() => handleDelete(user.id)}
        className="flex-1 text-xs"
      >
        <Trash2 className="h-3.5 w-3.5 mr-1" />
        Delete
      </Button>
      <button
        onClick={async () => {
          const ok = await toggleRestaurantStatus(user.restaurantId!, user.restaurantStatus!, token);
          if (ok) {
            setUsers(prev => prev.map(u => 
              u.id === user.id ? { ...u, restaurantStatus: !u.restaurantStatus } : u
            ));
          }
        }}
        className={`flex-1 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
          user.restaurantStatus 
            ? 'bg-red-100 text-red-600 hover:bg-red-200' 
            : 'bg-green-100 text-green-600 hover:bg-green-200'
        }`}
      >
        {user.restaurantStatus ? 'Deactivate' : 'Activate'}
      </button>
    </div>
  </div>
);

  return (
    <div className="px-3 sm:px-4 md:px-6 lg:px-8 py-4 sm:py-6 space-y-4 sm:space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 sm:gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl md:text-3xl font-bold text-primary">Restaurant Admins</h1>
          <p className="text-sm sm:text-base text-gray-600 mt-0.5 sm:mt-1">Manage all restaurant administrators</p>
        </div>
        <div className="flex flex-wrap gap-2 w-full sm:w-auto">
          <Button onClick={fetchUsers} variant="outline" disabled={loading} size="sm" className="flex-1 sm:flex-none text-xs sm:text-sm">
            <RefreshCw className={`mr-1.5 h-3.5 w-3.5 sm:h-4 sm:w-4 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </Button>
          <Button
            onClick={() => setIsAddModalOpen(true)}
            className="bg-primary hover:bg-primary flex-1 sm:flex-none text-xs sm:text-sm"
            size="sm"
          >
            <Plus className="mr-1.5 h-3.5 w-3.5 sm:h-5 sm:w-5" />
            Add New Admin
          </Button>
        </div>
      </div>

      <Card className="shadow-sm">
        <CardHeader className="px-4 sm:px-6 pt-4 sm:pt-6">
          <div className="flex flex-col sm:flex-row gap-3 sm:gap-4 items-center justify-between">
            <div className="relative w-full sm:w-72 md:w-96">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-primary h-4 w-4 sm:h-5 sm:w-5" />
              <Input
                placeholder="Search by name, email or restaurant..."
                value={searchTerm}
                onChange={(e) => { setSearchTerm(e.target.value); setCurrentPage(1); }}
                className="pl-9 sm:pl-10 h-9 sm:h-10 text-sm"
              />
            </div>
            <div className="text-sm sm:text-lg whitespace-nowrap">
              Total: <span className="font-semibold text-primary">{users.length}</span>
            </div>
          </div>
        </CardHeader>

        <CardContent className="px-2 sm:px-6 pb-4 sm:pb-6">
          {loading ? (
            <div className="space-y-4">
              {/* Table Header Skeleton - Hidden on mobile */}
              <div className="hidden sm:flex items-center gap-4 pb-4 border-b">
                {[...Array(4)].map((_, i) => (
                  <Skeleton key={i} className="h-5 w-32 bg-gray-200" />
                ))}
              </div>
              
              {/* Mobile Skeleton Cards */}
              <div className="sm:hidden space-y-3">
                {[...Array(4)].map((_, i) => (
                  <div key={i} className="bg-white border border-gray-200 rounded-xl p-4">
                    <div className="space-y-3">
                      <Skeleton className="h-5 w-32 bg-gray-200" />
                      <Skeleton className="h-4 w-40 bg-gray-200" />
                      <Skeleton className="h-4 w-28 bg-gray-200" />
                      <div className="flex gap-2 pt-2">
                        <Skeleton className="h-8 flex-1 rounded bg-gray-200" />
                        <Skeleton className="h-8 flex-1 rounded bg-gray-200" />
                        <Skeleton className="h-8 flex-1 rounded bg-gray-200" />
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              {/* Desktop Skeleton Rows */}
              <div className="hidden sm:block space-y-3">
                {[...Array(5)].map((_, i) => (
                  <div key={i} className="flex items-center gap-4 py-4 border-b border-gray-100">
                    <div className="flex-1 space-y-1">
                      <Skeleton className="h-4 w-32 bg-gray-200" />
                      <Skeleton className="h-3 w-40 bg-gray-200" />
                      <Skeleton className="h-3 w-28 bg-gray-200" />
                    </div>
                    <div className="flex-1 space-y-1">
                      <Skeleton className="h-4 w-36 bg-gray-200" />
                      <Skeleton className="h-3 w-24 bg-gray-200" />
                    </div>
                    <div className="flex-1">
                      <Skeleton className="h-6 w-20 bg-gray-200 rounded-full" />
                    </div>
                    <div className="flex gap-2">
                      <Skeleton className="h-8 w-8 rounded bg-gray-200" />
                      <Skeleton className="h-8 w-8 rounded bg-gray-200" />
                      <Skeleton className="h-8 w-20 rounded bg-gray-200" />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ) : filteredUsers.length === 0 ? (
            <div className="text-center py-8 sm:py-12">
              <Search className="h-12 w-12 mx-auto mb-3 text-gray-300" />
              <p className="text-gray-500 text-sm sm:text-base">No admins found.</p>
            </div>
          ) : (
            <>
              {/* Desktop Table View */}
              <div className="hidden md:block overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead className="text-xs sm:text-sm">Admin Details</TableHead>
                      <TableHead className="text-xs sm:text-sm">Restaurant Details</TableHead>
                      <TableHead className="text-xs sm:text-sm">Role</TableHead>
                      <TableHead className="text-right text-xs sm:text-sm">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {paginatedUsers.map((user) => (
                      <TableRow key={user.id} className="hover:bg-gray-50">
                        <TableCell>
                          <div className="font-medium text-sm">{user.fullName}</div>
                          <div className="text-xs sm:text-sm text-gray-600">{user.email}</div>
                          <div className="text-xs sm:text-sm text-gray-600">{user.phone}</div>
                        </TableCell>
                        <TableCell>
                          <div className="font-medium text-sm text-primary">{user.restaurantName}</div>
                          {user.address && (
                            <div className="text-xs text-gray-600 mt-0.5">{user.address}</div>
                          )}
                          {user.city && (
                            <div className="text-xs text-gray-500">{user.city}</div>
                          )}
                          {user.latitude && user.longitude && (
                            <a
                              href={`https://www.google.com/maps?q=${user.latitude},${user.longitude}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="text-xs text-blue-500 underline inline-flex items-center gap-0.5 mt-0.5"
                            >
                              <MapPin className="h-3 w-3" />
                              View on Maps
                            </a>
                          )}
                        </TableCell>
                        <TableCell>
                          <span className={`px-2.5 py-1 rounded-full text-xs font-medium ${
                            user.role === 'No Admin' 
                              ? 'bg-gray-100 text-gray-500' 
                              : 'bg-primary/10 text-primary'
                          }`}>
                            {user.role}
                          </span>
                        </TableCell>
                        <TableCell className="text-right">
                          <div className="flex justify-end gap-1.5">
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => setEditingUser(user)}
                              className="h-8 w-8 p-0"
                            >
                              <Pencil className="h-3.5 w-3.5" />
                            </Button>
                            <Button
                              variant="destructive"
                              size="sm"
                              onClick={() => handleDelete(user.id)}
                              className="h-8 w-8 p-0"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </Button>
                            <button
                              onClick={async () => {
                                const ok = await toggleRestaurantStatus(user.restaurantId!, user.restaurantStatus!, token);
                                if (ok) {
                                  setUsers(prev => prev.map(u => 
                                    u.id === user.id ? { ...u, restaurantStatus: !u.restaurantStatus } : u
                                  ));
                                }
                              }}
                              className={`px-3 py-1 rounded-lg text-xs font-medium transition-colors ${
                                user.restaurantStatus 
                                  ? 'bg-red-100 text-red-600 hover:bg-red-200' 
                                  : 'bg-green-100 text-green-600 hover:bg-green-200'
                              }`}
                            >
                              {user.restaurantStatus ? 'Deactivate' : 'Activate'}
                            </button>
                          </div>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>

              {/* Mobile & Tablet Card View */}
              <div className="md:hidden">
                {paginatedUsers.map((user) => (
                  <UserMobileCard key={user.id} user={user} />
                ))}
              </div>

              {/* Pagination */}
              {totalPages > 1 && (
                <div className="flex justify-center items-center gap-1 sm:gap-2 mt-6">
                  <button
                    onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
                    disabled={currentPage === 1}
                    className="px-2 sm:px-3 py-1.5 rounded-lg border text-xs sm:text-sm disabled:opacity-40 hover:bg-gray-50 transition-colors flex items-center gap-0.5"
                  >
                    <ChevronLeft className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
                    <span className="hidden xs:inline">Prev</span>
                  </button>

                  <div className="flex gap-0.5 sm:gap-1">
                    {Array.from({ length: Math.min(totalPages, 5) }, (_, i) => {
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
                        return <span key="ellipsis1" className="px-1 sm:px-2 py-1.5 text-gray-400">…</span>;
                      }
                      if (i === 1 && totalPages > 5 && currentPage >= totalPages - 2) {
                        return <span key="ellipsis2" className="px-1 sm:px-2 py-1.5 text-gray-400">…</span>;
                      }
                      if (i === 2 && totalPages > 5 && currentPage > 3 && currentPage < totalPages - 2) {
                        return <span key="ellipsis3" className="px-1 sm:px-2 py-1.5 text-gray-400">…</span>;
                      }
                      
                      return (
                        <button
                          key={pageNum}
                          onClick={() => setCurrentPage(pageNum)}
                          className={`px-2 sm:px-3 py-1.5 rounded-lg border text-xs sm:text-sm font-medium transition-colors ${
                            currentPage === pageNum
                              ? 'bg-primary text-white border-primary'
                              : 'hover:bg-gray-50'
                          }`}
                        >
                          {pageNum}
                        </button>
                      );
                    })}
                  </div>

                  <button
                    onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))}
                    disabled={currentPage === totalPages}
                    className="px-2 sm:px-3 py-1.5 rounded-lg border text-xs sm:text-sm disabled:opacity-40 hover:bg-gray-50 transition-colors flex items-center gap-0.5"
                  >
                    <span className="hidden xs:inline">Next</span>
                    <ChevronRight className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
                  </button>
                </div>
              )}
            </>
          )}
        </CardContent>
      </Card>

      <AddUserModal
        isOpen={isAddModalOpen}
        onClose={() => setIsAddModalOpen(false)}
        onSuccess={(newUser) => setUsers(prev => [newUser, ...prev])}
      />

      <EditUserModal
        isOpen={!!editingUser}
        onClose={() => setEditingUser(null)}
        user={editingUser}
        onSave={handleSave}
        restaurants={restaurants}
        users={users}
      />
    </div>
  );
}