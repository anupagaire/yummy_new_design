'use client'

import { MapPin, ExternalLink, Building2 } from 'lucide-react'
import Link from 'next/link'

interface Branch {
  id: number
  name: string
  address: string
  city: string
}

interface Props {
  branches: Branch[]
  brandSlug: string
}

/**
 * Branch locations section displayed on the public brand page
 * (`/restaurants/<slug>`). Shows when the brand has 1+ active branches.
 *
 * Each branch links to its own menu page on the main domain (not the
 * custom-domain enterprise site) so QR ordering works per-branch.
 */
export default function BranchLocations({ branches, brandSlug }: Props) {
  if (!branches || branches.length === 0) return null

  return (
    <section className="max-w-325 mx-auto px-4 sm:px-6 py-8">
      <div className="flex items-center gap-3 mb-6">
        <div className="w-9 h-9 rounded-xl bg-accent-50 flex items-center justify-center">
          <Building2 className="w-5 h-5 text-accent-600" />
        </div>
        <div>
          <h2 className="text-xl font-bold text-gray-900">Our Locations</h2>
          <p className="text-sm text-gray-500">
            {branches.length} branch{branches.length !== 1 ? 'es' : ''} available
          </p>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {branches.map(branch => (
          <div
            key={branch.id}
            className="bg-white rounded-2xl border border-gray-100 p-5 hover:shadow-md transition-shadow"
          >
            <div className="flex items-start gap-3 mb-3">
              <div className="w-8 h-8 rounded-lg bg-accent-50 flex items-center justify-center shrink-0">
                <MapPin className="w-4 h-4 text-accent-600" />
              </div>
              <div className="min-w-0">
                <h3 className="font-semibold text-gray-900 truncate">{branch.name}</h3>
                <p className="text-xs text-gray-400 truncate">{branch.city}</p>
              </div>
            </div>

            <p className="text-sm text-gray-500 mb-4 line-clamp-2">{branch.address}</p>

            <Link
              href={`/menu?branch=${branch.id}`}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-accent-600 hover:text-accent-700 transition-colors"
            >
              View Menu
              <ExternalLink className="w-3 h-3" />
            </Link>
          </div>
        ))}
      </div>
    </section>
  )
}
