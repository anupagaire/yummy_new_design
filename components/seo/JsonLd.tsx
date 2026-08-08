/**
 * Server-safe JSON-LD renderer.
 *
 * Emits a <script type="application/ld+json"> tag for the given object and
 * renders nothing when `data` is null/undefined, so pages can inline it
 * unconditionally. Server components only — for metadata/structured data
 * that must be present in the initial HTML for crawlers.
 */
export default function JsonLd({
  data,
}: {
  data: Record<string, unknown> | null | undefined;
}) {
  if (!data) return null;
  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: JSON.stringify(data) }}
    />
  );
}
