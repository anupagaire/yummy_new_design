import About, { type AboutContent } from './aboutclient';
import { getPromoData, getAdBanners } from '@/lib/homeData';
import { getAboutPageContent } from '@/lib/websiteContent';
import WhyMultiCuisine from '@/components/home/WhyMultiCuisine';
import { siteUrl } from '@/lib/seo';

export const metadata = {
  title: "About Us - Nepal's Best Restaurant Platform | QR Menu & Ordering",
  description: "Discover Nepal's top restaurant platform. We help restaurants grow while letting diners scan QR menus, order online, book tables, and rate experiences.",

  keywords: [
    "about restaurant platform Nepal",
    "QR menu Nepal",
    "online food ordering Nepal",
    "restaurant booking Nepal",
    "compare restaurant menus",
    "best restaurants Nepal"
  ],

  alternates: {
    canonical: siteUrl('/about'),
  },

  openGraph: {
    title: "About Us - Nepal's Restaurant Discovery Platform",
    description: "Discover Nepal's top restaurant platform. We help restaurants grow while letting diners scan QR menus, order online, book tables, and rate experiences.",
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
  // Fetch the About copy on the server alongside the promos/ads already
  // fetched here, so the page has real content in its initial HTML.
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