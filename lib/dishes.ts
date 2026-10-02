import { toSlug, toLegacySlug } from '@/lib/slug';

/**
 * Demand-driven dish landing pages (`/dishes/[dish]`).
 *
 * Search engines need a page per popular dish query — "momo near me",
 * "best chowmein in Kathmandu" — which no client-rendered search page can
 * provide. Each dish is a curated entry (so we control the wording and can
 * reject junk) resolved against the live menu-search API, which already
 * returns the flattened restaurant name/city this page needs.
 *
 * Adding a dish here creates a new indexable page + sitemap entry, no other
 * code changes required.
 */

const BASE_URL = process.env.NEXT_PUBLIC_API_URL ?? '';
const REVALIDATE = 3600;

export interface DishDefinition {
  /** URL slug, e.g. `momo`. */
  slug: string;
  /** Display name, e.g. `Momo`. */
  name: string;
  /** Plural/alias terms the menu item name is matched against. */
  terms: string[];
  /** Query sent to the menu-search API (the most specific term). */
  query: string;
  /** Unique intro copy so the page isn't boilerplate. */
  blurb: string;
  emoji: string;
}

export const DISHES: DishDefinition[] = [
  {
    slug: 'momo',
    name: 'Momo',
    terms: ['momo', 'momos', 'dumpling', 'dumplings'],
    query: 'momo',
    blurb:
      'Steamed, fried or jhol — momo is Nepal’s most ordered snack. Compare fillings and prices across restaurants.',
    emoji: '🥟',
  },
  {
    slug: 'chowmein',
    name: 'Chowmein',
    terms: ['chowmein', 'chow mein', 'chowmin', 'noodles'],
    query: 'chowmein',
    blurb:
      'Wok-tossed noodles with veg, chicken or buff. See where each plate is cheapest before you order.',
    emoji: '🍜',
  },
  {
    slug: 'thukpa',
    name: 'Thukpa',
    terms: ['thukpa', 'thukpaa', 'noodle soup'],
    query: 'thukpa',
    blurb:
      'The Himalayan noodle soup that warms Kathmandu winters. Compare broths and portion prices.',
    emoji: '🍲',
  },
  {
    slug: 'sekuwa',
    name: 'Sekuwa',
    terms: ['sekuwa', 'sekuwaa', 'grilled meat'],
    query: 'sekuwa',
    blurb:
      'Smoky, char-grilled meat from the Nepali hills. Find the restaurants that grill it best.',
    emoji: '🍢',
  },
  {
    slug: 'pizza',
    name: 'Pizza',
    terms: ['pizza', 'pizzas'],
    query: 'pizza',
    blurb:
      'From wood-fired Neapolitan to loaded Nepali toppings — compare pizza prices across the city.',
    emoji: '🍕',
  },
  {
    slug: 'burger',
    name: 'Burger',
    terms: ['burger', 'burgers', 'cheeseburger'],
    query: 'burger',
    blurb:
      'Beef, chicken or veg patties between soft buns. See ratings and prices side by side.',
    emoji: '🍔',
  },
  {
    slug: 'biryani',
    name: 'Biryani',
    terms: ['biryani', 'biriyani', 'briyani'],
    query: 'biryani',
    blurb:
      'Fragrant, layered rice with spiced meat or vegetables. Compare portion sizes and prices.',
    emoji: '🍛',
  },
  {
    slug: 'coffee',
    name: 'Coffee',
    terms: ['coffee', 'espresso', 'cappuccino', 'latte', 'americano'],
    query: 'coffee',
    blurb:
      'Espresso, cappuccino and cold brew across Nepal’s cafés — find your next cup.',
    emoji: '☕',
  },
  {
    slug: 'pasta',
    name: 'Pasta',
    terms: ['pasta', 'spaghetti', 'penne', 'fettuccine', 'carbonara'],
    query: 'pasta',
    blurb:
      'Creamy or tomato-based, with veg or chicken — compare pasta menus and prices.',
    emoji: '🍝',
  },
  {
    slug: 'ice-cream',
    name: 'Ice Cream',
    terms: ['ice cream', 'icecream', 'gelato', 'sundae'],
    query: 'ice cream',
    blurb:
      'Scoops, sundaes and gelato. Find the dessert counters with the best-rated scoops.',
    emoji: '🍨',
  },
  {
    slug: 'sandwich',
    name: 'Sandwich',
    terms: ['sandwich', 'sandwiches', 'panini', 'club sandwich'],
    query: 'sandwich',
    blurb:
      'Toasted, stacked and quick — compare sandwich fillings, sides and prices.',
    emoji: '🥪',
  },
  {
    slug: 'curry',
    name: 'Curry',
    terms: ['curry', 'curries'],
    query: 'curry',
    blurb:
      'Nepali, Indian and Continental curries with rice or naan. See prices across restaurants.',
    emoji: '🍛',
  },
];

