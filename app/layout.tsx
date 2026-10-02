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
  // The root title/description is the default for every route that doesn't
  // override it. It used to describe only the B2B side ("Restaurant & Hotel
  // Management Platform"), which conflicted with the consumer-facing homepage
  // and split the brand's entity signal. It now leads with the consumer
  // proposition and keeps the platform angle second.
  title: "Yummy Nepal — Restaurant Menus, Prices & Reviews in Nepal",
  description:
    "Compare menus, prices and reviews from restaurants across Nepal. Scan QR menus and order online — the platform restaurants use to serve guests better.",
  keywords: [
    "restaurants Nepal",
    "restaurant menus Nepal",
    "compare food prices Nepal",
    "QR menu Nepal",
    "order food online Nepal",
    "restaurant management Nepal",
    "hotel management Nepal",
    "restaurant software Nepal",
  ],
  openGraph: {
    title: "Yummy Nepal | Restaurant & Hotel Management Platform",
    description:
      "Restaurant and hotel management made simple with Yummy Nepal.",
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

const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL ?? "https://yummynepal.com").replace(/\/+$/, "");

/**
 * The site's `WebSite` + `Organization` graph.
 *
 * This replaces the `WebSite` block that used to live in `ClientLayout` — which
 * shipped on *every* route and told Google the site is called "Best Restaurants
 * in Nepal". `WebSite.name` is exactly what the brand query and the
 * site-name/sitelinks features read, so the name here has to be the real brand.
 * `Organization` + `sameAs` is what lets Google treat the Instagram, YouTube and
 * Facebook profiles as the *same* entity as this domain instead of competitors
 * for the brand name.
 *
 * Built from the CMS (so `sameAs` carries whatever profiles are configured) and
 * kept behind Suspense for the same reason as the navbar/footer above: awaiting
 * this endpoint in RootLayout itself blocked the first byte of every route.
 */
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
            // The spellings people actually type — "yummynepal" is one word.
            alternateName: ["YummyNepal", "Yummy Nepal Restaurant Platform"],
            description:
              "Compare restaurant menus, prices and reviews across Nepal, scan QR menus and order online.",
            publisher: { "@id": `${SITE_URL}/#organization` },
            potentialAction: {
              "@type": "SearchAction",
              // `/restaurants` reads ordering/amenities/city but NOT `q`, so the
              // old target pointed at a page that silently ignored the query.
              // `/search` is the route the navbar's own search box uses.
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
      {/* Site identity for search engines — see SiteStructuredData above. */}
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

      {/* Meta Pixel Code */}
      {/* `beforeInteractive` injected this into the initial HTML and executed it
          *before* any Next.js module — so the pixel's network fetch and execution
          sat directly in front of hydration on every page. That delayed
          interactivity (the exact window Cloudflare's INP samples land in) for
          an analytics beacon nobody blocks on. `afterInteractive` still fires
          the initial `PageView`, just after the app has become interactive. */}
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
