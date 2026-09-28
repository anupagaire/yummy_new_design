import type { Metadata } from "next";
import { Suspense } from "react";
import { Playfair_Display, Lato } from "next/font/google";
import "./globals.css";
import { getWebsiteContent } from "@/lib/websiteContent";
import Script from "next/script";
import ClientLayout from "./ClientLayout";
import Navbar from "@/components/layout/Navbar";
import Footer from "@/components/layout/Footer";
import WhatsAppButton from '@/components/common/WhatsAppButton';

/*
 * Brand typefaces, self-hosted by next/font instead of the `<link>` tags the
 * public menu used to inject. Playfair Display backs the display serif
 * (`font-serif` / `font-primary`, see globals.css); Lato is the body face the
 * QR menu and order-tracking pages are designed with. Both `display: swap`, so
 * text is never invisible while the font loads.
 */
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
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL ?? 'https://yummynepal.com'),
  title: "Best Restaurants in Nepal | Compare Menu, Order Online & Book Table",
  description: "Discover, compare menus, rate restaurants & order food online in Nepal. Book tables, scan QR menus and read real reviews.",
  keywords: [
    "restaurants in Nepal",
    "order food online",
    "compare restaurant menus",
    "book table Nepal",
    "restaurant reviews Nepal",
    "QR menu",
    "online food ordering Nepal",
    "rate restaurants Nepal"
  ],
  openGraph: {
    title: "Best Restaurants in Nepal | Compare Menu, Order Online & Book Table",
    description: "Discover, compare menus, rate restaurants & order food online in Nepal. Book tables, scan QR menus and read real reviews.",
    images: [
      {
        url: "/5.jpg",
        width: 1200,
        height: 630,
      },
    ],
  },
};


/**
 * The site chrome (navbar links/logo, footer columns) comes from an external
 * website-content API. Awaiting it in RootLayout itself blocked the first byte
 * of *every* route on that API — up to its 8s abort timeout when the backend
 * was slow, which is a large share of an LCP budget.
 *
 * Fetching it here, inside Suspense boundaries, lets Next stream the shell
 * immediately: the default navbar and a footer skeleton render on first paint,
 * and the API-backed version swaps in when the fetch resolves. The content is
 * cached (`revalidate: 3600`) so this is only a cold-cache concern.
 */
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

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
  <html
    lang="en"
    data-scroll-behavior="smooth"
    suppressHydrationWarning
    className={`${playfair.variable} ${lato.variable}`}
  >
    <body className="antialiased">
      {/* Apply the saved theme before first paint so dashboard pages never flash
          light content before switching to dark. Keep the prefix list in step
          with `THEMED_ROUTE_PREFIXES` in context/ThemeContext.tsx — only the
          admin panel, the operational workspaces and their shared pages are
          themed; the marketing site stays light. */}
      <script
        dangerouslySetInnerHTML={{
          __html: `(function(){try{var t=localStorage.getItem('yn-theme');if(t!=='dark')return;var p=location.pathname;var x=['/restaurant-admin','/super-admin','/kitchen','/waiter','/billing','/staff','/profile','/notifications'];for(var i=0;i<x.length;i++){if(p===x[i]||p.indexOf(x[i]+'/')===0){document.documentElement.classList.add('dark');break;}}}catch(e){}})();`,
        }}
      />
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

      {/* Meta Pixel Code */}
      <Script
        id="meta-pixel"
        strategy="beforeInteractive"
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
      {/* End Meta Pixel Code */}

      {/* Google Ads / Google Tag Code */}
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
      {/* End Google Ads / Google Tag Code */}
    </body>
  </html>
);
}
