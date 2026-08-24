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
  alternates: {
    canonical: '/menu',
  },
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
  robots: 'index,follow',
};

export default function MenuLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
