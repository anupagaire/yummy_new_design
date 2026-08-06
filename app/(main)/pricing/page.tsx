import type { Metadata } from 'next';
import PricingPage from './pricingclient';
import { siteUrl } from '@/lib/seo';

export const metadata: Metadata = {
  title: 'Pricing | Simple, Honest Plans for Restaurants in Nepal',
  description:
    'Start free for 1 month. Simple, honest pricing plans for restaurants in Nepal: QR menu, online ordering, and customer dashboard included. Cancel anytime.',
  keywords: [
    'restaurant pricing Nepal',
    'QR menu pricing',
    'restaurant subscription plans',
    'online food ordering cost',
    'restaurant software Nepal',
  ],
  openGraph: {
    title: 'Pricing | Simple, Honest Plans for Restaurants in Nepal',
    description:
      'Start free for 1 month. Simple, honest pricing plans for restaurants in Nepal: QR menu, online ordering, and customer dashboard included. Cancel anytime.',
    type: 'website',
    url: siteUrl('/pricing'),
    siteName: 'Yummy Nepal',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Pricing | Simple, Honest Plans for Restaurants in Nepal',
    description:
      'Start free for 1 month. Simple, honest pricing plans for restaurants in Nepal: QR menu, online ordering, and customer dashboard included. Cancel anytime.',
  },
  alternates: {
    canonical: siteUrl('/pricing'),
  },
  robots: 'index,follow',
};

export default function Page() {
  return <PricingPage />;
}
