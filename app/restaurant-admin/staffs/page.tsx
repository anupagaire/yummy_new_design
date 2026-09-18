'use client';

import { useState, useEffect, useCallback } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { Plus, Pencil, Trash2, Users, Mail, Phone, User, RefreshCw, UserCheck} from 'lucide-react';
import { apiFetch } from '@/lib/api';
import AdminAttendanceBoard from '@/components/attendance/AdminAttendanceBoard';
import { fetchLiveAttendance, formatClock } from '@/lib/attendance';
import { useRequirePermission } from '@/hooks/usePermission';
import StaffModal from '@/components/restaurant-admin/StaffModal';
import { useAuth } from '@/context/AuthContext';
import { Skeleton } from '@/components/ui/skeleton';
import { fetchBranches, planSupportsBranches, type Branch } from '@/lib/branches';
import Swal from 'sweetalert2';
import ReassignModal from '@/components/restaurant-admin/ReassignModal';
import toast from 'react-hot-toast';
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
  /** True when an attendance check-in PIN is on file — the PIN itself is never returned. */
  has_attendance_pin?: boolean;
}

// Mobile Card Component
function StaffMobileCard({
  staff,
  branchesEnabled,
  branchMap,
  rootBranchId,
  liveSince,
  onEdit,
  onDelete,
  onReassign,
  onDeleteUnassigned,
  branches,
}: {
  staff: Staff;
  branchesEnabled: boolean;
  branchMap: Record<number, string>;
  rootBranchId: number | null;
  /** ISO check-in time when this staff member is on shift right now. */
  liveSince?: string | null;
  onEdit: (staff: Staff) => void;
  onDelete: (id: number) => void;
  onReassign: (staff: Staff) => void;
  onDeleteUnassigned: (id: number) => void;
  branches: Branch[];
}) {
  const hasRole = staff.roles && staff.roles.length > 0;
  // A user is only truly "unassigned" when they have no restaurant row at all
  // (e.g. it was hard-deleted). A staff member on the brand's own row is the
  // normal case for a single-location restaurant — previously that was wrongly
  // labelled "Unassigned" on Enterprise (where branches are enabled but the
  // child-branch list is empty), which also hid the Edit button.
  const isDetached = staff.restaurant === null;
  const branchName =
    staff.restaurant !== null && branchMap[staff.restaurant]
      ? branchMap[staff.restaurant]
      : staff.restaurant !== null && rootBranchId !== null && staff.restaurant === rootBranchId
        ? 'Main Branch'
        : null;
  const isMissingBranch = !isDetached && branchName === null;
  const needsReassign = isDetached || isMissingBranch;

  return (
    <div className="bg-white rounded-xl border border-gray-200 p-4 mb-3 shadow-sm hover:shadow-md transition-shadow">
      <div className="flex items-start justify-between mb-2">
        <div className="flex-1 min-w-0">
          <h3 className="font-semibold text-sm text-gray-900 flex items-center gap-1.5">
            <User className="h-3.5 w-3.5 text-[#513012]" />
            {staff.first_name} {staff.last_name}
          </h3>
          {liveSince ? (
            <span className="mt-1 inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-emerald-700">
              <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-500" />
              Working now · since {formatClock(liveSince)}
            </span>
          ) : null}
          <div className="flex items-center gap-1 text-xs text-gray-500 mt-0.5">
            <Mail className="h-3 w-3" />
            <span className="truncate">{staff.email}</span>
          </div>
          <div className="flex items-center gap-1 text-xs text-gray-500">
            <Phone className="h-3 w-3" />
            <span>{staff.contact_no || '—'}</span>
          </div>
        </div>
        <div className="flex flex-wrap gap-1 shrink-0 ml-2">
          {hasRole ? (
            staff.roles.map(r => (
              <Badge key={r.id} variant="secondary" className="bg-[#513012] text-white text-[10px]">
                {r.name}
              </Badge>
            ))
          ) : (
            <Badge variant="secondary" className="bg-gray-100 text-gray-500 text-[10px]">
              No role
            </Badge>
          )}
        </div>
      </div>

      {branchesEnabled && (
        <div className="mb-2">
          <span className="text-xs text-gray-500">Branch:</span>
          {isDetached ? (
            <Badge variant="secondary" className="ml-1 bg-amber-50 text-amber-700 text-[10px]">
              Unassigned
            </Badge>
          ) : (
            <Badge
              variant="secondary"
              className={`ml-1 text-[10px] ${
                staff.restaurant === rootBranchId
                  ? 'bg-[#513012]/10 text-[#513012]'
                  : 'bg-blue-50 text-blue-700'
              }`}
            >
              {branchName ?? 'Main Branch'}
            </Badge>
          )}
        </div>
      )}

      <div className="flex flex-wrap gap-1.5 mt-2 pt-2 border-t border-gray-100">
        <button
          onClick={() => onEdit(staff)}
          className="flex-1 flex items-center justify-center gap-1 px-3 py-1.5 text-xs font-medium text-[#513012] bg-[#513012]/5 rounded-lg hover:bg-[#513012]/10 transition-colors"
        >
          <Pencil className="h-3 w-3" />
          Edit
        </button>
        {needsReassign && branchesEnabled && branches.length > 0 && (
          <button
            onClick={() => onReassign(staff)}
            className="flex-1 flex items-center justify-center gap-1 px-3 py-1.5 text-xs font-medium text-green-600 bg-green-50 rounded-lg hover:bg-green-100 transition-colors"
          >
            <RefreshCw className="h-3 w-3" />
            Reassign
          </button>
        )}
        <button
          onClick={() => (needsReassign ? onDeleteUnassigned(staff.id) : onDelete(staff.id))}
          className="flex-1 flex items-center justify-center gap-1 px-3 py-1.5 text-xs font-medium text-red-600 bg-red-50 rounded-lg hover:bg-red-100 transition-colors"
        >
          <Trash2 className="h-3 w-3" />
          Delete
        </button>
      </div>
    </div>
  );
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
  const [staffLimit, setStaffLimit] = useState<{ limit: number | null; used: number } | null>(null);
  /** user id → check-in time, for the "Working now" badges. */
  const [liveSince, setLiveSince] = useState<Record<number, string>>({});

  useRequirePermission('manageStaff');

  /** Which workforce screen is showing. Attendance lives beside the staff list
   *  so managers reach it without hunting through the sidebar. */
  const [tab, setTab] = useState<'staff' | 'attendance'>('staff');

  // Deep-link support (`?tab=attendance`) read in an effect rather than with
  // `useSearchParams`, which would force a Suspense boundary on this page.
  useEffect(() => {
    if (typeof window === 'undefined') return;
    if (new URLSearchParams(window.location.search).get('tab') === 'attendance') {
      setTab('attendance');
    }
  }, []);

  const selectTab = (next: 'staff' | 'attendance') => {
    setTab(next);
    if (typeof window === 'undefined') return;
    const url = new URL(window.location.href);
    if (next === 'staff') url.searchParams.delete('tab');
    else url.searchParams.set('tab', next);
    window.history.replaceState(null, '', url.toString());
  };

 const fetchStaff = useCallback(async () => {
  setLoading(true);
  try {
    const res = await apiFetch('/api/v1/user/restaurant_users/');
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      throw new Error(data.message ?? 'Failed to fetch staff');
    }
    const data = await res.json();
    const list: Staff[] = data.data ?? data.results ?? [];

    const staffOnly = list.filter(u =>
      u.roles?.some(r => {
        const n = r.name.toLowerCase();
        return (
          n.includes('staff') || n.includes('manager') || n.includes('branch') ||
          n.includes('kitchen') || n.includes('waiter') ||
          n.includes('billing') || n.includes('cashier')
        );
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
    const message = err.message || 'Failed to load staff.';
    setError(message);
    toast.error(message);
  } finally {
    setLoading(false);
  }
}, []);
  const branchMap = Object.fromEntries(branches.map(b => [b.id, b.name]));
  // The brand's own row (is_root) is the "Main Branch" staff can be assigned to.
  const rootBranchId = branches.find(b => b.is_root)?.id ?? profile?.restaurant ?? null;

  const fetchRoles = useCallback(async () => {
    try {
      const res  = await apiFetch('/api/v1/roles/?page_size=50');
      const data = await res.json();
      const list: Role[] = (data.data ?? data.results ?? []).map((r: any) => ({
        id: r.id, name: r.name,
      }));
      const cust = list.find(r => r.name.toLowerCase() === 'customer');
      if (cust) setCustomerRoleId(cust.id);

      // Includes the operational roles (Kitchen / Waiter / Billing Counter) so
      // admins can create those accounts from this page.
      const staffRoles = list.filter(r => {
        const n = r.name.toLowerCase();
        const isOperational =
          n.includes('staff') || n.includes('manager') || n.includes('branch') ||
          n.includes('kitchen') || n.includes('waiter') ||
          n.includes('billing') || n.includes('cashier');
        return isOperational && !n.includes('admin') && !n.includes('customer') && !n.includes('super');
      });
      setAllRoles(staffRoles);
    } catch {
      setRoles([]);
    }
  }, []);

  // Fetch subscription staff limit on mount
  const fetchStaffLimit = useCallback(async () => {
    try {
      const res = await apiFetch('/api/v1/subscription/subscriptions/current/');
      if (!res.ok) return;
      const data = await res.json();
      const usage = data.limits_usage?.max_staff_accounts;
      if (usage && usage.limit != null) {
        setStaffLimit({ limit: usage.limit, used: usage.used });
      }
    } catch { /* non-critical */ }
  }, []);

  useEffect(() => {
    fetchStaff();
    fetchRoles();
    fetchStaffLimit();
    planSupportsBranches().then(enabled => {
      setBranchesEnabled(enabled);
      if (enabled) {
        // includeRoot → the brand's own (main) location is returned too, so a
        // branch-less Enterprise restaurant can assign staff to "Main Branch"
        // instead of showing everyone as unassigned.
        fetchBranches({ includeRoot: true }).then(setBranches).catch(() => {});
      }
    }).catch(() => {});
  }, [fetchStaff, fetchRoles, fetchStaffLimit]);

  // Live availability: who is clocked in right now (from the attendance app).
  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      try {
        const { results } = await fetchLiveAttendance();
        if (cancelled) return;
        setLiveSince(Object.fromEntries(
          results.filter(r => r.check_in_at).map(r => [r.user, r.check_in_at as string]),
        ));
      } catch { /* badge is informational */ }
    };
    load();
    // The presence badge is informational — no polling while the tab is hidden,
    // and a refresh as soon as it is shown again.
    const interval = window.setInterval(() => {
      if (document.visibilityState !== 'visible') return;
      load();
    }, 60000);
    const onVisibility = () => {
      if (document.visibilityState === 'visible') load();
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      cancelled = true;
      window.clearInterval(interval);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, []);

  useEffect(() => {
    setRoles(
      allRoles.filter(r => {
        const n = r.name.toLowerCase();
        if (!branchesEnabled || branches.length === 0) {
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
      toast.success('Staff member deleted successfully!');
    } else {
      const data = await res.json().catch(() => ({}));
      toast.error(data.detail || data.message || 'Failed to delete staff member.');
    }
  } catch {
    toast.error('Network error while deleting.');
  }
};
 const handleReassignSubmit = async (userId: number, branchId: number) => {
  try {
    const res = await apiFetch(`/api/v1/user/${userId}/reassign/`, {
      method: 'PATCH',
      body: JSON.stringify({ restaurant: branchId }),
    });
    if (res.ok) {
      await fetchStaff();
      toast.success('Staff reassigned successfully!');
    } else {
      const data = await res.json();
      toast.error(data.detail || 'Failed to reassign user.');
    }
  } catch (error: any) {
    toast.error(error.message || 'Failed to reassign user.');
  }
};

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
      toast.success('User has been removed successfully!');
    } else {
      const data = await res.json().catch(() => ({}));
      toast.error(data.detail || data.message || 'Failed to delete user.');
    }
  } catch {
    toast.error('Network error while deleting.');
  }
};

 // Helper: detect if a failure is due to plan/subscription limits
function isLimitError(data: any): boolean {
  const text = JSON.stringify(data ?? {}).toLowerCase();
  return /limit|subscription|upgrade|plan/.test(text);
}

function showUpgradePrompt(message: string) {
   if (Swal.isVisible()) {
    Swal.close();
  }
  
  Swal.fire({
    title: 'Staff Limit Reached(Your current plan does not allow adding more staff members)',
    text: message || 'Your current plan does not allow adding more staff members.',
    icon: 'warning',
    showCancelButton: true,
    confirmButtonText: 'Upgrade Plan',
    cancelButtonText: 'Cancel',
    confirmButtonColor: '#513012',
  }).then((result) => {
    if (result.isConfirmed) {
      window.location.href = '/restaurant-admin/subscription';
    }
  });
}

const handleSubmitStaff = async (formData: any) => {
  setSubmitting(true);
  let createdUserId: number | null = null;

  try {
    const restaurantId = profile?.restaurant;

    if (editingStaff) {
      const payload: any = {
        first_name: formData.first_name,
        last_name:  formData.last_name || '',
      };
      if (formData.contact_no) payload.contact_no = formData.contact_no;
      if (formData.password1)  payload.password1  = formData.password1;
      // The attendance PIN is write-only. Only send it when the manager typed a
      // new one, or explicitly ticked "remove" — an untouched box must never
      // clear a working PIN.
      if (formData.attendance_pin) payload.attendance_pin = formData.attendance_pin;
      else if (formData.clear_pin) payload.attendance_pin = '';

      const res  = await apiFetch(`/api/v1/user/${editingStaff.id}/`, {
        method: 'PATCH',
        body:   JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        if (isLimitError(data)) {
          showUpgradePrompt(data.detail || data.message);
          return;
        }
        throw new Error(JSON.stringify(data.errors ?? data));
      }

      if (formData.role_id) {
        // Remove all current roles in parallel (independent calls)
        const currentRoles = editingStaff.roles ?? [];
        await Promise.all(
          currentRoles.map(r =>
            apiFetch(`/api/v1/user/${editingStaff.id}/remove-role/`, {
              method: 'POST',
              body: JSON.stringify({ role_id: r.id }),
            }).catch(() => {})
          )
        );

        const roleRes = await apiFetch(`/api/v1/user/${editingStaff.id}/assign-role/`, {
          method: 'POST',
          body:   JSON.stringify({ role_id: formData.role_id }),
        });

        if (!roleRes.ok) {
          const roleData = await roleRes.json().catch(() => ({}));
          if (isLimitError(roleData)) {
            showUpgradePrompt(roleData.detail || roleData.message);
            return;
          }
          throw new Error(
            `Details saved but role assignment failed: ${roleData.detail || roleData.message || JSON.stringify(roleData)}`
          );
        }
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
          ...(formData.attendance_pin && { attendance_pin: formData.attendance_pin }),
          restaurant: formData.branch_id || restaurantId,
        }),
      });
      const data = await res.json();

      if (!res.ok) {
        if (isLimitError(data)) {
          showUpgradePrompt(data.detail || data.message);
          return; // nothing was created, nothing to roll back
        }
        throw new Error(JSON.stringify(data.errors ?? data));
      }

      const newUserId = data.data?.id ?? data.id;
      createdUserId = newUserId; // track in case we need to roll back

      if (customerRoleId && newUserId) {
        await apiFetch(`/api/v1/user/${newUserId}/remove-role/`, {
          method: 'POST',
          body:   JSON.stringify({ role_id: customerRoleId }),
        }).catch(() => {});
      }

      if (formData.role_id && newUserId) {
        const roleRes = await apiFetch(`/api/v1/user/${newUserId}/assign-role/`, {
          method: 'POST',
          body:   JSON.stringify({ role_id: formData.role_id }),
        });

        if (!roleRes.ok) {
          const roleData = await roleRes.json().catch(() => ({}));

          await apiFetch(`/api/v1/user/${newUserId}/delete-unassigned/`, {
            method: 'DELETE',
          }).catch(() => {});

          if (isLimitError(roleData)) {
            showUpgradePrompt(roleData.detail || roleData.message);
            return;
          }
          throw new Error(
            `Could not complete staff creation: ${roleData.detail || roleData.message || JSON.stringify(roleData)}`
          );
        }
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
    <div className="px-3 sm:px-4 md:px-6 lg:px-8 py-4 sm:py-6 space-y-4 sm:space-y-6 max-w-7xl mx-auto">
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between sm:items-center gap-3">
        <div>
          <h2 className="text-xl sm:text-2xl md:text-3xl font-bold text-[#513012] flex items-center gap-2">
            <Users className="w-5 h-5 sm:w-6 sm:h-6" /> Staff Management
          </h2>
          <p className="text-gray-500 text-xs sm:text-sm mt-0.5">Manage your restaurant team</p>
        </div>
        <Button
          onClick={() => {
            // Pre-check staff limit before opening the form
            if (staffLimit && staffLimit.limit != null && staffLimit.used >= staffLimit.limit) {
              showUpgradePrompt(`You have reached the staff limit (${staffLimit.used}/${staffLimit.limit}) for your current plan.`);
              return;
            }
            setEditingStaff(null);
            setIsModalOpen(true);
          }}
          className="bg-[#513012] hover:bg-[#3f250e] text-white flex items-center justify-center gap-2 w-full sm:w-auto text-sm"
        >
          <Plus className="w-4 h-4" /> Add New Staff
        </Button>
      </div>

      {/* Workforce tabs */}
      <div className="flex gap-1 overflow-x-auto rounded-xl border border-[#513012]/10 bg-white p-1">
        {([
          { key: 'staff' as const, label: 'Staff', icon: Users },
          { key: 'attendance' as const, label: 'Attendance', icon: UserCheck },
        ]).map(({ key, label, icon: Icon }) => (
         <button
  key={key}
  type="button"
  onClick={() => selectTab(key)}
  className={`inline-flex flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg px-3 py-2 text-xs font-semibold transition ${
    tab === key
      ? 'bg-[#513012] text-white shadow-sm'
      : 'text-[#513012] hover:bg-[#513012]/10'
  }`}
>
  <Icon className="h-3.5 w-3.5" /> {label}
</button>
        ))}
      </div>

     {tab === 'staff' && error && (
  <div className="p-3 sm:p-4 bg-red-50 border border-red-200 rounded-xl text-red-700 text-xs sm:text-sm flex items-center justify-between">
    <span>{error}</span>
    <button onClick={() => { setError(''); fetchStaff(); }} className="text-red-600 underline font-medium hover:text-red-800">
      Retry
    </button>
  </div>
)}

      {tab === 'attendance' && <AdminAttendanceBoard />}

      {tab === 'staff' && (
        <>
      {/* Table / Cards */}
      <Card className="shadow-sm hover:shadow-md transition-shadow">
        <CardHeader className="px-4 sm:px-6 pt-4 sm:pt-6 pb-2">
          <CardTitle className="text-sm sm:text-base flex items-center gap-2">
            <Users className="w-4 h-4 sm:w-5 sm:h-5 text-[#513012]" />
            All Staff Members ({staffList.length})
          </CardTitle>
        </CardHeader>
        <CardContent className="px-2 sm:px-6 pb-4 sm:pb-6">
          {loading ? (
            <div className="space-y-4">
              {/* Desktop Table Skeleton */}
              <div className="hidden sm:block">
                <div className="flex items-center gap-4 pb-4 border-b">
                  {[...Array(5)].map((_, i) => (
                    <Skeleton key={i} className="h-4 sm:h-5 w-20 sm:w-24 bg-gray-200" />
                  ))}
                </div>
                {[...Array(5)].map((_, i) => (
                  <div key={i} className="flex items-center gap-4 py-3 border-b border-gray-100">
                    <Skeleton className="h-4 sm:h-5 w-24 sm:w-32 bg-gray-200" />
                    <Skeleton className="h-4 w-32 sm:w-40 bg-gray-200" />
                    <Skeleton className="h-4 w-20 sm:w-28 bg-gray-200" />
                    <Skeleton className="h-5 sm:h-6 w-16 sm:w-20 bg-gray-200" />
                    <div className="flex gap-2 ml-auto">
                      <Skeleton className="h-7 sm:h-8 w-7 sm:w-8 rounded bg-gray-200" />
                      <Skeleton className="h-7 sm:h-8 w-7 sm:w-8 rounded bg-gray-200" />
                    </div>
                  </div>
                ))}
              </div>

              {/* Mobile Card Skeleton */}
              <div className="sm:hidden space-y-3">
                {[...Array(4)].map((_, i) => (
                  <div key={i} className="bg-white rounded-xl border border-gray-200 p-4">
                    <div className="flex items-start justify-between mb-2">
                      <div className="space-y-1.5">
                        <Skeleton className="h-4 w-32 bg-gray-200" />
                        <Skeleton className="h-3 w-40 bg-gray-200" />
                        <Skeleton className="h-3 w-24 bg-gray-200" />
                      </div>
                      <Skeleton className="h-5 w-16 bg-gray-200" />
                    </div>
                    <Skeleton className="h-4 w-24 bg-gray-200 mb-2" />
                    <div className="flex gap-2">
                      <Skeleton className="flex-1 h-8 bg-gray-200" />
                      <Skeleton className="flex-1 h-8 bg-gray-200" />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <>
              {/* Desktop Table View */}
              <div className="hidden sm:block overflow-x-auto">
                <Table className="min-w-[560px]">
                  <TableHeader>
                    <TableRow>
                      <TableHead className="text-xs">Name</TableHead>
                      <TableHead className="text-xs">Email</TableHead>
                      <TableHead className="text-xs">Phone</TableHead>
                      <TableHead className="text-xs">Role</TableHead>
                      {branchesEnabled && <TableHead className="text-xs">Branch</TableHead>}
                      <TableHead className="text-right text-xs">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {staffList.length === 0 ? (
                      <TableRow>
                        <TableCell colSpan={branchesEnabled ? 6 : 5} className="text-center py-8 sm:py-12 text-gray-400 text-sm">
                          No staff members yet. Add your first staff member!
                        </TableCell>
                      </TableRow>
                    ) : (
                      staffList.map((staff) => {
                        const isDetached = staff.restaurant === null;
                        const branchName =
                          staff.restaurant !== null && branchMap[staff.restaurant]
                            ? branchMap[staff.restaurant]
                            : staff.restaurant !== null && rootBranchId !== null && staff.restaurant === rootBranchId
                              ? 'Main Branch'
                              : null;
                        const needsReassign = isDetached || (!isDetached && branchName === null);
                        return (
                          <TableRow key={staff.id} className="hover:bg-gray-50 transition">
                            <TableCell className="font-medium text-sm">
                              <div>{staff.first_name} {staff.last_name}</div>
                              {liveSince[staff.id] ? (
                                <span className="mt-0.5 inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-emerald-700">
                                  <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-500" />
                                  Working now · since {formatClock(liveSince[staff.id])}
                                </span>
                              ) : null}
                            </TableCell>
                            <TableCell className="text-gray-600 text-sm">{staff.email}</TableCell>
                            <TableCell className="text-gray-600 text-sm">{staff.contact_no || '—'}</TableCell>
                            <TableCell>
                              <div className="flex flex-wrap gap-0.5">
                                {staff.roles?.length > 0 ? staff.roles.map(r => (
                                  <Badge key={r.id} variant="secondary" className="bg-[#513012] text-white text-[10px]">
                                    {r.name}
                                  </Badge>
                                )) : (
                                  <Badge variant="secondary" className="bg-gray-100 text-gray-500 text-[10px]">
                                    No role
                                  </Badge>
                                )}
                              </div>
                            </TableCell>
                            {branchesEnabled && (
                              <TableCell>
                                {isDetached ? (
                                  <Badge variant="secondary" className="bg-amber-50 text-amber-700 text-[10px]">
                                    Unassigned
                                  </Badge>
                                ) : (
                                  <Badge
                                    variant="secondary"
                                    className={`text-[10px] ${
                                      staff.restaurant === rootBranchId
                                        ? 'bg-[#513012]/10 text-[#513012]'
                                        : 'bg-blue-50 text-blue-700'
                                    }`}
                                  >
                                    {branchName ?? 'Main Branch'}
                                  </Badge>
                                )}
                              </TableCell>
                            )}
                            <TableCell className="text-right">
                              <div className="flex justify-end gap-1.5">
                                <Button variant="ghost" size="sm" className="h-7 w-7 sm:h-8 sm:w-8 p-0 text-[#513012] hover:text-[#3f250e] hover:bg-[#513012]/10"
                                  onClick={() => { setEditingStaff(staff); setIsModalOpen(true); }}
                                  title="Edit staff">
                                  <Pencil className="h-3.5 w-3.5" />
                                </Button>
                                {needsReassign && branchesEnabled && branches.length > 0 && (
                                  <Button variant="ghost" size="sm" className="h-7 w-7 sm:h-8 sm:w-8 p-0 text-green-600 hover:text-green-700 hover:bg-green-50"
                                    onClick={() => {
                                      setReassignUser({ id: staff.id, name: `${staff.first_name} ${staff.last_name}`.trim(), email: staff.email });
                                      setReassignModalOpen(true);
                                    }}
                                    title="Reassign to branch">
                                    <RefreshCw className="h-3.5 w-3.5" />
                                  </Button>
                                )}
                                <Button variant="ghost" size="sm" className="h-7 w-7 sm:h-8 sm:w-8 p-0 text-red-600 hover:text-red-700 hover:bg-red-50"
                                  onClick={() => (needsReassign ? handleDeleteUnassigned(staff.id) : handleDelete(staff.id))}
                                  title={needsReassign ? 'Delete unassigned user' : 'Delete staff'}>
                                  <Trash2 className="h-3.5 w-3.5" />
                                </Button>
                              </div>
                            </TableCell>
                          </TableRow>
                        );
                      })
                    )}
                  </TableBody>
                </Table>
              </div>

              {/* Mobile Card View */}
              <div className="sm:hidden">
                {staffList.length === 0 ? (
                  <div className="text-center py-8 text-gray-400 text-sm">
                    No staff members yet. Add your first staff member!
                  </div>
                ) : (
                  staffList.map((staff) => (
                    <StaffMobileCard
                      key={staff.id}
                      staff={staff}
                      branchesEnabled={branchesEnabled}
                      branchMap={branchMap}
                      rootBranchId={rootBranchId}
                      liveSince={liveSince[staff.id] ?? null}
                      onEdit={(s) => { setEditingStaff(s); setIsModalOpen(true); }}
                      onDelete={handleDelete}
                      onReassign={(s) => {
                        setReassignUser({ id: s.id, name: `${s.first_name} ${s.last_name}`.trim(), email: s.email });
                        setReassignModalOpen(true);
                      }}
                      onDeleteUnassigned={handleDeleteUnassigned}
                      branches={branches}
                    />
                  ))
                )}
              </div>
            </>
          )}
        </CardContent>
      </Card>

      <StaffModal
        isOpen={isModalOpen}
        onClose={() => { setIsModalOpen(false); setEditingStaff(null); 
            setError(''); 
        }}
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
        </>
      )}
    </div>
  );
}