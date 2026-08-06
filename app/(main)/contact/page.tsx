import type { Metadata } from 'next';
import Contact from './contactclient';
import { siteUrl } from '@/lib/seo';

export const metadata: Metadata = {
  title: 'Contact Us | Yummy Nepal - Get in Touch',
  description:
    'Get in touch with Yummy Nepal. Questions, feedback, or want to partner? We read every message and reply within 24 hours.',
  keywords: [
    'contact Yummy Nepal',
    'restaurant platform support',
    'partner with restaurants',
    'restaurant registration Nepal',
    'food ordering help',
  ],
  openGraph: {
    title: 'Contact Us | Yummy Nepal',
    description:
      'Get in touch with Yummy Nepal. Questions, feedback, or want to partner? We read every message and reply within 24 hours.',
    type: 'website',
    url: siteUrl('/contact'),
    siteName: 'Yummy Nepal',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Contact Us | Yummy Nepal',
    description:
      'Get in touch with Yummy Nepal. Questions, feedback, or want to partner? We read every message and reply within 24 hours.',
  },
  alternates: {
    canonical: siteUrl('/contact'),
  },
  robots: 'index,follow',
};

export default function Page() {
  return <Contact />;
}
