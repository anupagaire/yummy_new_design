import type { Metadata } from "next";
import { Suspense } from "react";
import { Playfair_Display, Lato } from "next/font/google";
import "./globals.css";
import { getWebsiteContent } from "@/lib/websiteContent";
import JsonLd from "@/components/seo/JsonLd";
import Script from "next/script";
import ClientLayout from "./ClientLayout";
import Navbar from "@/components/layout/Navbar";
import Footer from "@/components/layout/Footer";
import WhatsAppButton from '@/components/common/WhatsAppButton';


const playfair = Playfair_Display({
  subsets: ['latin'],
  display: 'swap',
  variable: '--font-playfair',
});

const lato = Lato({
  subsets: ['latin'],
  weight: ['300', '400', '700'],
  display: 'swap',
  variable: '--font-lato',
});

export const metadata: Metadata = {
  metadataBase: new URL(
    process.env.NEXT_PUBLIC_SITE_URL ?? "https://yummynepal.com"
  ),
  title: "Yummy Nepal — Restaurant POS & QR Menu Ordering Platform",
  description:
    "Yummy Nepal is Nepal's restaurant platform — browse menus and order with QR codes as a guest, or run your restaurant with our POS and management system for billing, inventory and staff.",
  keywords: [
    "restaurants Nepal",
    "restaurant menus Nepal",
    "compare food prices Nepal",
    "QR menu Nepal",
    "order food online Nepal",
    "restaurant management Nepal",
    "hotel management Nepal",
    "restaurant software Nepal",
     "restaurant POS system Nepal",
    "restaurant management system Nepal",
    "POS software for restaurants Nepal",
    "hotel management software Nepal",
    "billing software for restaurants Nepal",
    "QR menu Nepal",
    "scan and order Nepal",
    "online ordering system for restaurants Nepal",
    "kitchen display system Nepal",
    "restaurant inventory management software",
    "cafe management software Nepal",
    "restaurant POS Kathmandu",
    "point of sale system Nepal",
  ],
  openGraph: {
    title: "Yummy Nepal | QR Menus for Guests, POS for Restaurants",
    description:
      "Scan, browse and order from restaurant menus in Nepal — or run your restaurant with Yummy Nepal's POS and management platform.",
    images: [
      {
        url: "/logo1.jpeg",
        width: 1200,
        height: 630,
      },
    ],
    type: "website",
  },
};



async function SiteNavbar() {
  const content = await getWebsiteContent();
  return (
    <Navbar
      logo={content?.site_settings?.logo}
      links={content?.navbar?.links}
      loginBtn={content?.navbar?.buttons?.login}
      registerBtn={content?.navbar?.buttons?.register_restaurant}
    />
  );
}

async function SiteFooter() {
  const content = await getWebsiteContent();
  return (
    <Footer
      data={
        content
          ? {
              brand: content.brand,
              columns: content.columns,
              socials: content.socials,
            }
          : null
      }
    />
  );
}

const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL ?? "https://yummynepal.com").replace(/\/+$/, "");


async function SiteStructuredData() {
  const content = await getWebsiteContent();
  const sameAs: string[] = (content?.socials ?? [])
    .map((s: { href?: string }) => s.href)
    .filter((href: string | undefined): href is string => Boolean(href));

  return (
    <JsonLd
      data={{
        "@context": "https://schema.org",
        "@graph": [
          {
            "@type": "WebSite",
            "@id": `${SITE_URL}/#website`,
            url: SITE_URL,
            name: "Yummy Nepal",
            alternateName: ["YummyNepal", "Yummy Nepal Restaurant Platform"],
            description:
              "Compare restaurant menus, prices and reviews across Nepal, scan QR menus and order online.",
            publisher: { "@id": `${SITE_URL}/#organization` },
            potentialAction: {
              "@type": "SearchAction",
 
              target: `${SITE_URL}/search?q={search_term_string}`,
              "query-input": "required name=search_term_string",
            },
          },
          {
            "@type": "Organization",
            "@id": `${SITE_URL}/#organization`,
            name: "Yummy Nepal",
            alternateName: "YummyNepal",
            url: SITE_URL,
            logo: { "@type": "ImageObject", url: `${SITE_URL}/logo1.jpeg` },
            ...(sameAs.length > 0 ? { sameAs } : {}),
          },
        ],
      }}
    />
  );
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
  <html
    lang="en"
    data-scroll-behavior="smooth"
    suppressHydrationWarning
    className={`${playfair.variable} ${lato.variable}`}
  >
    <body className="antialiased">
      <script
        dangerouslySetInnerHTML={{
          __html: `(function(){try{var t=localStorage.getItem('yn-theme');if(t!=='dark')return;var p=location.pathname;var x=['/restaurant-admin','/super-admin','/kitchen','/waiter','/billing','/staff','/profile','/notifications'];for(var i=0;i<x.length;i++){if(p===x[i]||p.indexOf(x[i]+'/')===0){document.documentElement.classList.add('dark');break;}}}catch(e){}})();`,
        }}
      />
      <Suspense fallback={null}>
        <SiteStructuredData />
      </Suspense>
      <ClientLayout
        navbar={
          <Suspense fallback={<Navbar />}>
            <SiteNavbar />
          </Suspense>
        }
        footer={
          <Suspense fallback={<Footer loading />}>
            <SiteFooter />
          </Suspense>
        }
      >
        {children}
      </ClientLayout>
      <Script
        id="meta-pixel"
        strategy="afterInteractive"
        dangerouslySetInnerHTML={{
          __html: `
            !function(f,b,e,v,n,t,s)
            {if(f.fbq)return;n=f.fbq=function(){n.callMethod?
            n.callMethod.apply(n,arguments):n.queue.push(arguments)};
            if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version='2.0';
            n.queue=[];t=b.createElement(e);t.async=!0;
            t.src=v;s=b.getElementsByTagName(e)[0];
            s.parentNode.insertBefore(t,s)}(window, document,'script',
            'https://connect.facebook.net/en_US/fbevents.js');

            fbq('init', '1701796650892873');
            fbq('track', 'PageView');
          `,
        }}
      />

      <noscript>
        <img
          height="1"
          width="1"
          style={{ display: "none" }}
          src="https://www.facebook.com/tr?id=1701796650892873&ev=PageView&noscript=1"
          alt=""
        />
      </noscript>

      <Script
        async
        src="https://www.googletagmanager.com/gtag/js?id=AW-18433970498"
        strategy="afterInteractive"
      />

      <Script
        id="google-ads-gtag"
        strategy="afterInteractive"
        dangerouslySetInnerHTML={{
          __html: `
            window.dataLayer = window.dataLayer || [];
            function gtag(){dataLayer.push(arguments);}
            gtag('js', new Date());

            gtag('config', 'AW-18433970498');
          `,
        }}
      />
    </body>
  </html>
);
}
