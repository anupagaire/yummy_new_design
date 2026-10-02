import { Suspense } from 'react';
import type { Metadata } from "next";
import MenuSearchClient, { MenuSearchSkeleton } from "./MenuSearchClient";

export const metadata: Metadata = {
  title: "Compare Food Prices & Menus in Nepal | Yummy Nepal",
  description:
    "Search any dish or cuisine and compare its price, rating and photos across restaurants in Nepal — find the best place to eat.",
  alternates: { canonical: "/menusearch" },
  // Internal search results are thin, query-driven and unbounded — keep them
  // out of the index. The indexable dish demand is served by /dishes/[dish].
  robots: { index: false, follow: true },
};

export default function MenuSearchPage() {
  return (
    <Suspense fallback={<MenuSearchSkeleton />}>
      <MenuSearchClient />
    </Suspense>
  );
}
