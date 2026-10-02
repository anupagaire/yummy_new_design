import type { Metadata } from 'next';

/**
 * Layout for the QR menu page (`/menu/[slug]`).
 *
 * The page component is a client component (uses useParams, useSearchParams)
 * so it can't export `generateMetadata`. This server-component layout provides
 * SEO metadata that Google and social crawlers read from the initial HTML.
 *
 * The actual restaurant name isn't known at layout time (it's fetched client-side
 * from the QR token), so we use a generic title that still targets the right
 * search intent. The page's <title> tag is updated client-side via
 * document.title when the restaurant data loads.
 */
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
