import type { Metadata } from "next";
import RegisterRestaurantClient from "./RegisterRestaurantClient";

export const metadata: Metadata = {
  title: "Register Your Restaurant | Yummy Nepal",
  description:
    "Start using Yummy Nepal with our Free QR Plan. No credit card required.",
  alternates: {
    canonical: "/register",
  },
  // A sign-up conversion page — no search value, keep it out of the index.
  robots: { index: false, follow: true },
  openGraph: {
    title: "Register Your Restaurant | Yummy Nepal",
    description:
      "Start using Yummy Nepal with our Free QR Plan. No credit card required.",
    url: "https://yummynepal.com/register",
    type: "website",
    images: [],
  },

  twitter: {
    card: "summary",
    title: "Register Your Restaurant | Yummy Nepal",
    description:
      "Start using Yummy Nepal with our Free QR Plan. No credit card required.",
  },
};

export default function RegisterRestaurantPage() {
  return <RegisterRestaurantClient />;
}
