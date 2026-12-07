const PLACEHOLDER_COUNT = 15;

/** Deterministic pick so the same restaurant always shows the same
 * placeholder (based on its id) instead of flickering between renders. */
export function getPlaceholderImage(id: number): string {
  const index = (id % PLACEHOLDER_COUNT) + 1;
  return `/placeholders/restaurant-${index}.jpg`;
}