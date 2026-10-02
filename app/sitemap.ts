import { MetadataRoute } from "next";
import { headers } from "next/headers";
import { toSlug } from "@/lib/slug";
import { getCityList } from "@/lib/directory";
import { DISHES } from "@/lib/dishes";

const BASE_URL = (process.env.NEXT_PUBLIC_SITE_URL ?? "https://yummynepal.com").replace(/\/+$/, "");
const API_URL = process.env.NEXT_PUBLIC_API_URL;

const DEFAULT_LINKS = [
  { name: "Home", url: "/" },
  { name: "About Us", url: "/about" },
  { name: "Venues", url: "/restaurants" },
  { name: "Pricing", url: "/pricing" },
  { name: "Contact", url: "/contact" },
];

async function getRestaurants() {
  const allResults: any[] = [];
  let url: string | null = `${API_URL}/api/v1/restaurant/?status=true&fields=id,name,updated_on&page_size=100`;

  try {
    while (url) {
      const res: Response = await fetch(url, { next: { revalidate: 3600 } });
      if (!res.ok) throw new Error(`API returned ${res.status}`);
      const data = await res.json();
      allResults.push(...data.results);
      url = data.next; // null when no more pages
    }
    return allResults;
  } catch (error) {
    console.error("Sitemap: failed to fetch restaurants", error);
    return allResults;
  }
}

async function getBranches(brandId: number): Promise<{ id: number; name: string }[]> {
  try {
    const res = await fetch(
      `${API_URL}/api/v1/restaurant/public-branches/?brand=${brandId}`,
      { next: { revalidate: 3600 } }
    );
    if (!res.ok) return [];
    const data = await res.json();
    return Array.isArray(data) ? data : [];
  } catch {
    return [];
  }
}

async function getEnterpriseByDomain(host: string) {
  try {
    const res = await fetch(
      `${API_URL}/api/v1/restaurant/lookup/?host=${encodeURIComponent(host)}`,
      { next: { revalidate: 3600 } }
    );
    if (!res.ok) return null;

    const data = await res.json();

    if (!data.status || !data.custom_domain_verified) return null;

    return data;
  } catch (error) {
    console.error("Sitemap: failed to fetch enterprise by domain", error);
    return null;
  }
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const headersList = await headers(); // Next.js 16: headers() is async
  const host = headersList.get("host") || "";

  if (host !== "yummynepal.com" && host !== "www.yummynepal.com") {
    const enterprise = await getEnterpriseByDomain(host);
    if (!enterprise) return [];

    const BASE = `https://${host}`;
    const lastMod = enterprise.updated_on ? new Date(enterprise.updated_on) : new Date();

    return [
      { url: BASE, lastModified: lastMod, changeFrequency: "daily", priority: 1 },
      { url: `${BASE}/gallery`, lastModified: lastMod, changeFrequency: "weekly", priority: 0.7 },
      { url: `${BASE}/menu`, lastModified: lastMod, changeFrequency: "weekly", priority: 0.7 },
      { url: `${BASE}/reviews`, lastModified: lastMod, changeFrequency: "weekly", priority: 0.6 },
      { url: `${BASE}/services`, lastModified: lastMod, changeFrequency: "monthly", priority: 0.6 },
      { url: `${BASE}/about-us`, lastModified: lastMod, changeFrequency: "monthly", priority: 0.5 },
    ];
  }

  // No lastModified on static routes: `new Date()` here changes on every build
  // and tells crawlers the page changed when it didn't, which erodes the trust
  // Google puts in our real per-restaurant lastmod values.
  const staticRoutes: MetadataRoute.Sitemap = DEFAULT_LINKS.map((link) => ({
    url: `${BASE_URL}${link.url}`,
    changeFrequency: link.url === "/" ? "daily" : "monthly",
    priority: link.url === "/" ? 1 : 0.6,
  }));

  const restaurants = await getRestaurants();

  const buildRestaurantRoutes = (
    subpath: string,
    priority: number
  ): MetadataRoute.Sitemap =>
    restaurants.map((r: any) => ({
      url: `${BASE_URL}/restaurants/${toSlug(r.name)}${subpath}`,
      lastModified: r.updated_on ? new Date(r.updated_on) : new Date(),
      changeFrequency: "weekly",
      priority,
    }));

  const restaurantRoutes = buildRestaurantRoutes("", 0.7);
  const menuRoutes = buildRestaurantRoutes("/menu", 0.6);
  const reviewRoutes = buildRestaurantRoutes("/reviews", 0.5);
  const galleryRoutes = buildRestaurantRoutes("/gallery", 0.5);
  const aboutUsRoutes = buildRestaurantRoutes("/about-us", 0.4);
  const servicesRoutes = buildRestaurantRoutes("/services", 0.4); 

  // Demand-driven landing pages: one per real city and one per curated dish.
  const cities = await getCityList();
  const cityRoutes: MetadataRoute.Sitemap = cities.map((city) => ({
    url: `${BASE_URL}/restaurants-in/${city.slug}`,
    changeFrequency: "weekly",
    priority: 0.6,
  }));

  const dishRoutes: MetadataRoute.Sitemap = DISHES.map((dish) => ({
    url: `${BASE_URL}/dishes/${dish.slug}`,
    changeFrequency: "weekly",
    priority: 0.6,
  }));

  // Branch routes — for each brand, fetch branches and add their pages
  const branchRoutes: MetadataRoute.Sitemap = [];
  for (const restaurant of restaurants) {
    const branches = await getBranches(restaurant.id);
    for (const branch of branches) {
      const branchSlug = toSlug(branch.name);
      branchRoutes.push(
        { url: `${BASE_URL}/restaurants/${toSlug(restaurant.name)}/branch/${branch.id}`, lastModified: new Date(), changeFrequency: "weekly", priority: 0.6 },
      );
    }
  }

  return [
    ...staticRoutes,
    ...restaurantRoutes,
    ...menuRoutes,
    ...reviewRoutes,
    ...galleryRoutes,
    ...aboutUsRoutes,
    ...servicesRoutes,
    ...cityRoutes,
    ...dishRoutes,
    ...branchRoutes,
  ];
}