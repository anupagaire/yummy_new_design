const PLACEHOLDER_COUNT = 110;


export function getPlaceholderImage(id: number): string {
  const index = (id % PLACEHOLDER_COUNT) + 1;
  return `/placeholders/restaurant-${index}.jpg`;
}