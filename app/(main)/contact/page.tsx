import type { Metadata } from 'next';
import Contact from './contactclient';
import { siteUrl } from '@/lib/seo';

export const metadata: Metadata = {
  title: 'Contact Us | Yummy Nepal — POS Demo & Support',
  description:
    'Get in touch with Yummy Nepal. Questions about our restaurant POS system, want a demo, or want to partner? We read every message and reply within 24 hours.',
  keywords: [
    'contact Yummy Nepal',
    'restaurant POS demo Nepal',
    'restaurant management system demo',
    'restaurant platform support',
    'partner with restaurants',
    'restaurant registration Nepal',
    'POS software support Nepal',
    'food ordering help',
  ],
  openGraph: {
    title: 'Contact Us | Yummy Nepal — POS Demo & Support',
    description:
      'Get in touch with Yummy Nepal. Questions about our restaurant POS system, want a demo, or want to partner? We read every message and reply within 24 hours.',
    type: 'website',
    url: siteUrl('/contact'),
    siteName: 'Yummy Nepal',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Contact Us | Yummy Nepal — POS Demo & Support',
    description:
      'Get in touch with Yummy Nepal. Questions about our restaurant POS system, want a demo, or want to partner? We read every message and reply within 24 hours.',
  },
  alternates: {
    canonical: siteUrl('/contact'),
  },
  robots: 'index,follow',
};

export default function Page() {
  return <Contact />;
}
