import type { Metadata } from "next";
import RegisterRestaurantClient from "./RegisterRestaurantClient";

export const metadata: Metadata = {
  title: "Register Your Restaurant | Yummy Nepal",
  description:
    "List your restaurant on Yummy Nepal — reach more customers with a digital menu, QR ordering, customer reviews and online table booking.",
  alternates: { canonical: "/register-restaurant" },
};

export default function RegisterRestaurantPage() {
  return <RegisterRestaurantClient />;
}
