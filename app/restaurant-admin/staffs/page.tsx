'use client';

import { useState, useEffect, useCallback } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { Plus, Pencil, Trash2 } from 'lucide-react';
import { apiFetch } from '@/lib/api';
import { useRequirePermission } from '@/hooks/usePermission';
import StaffModal from '@/components/restaurant-admin/StaffModal';
import { useAuth } from '@/context/AuthContext';
import { Skeleton } from '@/components/ui/skeleton';
import { fetchBranches, planSupportsBranches, type Branch } from '@/lib/branches';
import Swal from 'sweetalert2';
import ReassignModal from '@/components/restaurant-admin/ReassignModal';

interface Role {
  id: number;
  name: string;
}

interface Staff {
  id: number;
  email: string;
  first_name: string;
  last_name: string;
  contact_no: string;
  address: string;
  roles: Role[];
  restaurant: number | null;
}

export default function StaffsPage() {
  const [staffList, setStaffList]     = useState<Staff[]>([]);
  const [allRoles, setAllRoles]         = useState<Role[]>([]);
const [roles, setRoles]             = useState<Role[]>([]);
  const [loading, setLoading]         = useState(true);
  const [error, setError]             = useState('');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingStaff, setEditingStaff] = useState<Staff | null>(null);
  const [submitting, setSubmitting]   = useState(false);
