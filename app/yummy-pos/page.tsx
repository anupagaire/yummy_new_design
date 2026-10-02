import type { Metadata } from "next";
import YummyPosView from "./YummyPosView";

export const metadata: Metadata = {
  title: "Yummy POS | Restaurant Management Software in Nepal",
  description:
    "Yummy POS puts orders, kitchen, staff, stock and cash in one simple dashboard for Nepali restaurants. No commission. 1 month free.",
};

export default function YummyPosPage() {
  return <YummyPosView />;
}