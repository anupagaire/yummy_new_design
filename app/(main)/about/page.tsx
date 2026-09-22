import About from './aboutclient';
import { getPromoData, getAdBanners } from '@/lib/homeData';
import WhyMultiCuisine from '@/components/home/WhyMultiCuisine';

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
    canonical: "https://yummynepal.com/about",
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
  const [promos, ads] = await Promise.all([getPromoData(), getAdBanners()]);
  return (
    <About 
      promos={promos} 
      ads={ads}
      whyMultiCuisineSlot={<WhyMultiCuisine />}
    />
  );
}