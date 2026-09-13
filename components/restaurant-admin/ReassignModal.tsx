'use client';

import { useState } from 'react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { ArrowRight, User, Building2, Loader2, CheckCircle2 } from 'lucide-react';

interface Branch {
  id: number;
  name: string;
  city: string;
  is_root?: boolean;
}

interface ReassignModalProps {
  isOpen: boolean;
  onClose: () => void;
  user: { id: number; name: string; email: string } | null;
  branches: Branch[];
  onReassign: (userId: number, branchId: number) => Promise<void>;
}

export default function ReassignModal({ isOpen, onClose, user, branches, onReassign }: ReassignModalProps) {
  const [selectedBranch, setSelectedBranch] = useState<number | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async () => {
    if (!user || !selectedBranch) return;
    setSubmitting(true);
    try {
      await onReassign(user.id, selectedBranch);
      setSelectedBranch(null);
      onClose();
    } finally {
      setSubmitting(false);
    }
  };

  const selectedBranchName = branches.find(b => b.id === selectedBranch)?.name;

  return (
    <Dialog open={isOpen} onOpenChange={(open) => { if (!open) { onClose(); setSelectedBranch(null); } }}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-lg">
            <div className="w-9 h-9 rounded-full bg-green-50 flex items-center justify-center">
              <ArrowRight className="w-5 h-5 text-green-600" />
            </div>
            Reassign User
          </DialogTitle>
          <DialogDescription className="text-sm text-gray-500">
            Assign this user to a branch so they can manage it.
          </DialogDescription>
        </DialogHeader>

        {user && (
          <div className="bg-gray-50 rounded-xl p-4 border border-gray-100">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-full bg-amber-100 flex items-center justify-center shrink-0">
                <User className="w-5 h-5 text-amber-600" />
              </div>
              <div className="min-w-0">
                <p className="font-medium text-gray-900 truncate">{user.name}</p>
                <p className="text-xs text-gray-500 truncate">{user.email}</p>
              </div>
              <Badge variant="secondary" className="bg-amber-50 text-amber-700 shrink-0 ml-auto">
                Unassigned
              </Badge>
            </div>
          </div>
        )}

        <div className="space-y-2">
          <label className="text-sm font-medium text-gray-700 flex items-center gap-1.5">
            <Building2 className="w-4 h-4 text-gray-400" />
            Select Branch
          </label>
          <div className="grid gap-2 max-h-48 overflow-y-auto pr-1">
            {branches.map((branch) => (
              <button
                key={branch.id}
                type="button"
                onClick={() => setSelectedBranch(branch.id)}
                className={`
                  w-full text-left p-3 rounded-xl border-2 transition-all duration-200
                  ${selectedBranch === branch.id
                    ? 'border-green-500 bg-green-50 shadow-sm'
                    : 'border-gray-100 bg-white hover:border-gray-200 hover:bg-gray-50'
                  }
                `}
              >
                <div className="flex items-center gap-3">
                  <div className={`
                    w-8 h-8 rounded-lg flex items-center justify-center shrink-0
                    ${selectedBranch === branch.id ? 'bg-green-100' : 'bg-gray-100'}
                  `}>
                    <Building2 className={`w-4 h-4 ${selectedBranch === branch.id ? 'text-green-600' : 'text-gray-400'}`} />
                  </div>
                  <div className="min-w-0">
                    <p className={`text-sm font-medium ${selectedBranch === branch.id ? 'text-green-900' : 'text-gray-900'}`}>
                      {branch.is_root ? `${branch.name} (Main Branch)` : branch.name}
                    </p>
                    <p className="text-xs text-gray-400">{branch.city}</p>
                  </div>
                  {selectedBranch === branch.id && (
                    <CheckCircle2 className="w-5 h-5 text-green-500 shrink-0 ml-auto" />
                  )}
                </div>
              </button>
            ))}
          </div>
          {branches.length === 0 && (
            <p className="text-sm text-gray-400 text-center py-4">No branches available.</p>
          )}
        </div>

        <DialogFooter className="gap-2 sm:gap-0">
          <Button variant="outline" onClick={onClose} disabled={submitting}>
            Cancel
          </Button>
          <Button
            onClick={handleSubmit}
            disabled={!selectedBranch || submitting}
            className="bg-green-600 hover:bg-green-700 text-white"
          >
            {submitting ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                Assigning...
              </>
            ) : (
              <>
                <ArrowRight className="w-4 h-4" />
                Assign to {selectedBranchName || '...'}
              </>
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
