import type { Metadata } from "next";
import RegisterRestaurantClient from "./RegisterRestaurantClient";

export const metadata: Metadata = {
  title: "Register Your Restaurant | Yummy Nepal POS & Management System",
  description:
    "Register your restaurant on Yummy Nepal's POS and management platform. Start free with our QR Plan — no credit card required.",
  keywords: [
    "register restaurant Nepal",
    "restaurant POS signup Nepal",
    "restaurant management system registration",
    "free restaurant POS Nepal",
    "sign up restaurant software Nepal",
  ],
  alternates: {
    canonical: "/register",
  },
  robots: { index: true, follow: true },
  openGraph: {
    title: "Register Your Restaurant | Yummy Nepal POS & Management System",
    description:
      "Register your restaurant on Yummy Nepal's POS and management platform. Start free with our QR Plan — no credit card required.",
    url: "https://yummynepal.com/register",
    type: "website",
    images: [],
  },
  twitter: {
    card: "summary",
    title: "Register Your Restaurant | Yummy Nepal POS & Management System",
    description:
      "Register your restaurant on Yummy Nepal's POS and management platform. Start free with our QR Plan — no credit card required.",
  },
};
export default function RegisterRestaurantPage() {
  return <RegisterRestaurantClient />;
}
