'use client';

import { useEffect, useState } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Plus, Trash2, Pencil, CheckCircle2, AlertTriangle } from 'lucide-react';

const BASE_URL = process.env.NEXT_PUBLIC_API_URL;

interface MenuOption {
  id?: number;
  name: string;
  price: string;
  is_default: boolean;
}

interface OptionGroup {
  id?: number;
  name: string;
  is_required: boolean;
  allow_multiple: boolean;
  options: MenuOption[];
}

interface Props {
  menuId: number;
  menuName: string;
  isVeg: boolean | null;
  open: boolean;
  onClose: () => void;
  onSaved: (isVeg: boolean | null) => void;
  /**
   * Fired after an option group is created, edited or deleted. The backend
   * re-derives the item's base price from the starred default option, so the
   * caller must refetch the item to show the new price.
   */
  onChanged?: () => void;
}

function authHeaders(): Record<string, string> {
  const token = typeof window !== 'undefined' ? localStorage.getItem('access_token') : null;
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (token) headers['Authorization'] = `Bearer ${token}`;
  return headers;
}

const EMPTY_DRAFT: OptionGroup = {
  name: '',
  is_required: true,
  allow_multiple: false,
  options: [],
};

export default function MenuOptionsDialog({ menuId, menuName, isVeg, open, onClose, onSaved, onChanged }: Props) {
  const [groups, setGroups] = useState<OptionGroup[]>([]);
  const [veg, setVeg] = useState<boolean | null>(isVeg);
  const [loading, setLoading] = useState(false);
  const [savingVeg, setSavingVeg] = useState(false);
  const [savingGroup, setSavingGroup] = useState(false);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState<OptionGroup>({ ...EMPTY_DRAFT, options: [] });
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  useEffect(() => {
    if (!open || !menuId) return;
    setVeg(isVeg);
    setError('');
    setSuccess('');
    setEditing(false);
    setDraft({ ...EMPTY_DRAFT, options: [] });
    loadGroups();
  }, [open, menuId]);

  const loadGroups = async () => {
    setLoading(true);
    try {
      const res = await fetch(`${BASE_URL}/api/v1/menu-option-groups/?menu=${menuId}`, {
        headers: authHeaders(),
      });
      if (!res.ok) {
        setError(`Could not load option groups (server ${res.status}).`);
        return;
      }
      const data = await res.json();
      const rows = Array.isArray(data) ? data : data.results ?? [];
      setGroups(rows.map((g: any) => ({
        id: g.id,
        name: g.name,
        is_required: g.is_required,
        allow_multiple: g.allow_multiple,
        options: (g.options || []).map((o: any) => ({
          id: o.id,
          name: o.name,
          price: String(o.price ?? ''),
          is_default: !!o.is_default,
        })),
      })));
    } catch {
      setError('Network error loading option groups.');
    } finally {
      setLoading(false);
    }
  };

  const saveVeg = async (value: boolean | null) => {
    setSavingVeg(true);
    setError('');
    setSuccess('');
    try {
      const res = await fetch(`${BASE_URL}/api/v1/menu/${menuId}/`, {
        method: 'PATCH',
        headers: authHeaders(),
        body: JSON.stringify({ is_veg: value }),
      });
      if (!res.ok) {
        setError('Could not save veg/non-veg badge.');
        return;
      }
      setVeg(value);
      onSaved(value);
      setSuccess('Badge saved');
      setTimeout(() => setSuccess(''), 2000);
    } catch {
      setError('Network error saving badge.');
    } finally {
      setSavingVeg(false);
    }
  };

  const updateDraft = (patch: Partial<OptionGroup>) => setDraft((d) => ({ ...d, ...patch }));
  const setDraftOptions = (options: MenuOption[]) => updateDraft({ options });

  const addDraftOption = () =>
    setDraftOptions([
      ...draft.options,
      { name: '', price: '', is_default: draft.options.length === 0 },
    ]);

  const updateDraftOption = (idx: number, patch: Partial<MenuOption>) =>
    setDraftOptions(draft.options.map((o, i) => (i === idx ? { ...o, ...patch } : o)));

  // The default option's price becomes the item's base price (the price shown
  // in public places when the customer changes nothing), so exactly one option
  // per single-choice group is the default.
  const setDefaultDraftOption = (idx: number) =>
    setDraftOptions(draft.options.map((o, i) => ({ ...o, is_default: i === idx })));

  const removeDraftOption = (idx: number) =>
    setDraftOptions(draft.options.filter((_, i) => i !== idx));

  const startAdd = () => {
    setEditing(true);
    setError('');
    setDraft({ ...EMPTY_DRAFT, options: [] });
  };

  const startEdit = (g: OptionGroup) => {
    setEditing(true);
    setError('');
    setDraft({ ...g, options: g.options.map((o) => ({ ...o })) });
  };

  const cancelEdit = () => {
    setEditing(false);
    setError('');
    setDraft({ ...EMPTY_DRAFT, options: [] });
  };

  const saveGroup = async () => {
    if (!draft.name.trim()) {
      setError('Group name is required.');
      return;
    }
    const validOptions = draft.options.filter((o) => o.name.trim());
    if (validOptions.length === 0) {
      setError('Add at least one option with a name.');
      return;
    }
    const payload = {
      name: draft.name.trim(),
      is_required: draft.is_required,
      allow_multiple: draft.allow_multiple,
      options: validOptions.map((o) => ({
        name: o.name.trim(),
        price: o.price.trim() === '' ? '0.00' : o.price.trim(),
        is_default: !!o.is_default,
      })),
    };
    setSavingGroup(true);
    setError('');
    setSuccess('');
    try {
      let res: Response;
      if (draft.id) {
        res = await fetch(`${BASE_URL}/api/v1/menu-option-groups/${draft.id}/`, {
          method: 'PATCH',
          headers: authHeaders(),
          body: JSON.stringify(payload),
        });
      } else {
        res = await fetch(`${BASE_URL}/api/v1/menu-option-groups/`, {
          method: 'POST',
          headers: authHeaders(),
          body: JSON.stringify({ menu: menuId, ...payload }),
        });
      }
      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        const detail = errData.detail || errData.error || `Server error (${res.status})`;
        setError(`Could not save: ${detail}`);
        return;
      }
      setSuccess('Option group saved');
      setTimeout(() => setSuccess(''), 2000);
      setDraft({ ...EMPTY_DRAFT, options: [] });
      setEditing(false);
      loadGroups();
      // The starred default option drives the item's base price — refresh the
      // menu list so the price column and Edit Menu Item form agree.
      onChanged?.();
    } catch {
      setError('Network error saving group.');
    } finally {
      setSavingGroup(false);
    }
  };

  const deleteGroup = async (id: number, name: string) => {
    if (!window.confirm(`Delete the "${name}" option group and its options?`)) return;
    setError('');
    try {
      const res = await fetch(`${BASE_URL}/api/v1/menu-option-groups/${id}/`, {
        method: 'DELETE',
        headers: authHeaders(),
      });
      if (!res.ok) {
        setError('Could not delete group.');
        return;
      }
      setGroups((gs) => gs.filter((g) => g.id !== id));
      onChanged?.();
    } catch {
      setError('Network error deleting group.');
    }
  };

  return (
    <Dialog open={open} onOpenChange={(v) => { if (!v) onClose(); }}>
      <DialogContent className="sm:max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-secondary font-bold">
            Options &amp; Type — {menuName}
          </DialogTitle>
          <DialogDescription>
            Veg/non-veg badge and selectable variants (e.g. Half/Full, 1 pc/2 pc). The
            starred default option sets the item&apos;s base price — the price shown in
            public places. Customers pay for whichever option they pick (VAT added).
          </DialogDescription>
        </DialogHeader>

        {error && (
          <div className="flex items-start gap-2 p-3 rounded-xl text-xs bg-red-50 border border-red-200 text-red-700">
            <AlertTriangle size={14} className="shrink-0 mt-0.5" /> {error}
          </div>
        )}
        {success && (
          <div className="flex items-center gap-2 p-3 rounded-xl text-xs bg-green-50 border border-green-200 text-green-700">
            <CheckCircle2 size={14} /> {success}
          </div>
        )}

        {/* Veg / non-veg badge */}
        <div className="space-y-1.5">
          <Label className="text-xs font-semibold text-gray-600">Veg / Non-veg badge</Label>
          <div className="flex gap-2">
            {([
              { value: true, label: 'Veg', color: 'text-green-700 border-green-300 bg-green-50' },
              { value: false, label: 'Non-veg', color: 'text-red-700 border-red-300 bg-red-50' },
              { value: null, label: 'None', color: 'text-gray-600 border-gray-300 bg-gray-50' },
            ] as { value: boolean | null; label: string; color: string }[]).map((opt) => (
              <button
                key={String(opt.value)}
                onClick={() => saveVeg(opt.value)}
                disabled={savingVeg || veg === opt.value}
                className={`px-4 py-1.5 rounded-lg text-xs font-bold border transition-colors ${
                  veg === opt.value
                    ? opt.color + ' ring-2 ring-[#513012]/30'
                    : 'border-gray-200 text-gray-500 hover:border-gray-300'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        {/* Existing groups */}
        <div className="space-y-2">
          <Label className="text-xs font-semibold text-gray-600">Option groups</Label>
          {loading && <p className="text-xs text-gray-400">Loading…</p>}
          {!loading && groups.length === 0 && !editing && (
            <p className="text-xs text-gray-400 rounded-xl border border-dashed border-gray-200 p-3">
              No option groups yet. Add one to offer choices like size, pieces, or veg/non-veg.
            </p>
          )}
          {groups.map((g) => (
            <div key={g.id} className="rounded-xl border border-gray-200 p-3">
              <div className="flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-gray-800 truncate">{g.name}</p>
                  <p className="text-[11px] text-gray-400">
                    {g.is_required ? 'Required' : 'Optional'}
                    {g.allow_multiple ? ' · multi-select' : ' · single choice'}
                  </p>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <Button variant="ghost" size="sm" className="h-7 w-7 p-0" onClick={() => startEdit(g)} title="Edit group">
                    <Pencil className="h-3.5 w-3.5" />
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    className="h-7 w-7 p-0 text-red-500 hover:text-red-700 hover:bg-red-50"
                    onClick={() => g.id != null && deleteGroup(g.id, g.name)}
                    title="Delete group"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </Button>
                </div>
              </div>
              <div className="mt-2 space-y-1">
                {g.options.map((o) => (
                  <div key={o.id ?? o.name} className="flex items-center justify-between text-xs text-gray-600">
                    <span>
                      {o.is_default && !g.allow_multiple ? '★ ' : ''}
                      {o.name}
                    </span>
                    <span className="font-semibold text-gray-800">Rs. {o.price}</span>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>

        {/* Add button */}
        {!editing && (
          <Button
            variant="outline"
            className="w-full border-dashed text-secondary"
            onClick={startAdd}
          >
            <Plus className="h-4 w-4 mr-1" /> Add option group
          </Button>
        )}

        {/* Editor */}
        {editing && (
          <div className="rounded-xl border border-[#513012]/30 bg-amber-50/40 p-3 space-y-3">
            <div className="flex items-center justify-between">
              <p className="text-xs font-bold uppercase tracking-widest text-secondary">
                {draft.id ? 'Edit group' : 'New group'}
              </p>
              <Button variant="ghost" size="sm" className="h-7 px-2" onClick={cancelEdit}>
                Cancel
              </Button>
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs font-semibold text-gray-600">Group name</Label>
              <Input
                value={draft.name}
                onChange={(e) => updateDraft({ name: e.target.value })}
                placeholder="e.g. Size, Pieces, Type"
                className="h-9 text-sm"
              />
            </div>

            <div className="flex items-center justify-between rounded-lg border border-gray-200 bg-white px-3 py-2">
              <span className="text-xs font-medium text-gray-700">Required (customer must choose)</span>
              <Switch checked={draft.is_required} onCheckedChange={(v) => updateDraft({ is_required: v })} />
            </div>
            <div className="flex items-center justify-between rounded-lg border border-gray-200 bg-white px-3 py-2">
              <span className="text-xs font-medium text-gray-700">Allow multiple selections</span>
              <Switch checked={draft.allow_multiple} onCheckedChange={(v) => updateDraft({ allow_multiple: v })} />
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs font-semibold text-gray-600">Options (the starred default sets the base price; each option&apos;s price is what the customer pays when chosen)</Label>
              {draft.options.length === 0 && (
                <p className="text-[11px] text-gray-400">No options yet.</p>
              )}
              {draft.options.map((o, idx) => (
                <div key={idx} className="flex items-center gap-2">
                  {!draft.allow_multiple && (
                    <button
                      type="button"
                      onClick={() => setDefaultDraftOption(idx)}
                      title="Make this the default option (its price becomes the item's base price)"
                      className={`h-9 w-8 shrink-0 rounded-lg border text-base leading-none ${
                        o.is_default
                          ? 'border-[#513012] bg-amber-100 text-[#513012]'
                          : 'border-gray-200 text-gray-300 hover:border-gray-300'
                      }`}
                    >
                      {o.is_default ? '★' : '☆'}
                    </button>
                  )}
                  <Input
                    value={o.name}
                    onChange={(e) => updateDraftOption(idx, { name: e.target.value })}
                    placeholder="e.g. Half"
                    className="h-9 flex-1 text-sm"
                  />
                  <div className="flex items-center gap-1">
                    <span className="text-xs text-gray-400">Rs.</span>
                    <Input
                      value={o.price}
                      onChange={(e) => updateDraftOption(idx, { price: e.target.value })}
                      placeholder="100"
                      className="h-9 w-20 text-sm"
                    />
                  </div>
                  <Button
                    variant="ghost"
                    size="sm"
                    className="h-9 w-9 p-0 text-red-500 hover:text-red-700 hover:bg-red-50"
                    onClick={() => removeDraftOption(idx)}
                    title="Remove option"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </Button>
                </div>
              ))}
              <Button variant="outline" size="sm" className="text-xs text-secondary" onClick={addDraftOption}>
                <Plus className="h-3.5 w-3.5 mr-1" /> Add option
              </Button>
            </div>

            <Button className="w-full bg-[#513012] hover:bg-[#7a4820] text-white" onClick={saveGroup} disabled={savingGroup}>
              {savingGroup ? 'Saving…' : draft.id ? 'Save changes' : 'Create group'}
            </Button>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}