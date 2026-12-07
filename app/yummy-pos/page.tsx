import type { Metadata } from "next";
import YummyPosView from "./YummyPosView";
import { siteUrl } from "@/lib/seo";

export const metadata: Metadata = {
  title: "Yummy POS | Restaurant Management Software in Nepal",
  description:
    "Yummy POS puts orders, kitchen, staff, stock and cash in one simple dashboard for Nepali restaurants. No commission. 1 month free.",
  keywords: [
    "Yummy POS",
    "restaurant POS system Nepal",
    "restaurant management software Nepal",
    "POS software for restaurants Nepal",
    "restaurant billing software Nepal",
    "kitchen display system Nepal",
    "restaurant inventory management software",
    "restaurant staff management software",
    "cash management software restaurant",
    "hotel POS system Nepal",
    "cafe POS software Nepal",
    "restaurant POS Kathmandu",
  ],
  alternates: {
    canonical: siteUrl("/yummy-pos"),
  },
  openGraph: {
    title: "Yummy POS | Restaurant Management Software in Nepal",
    description:
      "Yummy POS puts orders, kitchen, staff, stock and cash in one simple dashboard for Nepali restaurants. No commission. 1 month free.",
    type: "website",
    url: siteUrl("/yummy-pos"),
    siteName: "Yummy Nepal",
  },
  twitter: {
    card: "summary_large_image",
    title: "Yummy POS | Restaurant Management Software in Nepal",
    description:
      "Yummy POS puts orders, kitchen, staff, stock and cash in one simple dashboard for Nepali restaurants. No commission. 1 month free.",
  },
  robots: "index,follow",
};

export default function YummyPosPage() {
  return <YummyPosView />;
}