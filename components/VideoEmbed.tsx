'use client'

interface VideoEmbedProps {
  /** YouTube video ID (the part after `v=` or `embed/`) */
  videoId: string
  title?: string
  className?: string
}

export default function VideoEmbed({
  videoId,
  title = 'YummyNepal — Owner Walkthrough',
  className = '',
}: VideoEmbedProps) {
  return (
    <div
      className={`relative w-full overflow-hidden rounded-xl border border-[#241C15]/10 bg-black shadow-sm ${className}`}
      style={{ aspectRatio: '16 / 9' }}
    >
      <iframe
        src={`https://www.youtube.com/embed/${videoId}?rel=0&modestbranding=1`}
        title={title}
        allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
        referrerPolicy="strict-origin-when-cross-origin"
        allowFullScreen
        loading="lazy"
        className="absolute inset-0 w-full h-full"
        style={{ border: 0 }}
      />
    </div>
  )
}