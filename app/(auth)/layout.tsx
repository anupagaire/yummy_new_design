import type { Metadata } from "next";

// Login / register are authenticated-utility pages — keep them out of search.
export const metadata: Metadata = {
  robots: { index: false, follow: false },
};

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
