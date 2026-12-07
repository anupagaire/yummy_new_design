import About, { type AboutContent } from './aboutclient';
import { getPromoData, getAdBanners } from '@/lib/homeData';
import { getAboutPageContent } from '@/lib/websiteContent';
import WhyMultiCuisine from '@/components/home/WhyMultiCuisine';
import { siteUrl } from '@/lib/seo';

export const metadata = {
  title: "About Us | Yummy Nepal — Restaurant POS & QR Ordering Platform",
  description:
    "Discover Yummy Nepal — the platform that helps restaurants run smarter with our POS and management system, while letting diners scan QR menus, order online, and rate experiences.",

  keywords: [
    "about Yummy Nepal",
    "restaurant POS company Nepal",
    "restaurant management system Nepal",
    "about restaurant platform Nepal",
    "QR menu Nepal",
    "online food ordering Nepal",
    "restaurant software company Nepal",
    "best restaurants Nepal",
  ],

  alternates: {
    canonical: siteUrl('/about'),
  },

  openGraph: {
    title: "About Us | Yummy Nepal — Restaurant POS & QR Ordering Platform",
    description:
      "Discover Yummy Nepal — the platform that helps restaurants run smarter with our POS and management system, while letting diners scan QR menus, order online, and rate experiences.",
    siteName: "Yummy Nepal",
    images: [
      {
        url: "/5.jpg",
        width: 1200,
        height: 630,
        alt: "Yummy Nepal Restaurant Platform Ambience",
      },
    ],
    locale: "en_US",
    type: "website",
  },
};
export default async function Page() {
  const [promos, ads, aboutContent] = await Promise.all([
    getPromoData(),
    getAdBanners(),
    getAboutPageContent(),
  ]);

  return (
    <About
      promos={promos}
      ads={ads}
      aboutContent={aboutContent as AboutContent | null}
      whyMultiCuisineSlot={<WhyMultiCuisine />}
    />
  );
}