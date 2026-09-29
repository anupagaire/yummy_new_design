'use client'

import { useState } from 'react'
import { MapPin, ChevronDown, Check } from 'lucide-react'
import { useHydrated } from '@/hooks/useHydrated'

interface Branch {
  id: number
  name: string
  address: string
  city: string
}

interface Props {
  branches: Branch[]
  /** Current restaurant (brand) data — used as the "All Locations" default */
  brandName: string
}

const STORAGE_KEY = 'enterprise_branch_id'

/**
 * Compact branch/location selector for the enterprise website.
 *
 * Only renders when the brand has 2+ active branches.  Selection is
 * persisted in localStorage so navigating between pages keeps the
 * chosen branch.  The selected branch id is stored as
 * `enterprise_branch_id` (separate from the admin `branch_id` key).
 */
export default function BranchLocationPicker({ branches, brandName }: Props) {
  const [selectedId, setSelectedId] = useState<number | null>(() => {
    if (typeof window === 'undefined') return null
    const stored = localStorage.getItem(STORAGE_KEY)
    return stored ? Number(stored) : null
  })
  const [open, setOpen] = useState(false)
  // The stored id only exists on the client, so the trigger's label has to stay
  // on the server-rendered "(All)" until hydration is done. The dropdown itself
  // only opens on click, so its checkmarks need no gate.
  const hydrated = useHydrated()

  // Don't render if there are fewer than 2 branches
  if (!branches || branches.length < 2) return null

  const selected = selectedId ? branches.find(b => b.id === selectedId) : null

  const handleSelect = (id: number | null) => {
    setSelectedId(id)
    if (id === null) {
      localStorage.removeItem(STORAGE_KEY)
    } else {
      localStorage.setItem(STORAGE_KEY, String(id))
    }
    setOpen(false)
    // Reload to re-render pages with the new branch context
    window.location.reload()
  }

  return (
    <div className="relative">
      <button
        onClick={() => setOpen(o => !o)}
        className="flex items-center gap-2 px-3 py-1.5 text-xs font-medium rounded-full border transition-colors hover:bg-primary/5"
        style={{ borderColor: 'rgba(200,145,74,0.25)', color: 'rgba(200,145,74,0.8)' }}
      >
        <MapPin className="w-3.5 h-3.5" />
        <span className="max-w-[140px] truncate">
          {hydrated && selected ? selected.name : `${brandName} (All)`}
        </span>
        <ChevronDown className={`w-3 h-3 transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>

      {open && (
        <>
          <div className="fixed inset-0 z-40" onClick={() => setOpen(false)} />
          <div className="absolute right-0 mt-2 w-56 bg-white rounded-xl shadow-xl border border-gray-100 py-1 z-50 max-h-64 overflow-y-auto">
            {/* "All Locations" option */}
            <button
              onClick={() => handleSelect(null)}
              className="w-full px-3 py-2 text-left text-sm flex items-center gap-2 hover:bg-gray-50 transition-colors"
            >
              <MapPin className="w-4 h-4 text-gray-400 shrink-0" />
              <span className="flex-1 truncate font-medium">{brandName} (All)</span>
              {selectedId === null && <Check className="w-4 h-4 text-secondary shrink-0" />}
            </button>

            <div className="border-t border-gray-100 my-1" />

            {branches.map(branch => (
              <button
                key={branch.id}
                onClick={() => handleSelect(branch.id)}
                className="w-full px-3 py-2 text-left text-sm flex items-center gap-2 hover:bg-gray-50 transition-colors"
              >
                <MapPin className="w-4 h-4 text-gray-400 shrink-0" />
                <div className="flex-1 min-w-0">
                  <p className="truncate font-medium">{branch.name}</p>
                  <p className="truncate text-xs text-gray-400">{branch.city}</p>
                </div>
                {selectedId === branch.id && <Check className="w-4 h-4 text-secondary shrink-0" />}
              </button>
            ))}
          </div>
        </>
      )}
    </div>
  )
}

/**
 * Read the currently selected branch id from localStorage.
 * Returns null when "All Locations" is selected or on the server.
 */
export function getSelectedBranchId(): number | null {
  if (typeof window === 'undefined') return null
  const stored = localStorage.getItem(STORAGE_KEY)
  return stored ? Number(stored) : null
}
