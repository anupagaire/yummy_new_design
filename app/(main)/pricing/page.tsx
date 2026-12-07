import type { Metadata } from 'next';
import PricingPage from './pricingclient';
import { siteUrl } from '@/lib/seo';

export const metadata: Metadata = {
  title: 'Pricing | Restaurant POS & Management System Plans — Yummy Nepal',
  description:
    'Start free for 1 month. Simple, honest pricing for our restaurant POS and management system in Nepal: QR menu, online ordering, billing, and customer dashboard included. Cancel anytime.',
  keywords: [
    'restaurant POS pricing Nepal',
    'restaurant management system price Nepal',
    'POS software cost Nepal',
    'restaurant software pricing Nepal',
    'hotel management software price Nepal',
    'restaurant subscription plans',
    'QR menu pricing',
    'online food ordering cost',
    'billing software pricing Nepal',
  ],
  openGraph: {
    title: 'Pricing | Restaurant POS & Management System Plans — Yummy Nepal',
    description:
      'Start free for 1 month. Simple, honest pricing for our restaurant POS and management system: QR menu, online ordering, billing, and customer dashboard included.',
    type: 'website',
    url: siteUrl('/pricing'),
    siteName: 'Yummy Nepal',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Pricing | Restaurant POS & Management System Plans — Yummy Nepal',
    description:
      'Start free for 1 month. Simple, honest pricing for our restaurant POS and management system: QR menu, online ordering, billing, and customer dashboard included.',
  },
  alternates: {
    canonical: siteUrl('/pricing'),
  },
  robots: 'index,follow',
};

export default function Page() {
  return <PricingPage />;
}
