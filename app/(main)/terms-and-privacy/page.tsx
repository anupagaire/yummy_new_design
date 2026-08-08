import type { Metadata } from "next";
import TermsAndPrivacyClient from "./TermsAndPrivacyClient";

export const metadata: Metadata = {
  title: "Terms & Privacy Policy | Yummy Nepal",
  description:
    "Read the terms and conditions and privacy policy for using Yummy Nepal — covering restaurant registration, orders, reviews and data usage.",
  alternates: { canonical: "/terms-and-privacy" },
};

export default function TermsAndPrivacyPage() {
  return <TermsAndPrivacyClient />;
}