const { profile, isBrandOwner } = useAuth();
  const [branches, setBranches] = useState<Branch[]>([]);
  const [branchesEnabled, setBranchesEnabled] = useState(false);
  const [customerRoleId, setCustomerRoleId] = useState<number | null>(null);
  const [reassignUser, setReassignUser] = useState<{ id: number; name: string; email: string } | null>(null);
  const [reassignModalOpen, setReassignModalOpen] = useState(false);
  useRequirePermission('manageStaff');
  const fetchStaff = useCallback(async () => {
    setLoading(true);
    try {
      const res  = await apiFetch('/api/v1/user/restaurant_users/');
      const data = await res.json();
      if (!res.ok) throw new Error(data.message ?? 'Failed to fetch staff');

      const list: Staff[] = data.data ?? data.results ?? [];

      const staffOnly = list.filter(u =>
        u.roles?.some(r => {
          const n = r.name.toLowerCase();
          return n.includes('staff') || n.includes('manager') || n.includes('branch');
        }) &&
        !u.roles?.some(r =>
          r.name.toLowerCase().includes('admin') ||
          r.name.toLowerCase().includes('customer') ||
          r.name.toLowerCase().includes('super')
        )
      );

      setStaffList(staffOnly);
      setError('');
    } catch (err: any) {
      setError(err.message || 'Failed to load staff.');
    } finally {
      setLoading(false);
    }
  }, []);

  // Build a lookup map from branch id to name for display
  const branchMap = Object.fromEntries(branches.map(b => [b.id, b.name]));

  const fetchRoles = useCallback(async () => {
    try {
      const res  = await apiFetch('/api/v1/roles/?page_size=50');
      const data = await res.json();
      const list: Role[] = (data.data ?? data.results ?? []).map((r: any) => ({
        id: r.id, name: r.name,
      }));
      // Find the Customer role id so we can remove it from newly created staff
      const cust = list.find(r => r.name.toLowerCase() === 'customer');
      if (cust) setCustomerRoleId(cust.id);

      // Store all staff-level roles; filtering by branches happens in the useEffect below.
      const staffRoles = list.filter(r => {
        const n = r.name.toLowerCase();
        return (
          n.includes('staff') || n.includes('manager') || n.includes('branch')
        ) && !n.includes('admin') && !n.includes('customer') && !n.includes('super');
      });
      setAllRoles(staffRoles);    } catch {
      setRoles([]);
    }
  }, []);

  useEffect(() => {
    fetchStaff();
    fetchRoles();
    // Load branches for the branch selector
    planSupportsBranches().then(enabled => {
      setBranchesEnabled(enabled);
      if (enabled) {
        fetchBranches().then(setBranches).catch(() => {});
      }
    }).catch(() => {});
  }, [fetchStaff, fetchRoles]);

  // Re-filter roles when branches change: hide Branch Manager when no branches exist.
  useEffect(() => {
    setRoles(
      allRoles.filter(r => {
        const n = r.name.toLowerCase();
        if (!branchesEnabled || branches.length === 0) {
          // No branches: hide Branch Manager and any branch-specific role.
          if (n.includes('branch')) return false;
        }
        return true;
      })
    );
  }, [allRoles, branches, branchesEnabled]);

  const handleDelete = async (id: number) => {
const result = await Swal.fire({
  title: 'Are you sure?',
  text: 'You want to delete this staff member?',
  icon: 'warning',
  showCancelButton: true,
  confirmButtonText: 'Yes, delete it',
  cancelButtonText: 'Cancel',
});

if (!result.isConfirmed) return;
    try {
      const res = await apiFetch(`/api/v1/user/${id}/`, { method: 'DELETE' });
      if (res.status === 204 || res.ok) {
        setStaffList(prev => prev.filter(s => s.id !== id));
      } else {
        alert('Failed to delete staff member.');
      }
    } catch {
      alert('Network error while deleting.');
    }
  };

  // Handle reassigning an unassigned user to a branch
  const handleReassignSubmit = async (userId: number, branchId: number) => {
    const res = await apiFetch(`/api/v1/user/${userId}/reassign/`, {
      method: 'PATCH',
      body: JSON.stringify({ restaurant: branchId }),
    });
    if (res.ok) {
      await fetchStaff();
    } else {
      const data = await res.json();
      throw new Error(data.detail || 'Failed to reassign user.');
    }
  };

  // Handle deleting an unassigned user (restaurant=NULL)
  const handleDeleteUnassigned = async (userId: number) => {
    const result = await Swal.fire({
      title: 'Delete Unassigned User?',
      text: 'This user has no branch. They will be permanently deleted and can re-register with the same email.',
      icon: 'warning',
      showCancelButton: true,
      confirmButtonText: 'Yes, delete',
      cancelButtonText: 'Cancel',
    });
    if (!result.isConfirmed) return;
    try {
      const res = await apiFetch(`/api/v1/user/${userId}/delete-unassigned/`, { method: 'DELETE' });
      if (res.status === 204 || res.ok) {
        setStaffList(prev => prev.filter(s => s.id !== userId));
        Swal.fire('Deleted!', 'User has been removed.', 'success');
      } else {
        Swal.fire('Error', 'Failed to delete user.', 'error');
      }
    } catch {
      Swal.fire('Error', 'Network error.', 'error');
    }
  };

  const handleSubmitStaff = async (formData: any) => {
    setSubmitting(true);
    try {
 
   const restaurantId = profile?.restaurant;

      if (editingStaff) {
        const payload: any = {
          first_name: formData.first_name,
          last_name:  formData.last_name || '',
        };
        if (formData.contact_no) payload.contact_no = formData.contact_no;
        if (formData.password1)  payload.password1  = formData.password1;

        const res  = await apiFetch(`/api/v1/user/${editingStaff.id}/`, {
          method: 'PATCH',
          body:   JSON.stringify(payload),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(JSON.stringify(data.errors ?? data));

        if (formData.role_id) {
          const currentRoles = editingStaff.roles ?? [];
          for (const r of currentRoles) {
            await apiFetch(`/api/v1/user/${editingStaff.id}/remove-role/`, {
              method: 'POST',
              body:   JSON.stringify({ role_id: r.id }),
            }).catch(() => {});
          }
          await apiFetch(`/api/v1/user/${editingStaff.id}/assign-role/`, {
            method: 'POST',
            body:   JSON.stringify({ role_id: formData.role_id }),
          });
        }

      } else {
        const res  = await apiFetch('/api/v1/user/', {
          method: 'POST',
          body:   JSON.stringify({
            email:      formData.email,
            password1:  formData.password1,
            first_name: formData.first_name,
            last_name:  formData.last_name || '',
            ...(formData.contact_no && { contact_no: formData.contact_no }),
            restaurant: formData.branch_id || restaurantId,
          }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(JSON.stringify(data.errors ?? data));

        const newUserId = data.data?.id ?? data.id;

        // Remove the Customer role (dynamically looked up, not hardcoded)
        if (customerRoleId && newUserId) {
          await apiFetch(`/api/v1/user/${newUserId}/remove-role/`, {
            method: 'POST',
            body:   JSON.stringify({ role_id: customerRoleId }),
          }).catch(() => {}); // silent — may not have Customer role
        }

        if (formData.role_id && newUserId) {
          await apiFetch(`/api/v1/user/${newUserId}/assign-role/`, {
            method: 'POST',
            body:   JSON.stringify({ role_id: formData.role_id }),
          });
        }
      }

      await fetchStaff();
      setIsModalOpen(false);
      setEditingStaff(null);
    } catch (err: any) {
      alert(`Failed: ${err.message}`);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="px-2 sm:px-6 lg:px-8 py-4 sm:py-6 space-y-6">
      <div className="flex flex-col sm:flex-row justify-between sm:items-center gap-4">
        <div>
          <h2 className="text-2xl sm:text-3xl font-bold text-primary">Staff Management</h2>
          <p className="text-gray-600 mt-1 text-sm sm:text-base">Manage your restaurant team</p>
        </div>
        <Button
          onClick={() => { setEditingStaff(null); setIsModalOpen(true); }}
          className="bg-primary hover:bg-primary/90 text-white flex items-center justify-center gap-2 w-full sm:w-auto"
        >
          <Plus className="w-4 h-4" /> Add New Staff
        </Button>
      </div>

      {error && (
        <div className="p-4 bg-red-50 border border-red-200 rounded-xl text-red-700 text-sm">
          {error}
          <button onClick={fetchStaff} className="ml-2 underline">Retry</button>
        </div>
      )}

      {/* Table */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg">All Staff Members ({staffList.length})</CardTitle>
        </CardHeader>
        <CardContent>
         {loading ? (
  <div className="space-y-4">
    {/* Table Header Skeleton */}
    <div className="flex items-center gap-4 pb-4 border-b">
      {[...Array(5)].map((_, i) => (
        <Skeleton key={i} className="h-5 w-24 bg-gray-200" />
      ))}
    </div>
    
    {/* Table Rows Skeleton */}
    {[...Array(5)].map((_, i) => (
      <div key={i} className="flex items-center gap-4 py-3 border-b border-gray-100">
        <Skeleton className="h-5 w-32 bg-gray-200" />
        <Skeleton className="h-4 w-40 bg-gray-200" />
        <Skeleton className="h-4 w-28 bg-gray-200" />
        <Skeleton className="h-6 w-20 bg-gray-200" />
        <div className="flex gap-2 ml-auto">
          <Skeleton className="h-8 w-8 rounded bg-gray-200" />
          <Skeleton className="h-8 w-8 rounded bg-gray-200" />
        </div>
      </div>
    ))}
  </div>
) : (
            <div className="overflow-x-auto">
            <Table className="min-w-[560px]">
              <TableHeader>
                <TableRow>
                  <TableHead>Name</TableHead>
                  <TableHead>Email</TableHead>
                  <TableHead>Phone</TableHead>
                  <TableHead>Role</TableHead>
                  {branchesEnabled && <TableHead>Branch</TableHead>}
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {staffList.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={5} className="text-center py-12 text-primary">
                      No staff members yet. Add your first staff member!
                    </TableCell>
                  </TableRow>
                ) : (
                  staffList.map((staff) => (
                    <TableRow key={staff.id}>
                      <TableCell className="font-medium">
                        {staff.first_name} {staff.last_name}
                      </TableCell>
                      <TableCell className="text-gray-600">{staff.email}</TableCell>
                      <TableCell className="text-gray-600">{staff.contact_no || '—'}</TableCell>
                      <TableCell>
                        <div className="flex flex-wrap gap-1">
                          {staff.roles?.length > 0 ? staff.roles.map(r => (
                            <Badge key={r.id} variant="secondary"
                              className="bg-accent text-white">
                              {r.name}
                            </Badge>
                          )) : (
                            <Badge variant="secondary" className="bg-gray-100 text-primary">
                              No role
                            </Badge>
                          )}
                        </div>
                      </TableCell>
                      {branchesEnabled && (
                        <TableCell>
                          {staff.restaurant === null ? (
                            <Badge variant="secondary" className="bg-amber-50 text-amber-700">
                              Unassigned
                            </Badge>
                          ) : branchMap[staff.restaurant] ? (
                            <Badge variant="secondary" className="bg-blue-50 text-blue-700">
                              {branchMap[staff.restaurant]}
                            </Badge>
                          ) : (
                            <span className="text-xs text-gray-400">Brand</span>
                          )}
                        </TableCell>
                      )}
                      <TableCell className="text-right">
                        <div className="flex justify-end gap-2">
                          {staff.restaurant === null ? (
                            <>
                              {branchesEnabled && branches.length > 0 && (
                                <Button variant="ghost" size="sm"
                                  className="text-green-600 hover:text-green-700"
                                  onClick={() => {
                                    setReassignUser({ id: staff.id, name: `${staff.first_name} ${staff.last_name}`.trim(), email: staff.email });
                                    setReassignModalOpen(true);
                                  }}
                                  title="Reassign to branch">
                                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7h12m0 0l-4-4m4 4l-4 4m0 6H4m0 0l4 4m-4-4l4-4" /></svg>
                                </Button>
                              )}
                              <Button variant="ghost" size="sm"
                                className="text-red-600 hover:text-red-700"
                                onClick={() => handleDeleteUnassigned(staff.id)}
                                title="Delete unassigned user">
                                <Trash2 className="w-4 h-4" />
                              </Button>
                            </>
                          ) : (
                            <>
                              <Button variant="ghost" size="sm"
                                onClick={() => { setEditingStaff(staff); setIsModalOpen(true); }}>
                                <Pencil className="w-4 h-4" />
                              </Button>
                              <Button variant="ghost" size="sm"
                                className="text-red-600 hover:text-red-700"
                                onClick={() => handleDelete(staff.id)}>
                                <Trash2 className="w-4 h-4" />
                              </Button>
                            </>
                          )}
                        </div>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
            </div>
          )}
        </CardContent>
      </Card>

      <StaffModal
        isOpen={isModalOpen}
        onClose={() => { setIsModalOpen(false); setEditingStaff(null); }}
        editingStaff={editingStaff}
        onSubmit={handleSubmitStaff}
        submitting={submitting}
        roles={roles}
        branches={isBrandOwner && branchesEnabled ? branches : []}
      />

      <ReassignModal
        isOpen={reassignModalOpen}
        onClose={() => { setReassignModalOpen(false); setReassignUser(null); }}
        user={reassignUser}
        branches={branches}
        onReassign={handleReassignSubmit}
      />
    </div>
  );
}