// app/demo/page.tsx
import VideoEmbed from '@/components/VideoEmbed'
import Link from 'next/link'
import { ArrowRight } from 'lucide-react'

export default function DemoPage() {
  return (
    <main className="min-h-screen bg-[#FAF9F6] py-16 px-6">
      <div className="max-w-4xl mx-auto text-center">
        <p className="text-[#C98A2E] text-xs font-semibold uppercase tracking-widest mb-3">
          Live Demo
        </p>
        <h1 className="font-serif text-3xl sm:text-4xl text-[#241C15] mb-4">
          See YummyNepal in action
        </h1>
        <p className="text-[#241C15]/60 mb-8 max-w-xl mx-auto">
          Watch how restaurant owners manage their menu, QR codes, and orders —
          all from one dashboard.
        </p>

        <VideoEmbed videoId="x9RMbKLDQfM" />

        <div className="mt-10">
          <Link
            href="/register"
            className="inline-flex items-center gap-2 bg-[#241C15] hover:bg-[#171009] text-white px-6 py-3 rounded-md font-semibold transition-colors"
          >
            Register your restaurant <ArrowRight size={18} />
          </Link>
        </div>
      </div>
    </main>
  )
}