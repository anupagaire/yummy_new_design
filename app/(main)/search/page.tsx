import { Suspense } from 'react';
import type { Metadata } from "next";
import SearchClient, { SearchPageSkeleton } from "./SearchClient";

export const metadata: Metadata = {
  title: "Search Restaurants & Food in Nepal | Yummy Nepal",
  description:
    "Search restaurants, menus and dishes across Nepal. Filter by city, cuisine, ratings and proximity — compare prices and photos before you order.",
  alternates: { canonical: "/search" },
  // Internal search results are thin, query-driven and unbounded — keep them
  // out of the index (but let crawlers follow the links to real pages).
  robots: { index: false, follow: true },
};

export default function SearchPage() {
  return (
    <Suspense fallback={<SearchPageSkeleton />}>
      <SearchClient />
    </Suspense>
  );
}
