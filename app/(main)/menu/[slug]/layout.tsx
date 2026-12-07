import type { Metadata } from 'next';


export const metadata: Metadata = {
  title: 'Menu & Order Online | Yummy Nepal',
  description:
    'View the restaurant menu, compare prices, and order online. Scan QR code to see dishes, photos, ratings, and place your order.',
  keywords: [
    'QR menu',
    'restaurant menu online',
    'food ordering Nepal',
    'order food online',
    'scan QR order food',
  ],
  openGraph: {
    title: 'Menu & Order Online | Yummy Nepal',
    description:
      'View the restaurant menu, compare prices, and order online.',
    type: 'website',
    siteName: 'Yummy Nepal',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Menu & Order Online | Yummy Nepal',
    description:
      'View the restaurant menu, compare prices, and order online.',
  },
  // The QR menu page is an order-only landing page (thin/duplicate against the
  // restaurant page), so it is intentionally excluded from search indexes. This
  // is the single source of truth — the page used to also inject a body-level
  // <meta name="robots"> that contradicted this value.
  robots: { index: false, follow: false },
};

export default function MenuLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
