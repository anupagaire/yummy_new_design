'use client';

import { useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import {
  Dialog, DialogContent, DialogDescription, DialogFooter,
  DialogHeader, DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Loader2 } from 'lucide-react';
import { getErrorMessage } from '@/lib/errors';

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
  /** True when an attendance check-in PIN is on file (the PIN itself is never sent). */
  has_attendance_pin?: boolean;
}

interface Branch {
  id: number;
  name: string;
  city: string;
  is_root?: boolean;
}

interface StaffModalProps {
  isOpen: boolean;
  onClose: () => void;
  editingStaff: Staff | null;
  onSubmit: (data: any) => void;
  submitting: boolean;
  roles: Role[];
  branches?: Branch[];
  defaultBranchId?: number | null;
  error?: string; 
  onClearError?: () => void; 
}

export default function StaffModal({
  isOpen, onClose, editingStaff, onSubmit, submitting, roles, branches, defaultBranchId,
  error: externalError, onClearError,
}: StaffModalProps) {
  const [error, setError] = useState('');

  const [formData, setFormData] = useState({
    first_name: '',
    last_name: '',
    email: '',
    contact_no: '',
    password1: '',
    /** Attendance clock PIN. Blank means "no change" — never a silent clear. */
    attendance_pin: '',
    /** Explicit "remove the PIN on file" (only honoured when the box is ticked). */
    clear_pin: false,
    role_id: null as number | null,
    branch_id: null as number | null,
  });

  useEffect(() => {
    if (!isOpen) return;
    setError('');
    if (editingStaff) {
      setFormData({
        first_name: editingStaff.first_name || '',
        last_name:  editingStaff.last_name  || '',
        email:      editingStaff.email      || '',
        contact_no: editingStaff.contact_no || '',
        password1:  '',
        attendance_pin: '',
        clear_pin: false,
        role_id:    editingStaff.roles?.[0]?.id ?? null,
        branch_id:  editingStaff.restaurant ?? defaultBranchId ?? null,
      });
    } else {
      // Default new staff to the Main Branch (root) when the caller did not
      // pass one — a branch-less restaurant has no other valid target.
      const rootId = branches?.find(b => b.is_root)?.id ?? null;
      setFormData({
        first_name: '', last_name: '', email: '',
        contact_no: '', password1: '', attendance_pin: '', clear_pin: false,
        role_id: null,
        branch_id: defaultBranchId ?? rootId ?? null,
      });
    }
  }, [isOpen, editingStaff, defaultBranchId, branches]);

 const handleSubmit = (e: React.FormEvent) => {
  e.preventDefault();
  setError('');
  if (!formData.first_name || !formData.email) {
    setError('First name and email are required');
    return;
  }
  if (!editingStaff && !formData.password1) {
    setError('Password is required for new staff');
    return;
  }
  if (!formData.role_id) {
    setError('Please select a role');
    return;
  }
  // The server enforces this too (4–8 digits); catching it here saves a round trip.
  if (formData.attendance_pin && !/^\d{4,8}$/.test(formData.attendance_pin)) {
    setError('The attendance PIN must be 4 to 8 digits.');
    return;
  }
  onSubmit(formData);
};

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="text-secondary">
            {editingStaff ? 'Edit Staff Member' : 'Add New Staff Member'}
          </DialogTitle>
          <DialogDescription>
            {editingStaff
              ? 'Update staff details and role.'
              : 'Create a new staff account and assign a role.'}
          </DialogDescription>
      {(error || externalError) && (
  <div className="animate-in slide-in-from-top-2 duration-300">
    <div className="relative px-4 py-3 rounded-xl border-2 border-red-500/70 bg-red-50 shadow-xl shadow-red-500/20">
      <div className="flex items-start gap-3">
        <div className="flex-shrink-0 mt-0.5">
          <div className="w-6 h-6 rounded-full bg-red-500 flex items-center justify-center shadow-sm shadow-red-500/30">
            <svg className="w-4 h-4 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
          </div>
        </div>
        <div className="flex-1">
          <p className="font-semibold text-sm text-red-800">Error</p>
          <p className="text-sm text-red-700 mt-0.5">{error || externalError}</p>
        </div>
        <button 
          onClick={() => {
            setError('');
            if (onClearError) onClearError();
          }}
          className="flex-shrink-0 p-1.5 rounded-lg hover:bg-red-100 transition-colors"
          aria-label="Close error"
        >
          <svg className="w-4 h-4 text-red-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M6 18L18 6M6 6l12 12" />
          </svg>
        </button>
      </div>
    </div>
  </div>
)}
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">

          {/* Name */}
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <Label>First Name <span className="text-red-500">*</span></Label>
              <Input required value={formData.first_name}
                onChange={e => setFormData({ ...formData, first_name: e.target.value })} />
            </div>
            <div className="space-y-1">
              <Label>Last Name</Label>
              <Input value={formData.last_name}
                onChange={e => setFormData({ ...formData, last_name: e.target.value })} />
            </div>
          </div>

          {/* Email */}
          <div className="space-y-1">
            <Label>Email <span className="text-red-500">*</span></Label>
            <Input required type="email" value={formData.email}
              disabled={!!editingStaff}
              onChange={e => setFormData({ ...formData, email: e.target.value })} />
          </div>

          {/* Phone */}
          <div className="space-y-1">
            <Label>Phone</Label>
         <Input 
  placeholder="+977 98XXXXXXXX" 
  value={formData.contact_no}
  onChange={(e) => {
    const val = e.target.value;
    if (!val.startsWith('+977 ')) {
      setFormData({ ...formData, contact_no: '+977 ' });
    } else {
      setFormData({ ...formData, contact_no: val });
    }
  }}
  onFocus={() => {
    if (!formData.contact_no) {
      setFormData({ ...formData, contact_no: '+977 ' });
    }
  }}
/>
          </div>

          <div className="space-y-1">
            <Label>
              {editingStaff ? 'New Password (blank = no change)' : 'Password'}
              {!editingStaff && <span className="text-red-500"> *</span>}
            </Label>
            <Input type="password" value={formData.password1}
              placeholder={editingStaff ? 'Leave blank to keep current' : 'Min 8 characters'}
              minLength={!editingStaff ? 8 : undefined}
              required={!editingStaff}
              onChange={e => setFormData({ ...formData, password1: e.target.value })} />
          </div>

          {/* Optional attendance clock PIN. It is write-only — the API never
              returns it, only whether one is on file — so editing a staff member
              without touching this box leaves their PIN exactly as it was. */}
          <div className="space-y-1">
            <Label>Attendance check-in PIN (optional)</Label>
            <Input
              value={formData.attendance_pin}
              onChange={e =>
                setFormData({
                  ...formData,
                  attendance_pin: e.target.value.replace(/\D/g, '').slice(0, 8),
                  // Typing a new PIN supersedes a pending removal.
                  clear_pin: e.target.value ? false : formData.clear_pin,
                })
              }
              inputMode="numeric"
              autoComplete="off"
              placeholder="4–8 digits"
            />
            <p className="text-[11px] text-gray-400">
              Used only when the restaurant requires a PIN to clock in or out. A staff member with no
              PIN is still allowed to check in — the record is flagged for review. Leave blank to keep
              the current PIN.
            </p>
            {editingStaff?.has_attendance_pin && !formData.clear_pin && (
              <label className="flex items-center gap-2 pt-1 text-[11px] text-gray-500">
                <input
                  type="checkbox"
                  checked={formData.clear_pin}
                  onChange={e => setFormData({ ...formData, clear_pin: e.target.checked, attendance_pin: '' })}
                  className="accent-secondary"
                />
                Remove the PIN currently on file
              </label>
            )}
          </div>

          <div className="space-y-2">
            <Label>Role <span className="text-red-500">*</span></Label>
            {roles.length === 0 ? (
              <p className="text-sm text-secondary">Loading roles...</p>
            ) : (
              <div className="space-y-2">
                {roles.map(role => (
                  <label key={role.id}
                    className={`flex items-center gap-3 p-3 rounded-xl cursor-pointer border transition-all ${
                      formData.role_id === role.id
                        ? 'border-secondary bg-secondary/5'
                        : 'border-gray-200 hover:border-secondary/40'
                    }`}>
                    <input type="radio" name="role" value={role.id}
                      checked={formData.role_id === role.id}
                      onChange={() => setFormData({ ...formData, role_id: role.id })}
                      className="accent-secondary" />
                    <p className="font-semibold text-sm text-gray-800">{role.name}</p>
                  </label>
                ))}
              </div>
            )}
          </div>

          {branches && branches.length > 0 && (
            <div className="space-y-1">
              <Label>Assign to Branch</Label>
              <select
                value={formData.branch_id ?? ''}
                onChange={e => setFormData({ ...formData, branch_id: e.target.value ? Number(e.target.value) : null })}
                className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-secondary/20 focus:border-secondary/40"
              >
                {!branches.some(b => b.is_root) && (
                  <option value="">Main Branch</option>
                )}
                {branches.map(b => (
                  <option key={b.id} value={b.id}>
                    {b.is_root ? `${b.name} (Main Branch)` : `${b.name} — ${b.city}`}
                  </option>
                ))}
              </select>
              <p className="text-[11px] text-gray-400">
                Main Branch is the restaurant's original location. Assign a specific branch to scope this
                staff member to one location.
              </p>
            </div>
          )}

          <DialogFooter className="pt-2">
            <Button type="button" variant="outline" onClick={onClose} disabled={submitting}>
              Cancel
            </Button>
            <Button type="submit" disabled={submitting || !formData.role_id}
              className="bg-secondary hover:bg-secondary">
              {submitting
                ? <><Loader2 className="mr-2 h-4 w-4 animate-spin" /> Saving…</>
                : editingStaff ? '✓ Save Changes' : '✓ Create Staff'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}