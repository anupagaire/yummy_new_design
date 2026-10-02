// Restaurant `amenities` is stored as a JSON list on the backend
// (e.g. ["WiFi", "Parking"]), but legacy/admin free-text submissions may be a
// delimited string (e.g. "WiFi, Parking, AC"). Normalise both shapes here so
// components never call string methods on an array (or render an array as text).

/** Normalise amenities into a clean, de-duplicated list of non-empty strings. */
export function amenityList(raw: unknown): string[] {
  const parts: string[] = Array.isArray(raw)
    ? raw.map((a) => String(a ?? ''))
    : typeof raw === 'string'
      ? raw.split(/[,;.|/\n]+/)
      : []

  return [...new Set(parts.map((a) => a.trim()).filter(Boolean))]
}

/** Human-readable amenities text, or null when there are none. */
export function amenityText(raw: unknown, separator = ' · '): string | null {
  const list = amenityList(raw)
  return list.length > 0 ? list.join(separator) : null
}