export function getDishDefinition(slug: string): DishDefinition | null {
  return (
    DISHES.find(
      (dish) => dish.slug === slug || toLegacySlug(dish.name) === slug
    ) ?? null
  );
}

export interface DishMatch {
  menuId: number;
  dishName: string;
  description: string;
  price: number;
  priceWithVat: number;
  vatPct: number;
  image: string | null;
  rating: number;
  ratingCount: number;
  restaurantId: number;
  restaurantName: string;
  restaurantCity: string;
  restaurantSlug: string;
  restaurantAcceptsOnline: boolean;
}

function resolvePhoto(url?: string | null): string | null {
  if (!url) return null;
  if (url.startsWith('http://') || url.startsWith('https://')) return url;
  const base = BASE_URL.endsWith('/') ? BASE_URL.slice(0, -1) : BASE_URL;
  return `${base}${url.startsWith('/') ? '' : '/'}${url}`;
}

/**
 * Every live menu item whose name matches the dish, across all restaurants.
 * Filtering happens on this side because the API's `q` is a fuzzy search that
 * also returns unrelated names.
 */
export async function getDishMatches(dish: DishDefinition): Promise<DishMatch[]> {
  const fields =
    'id,name,description,price,price_with_vat,vat_percentage,status,rating_average,rating_count,restaurant,restaurant_name,restaurant_city,restaurant_accepts_online,photos';
  const params = new URLSearchParams({
    q: dish.query,
    fields,
    page_size: '100',
  });

  try {
    const res = await fetch(`${BASE_URL}/api/v1/menu/search/?${params}`, {
      next: { revalidate: REVALIDATE },
    });
    if (!res.ok) return [];
    const data: { results?: unknown[] } = await res.json();
    const raw = (data.results ?? []) as {
      id: number;
      name?: string;
      description?: string | null;
      price?: string;
      price_with_vat?: string | null;
      vat_percentage?: string | number | null;
      status?: boolean;
      rating_average?: string | number | null;
      rating_count?: number | null;
      restaurant?: number;
      restaurant_name?: string;
      restaurant_city?: string;
      restaurant_accepts_online?: boolean;
      photos?: { photo_url?: string }[];
    }[];

    return raw
      .filter((item) => item.status !== false && item.name && item.restaurant_name)
      .filter((item) => {
        const name = (item.name ?? '').toLowerCase();
        return dish.terms.some((term) => name.includes(term));
      })
      .map((item) => {
        const basePrice = parseFloat(item.price ?? '0') || 0;
        const withVat = item.price_with_vat ? parseFloat(item.price_with_vat) || basePrice : basePrice;
        const vatPct = parseFloat(String(item.vat_percentage ?? 0)) || 0;
        const restaurantName = item.restaurant_name ?? '';
        return {
          menuId: item.id,
          dishName: item.name ?? '',
          description: item.description ?? '',
          price: basePrice,
          priceWithVat: withVat,
          vatPct,
          image: resolvePhoto(item.photos?.[0]?.photo_url),
          rating: Number(item.rating_average ?? 0) || 0,
          ratingCount: item.rating_count ?? 0,
          restaurantId: item.restaurant ?? 0,
          restaurantName,
          restaurantCity: item.restaurant_city ?? '',
          restaurantSlug: toSlug(restaurantName),
          restaurantAcceptsOnline: item.restaurant_accepts_online !== false,
        };
      });
  } catch {
    return [];
  }
}
