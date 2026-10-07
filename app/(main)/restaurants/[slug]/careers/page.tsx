import { getVacanciesByRestaurant } from "@/lib/career/api";
import VacancyList from "@/components/career/VacancyList";
import type { Metadata } from "next";
import Link from "next/link";

// ─── SEO Metadata (dynamic per restaurant) ───
export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const vacancies = await getVacanciesByRestaurant(slug);
  const restaurantName = vacancies[0]?.restaurantName || "Restaurant";
  const city = vacancies[0]?.location || "Nepal";
  const openCount = vacancies.filter((v) => v.status === "open").length;

  const title = `Jobs at ${restaurantName} | Restaurant Careers in ${city}`;
  const description = `Explore ${openCount} open position${openCount !== 1 ? "s" : ""} at ${restaurantName} in ${city}. Apply for chef, server, manager roles and more on Yummy Nepal.`;

  return {
    title,
    description,
    keywords: [
      `${restaurantName} jobs`,
      `${restaurantName} careers`,
      `restaurant jobs ${city}`,
      `hotel jobs ${city}`,
      `chef jobs ${restaurantName}`,
      `hospitality careers Nepal`,
      `${restaurantName} hiring`,
      "Yummy Nepal careers",
    ],
    alternates: {
      canonical: `https://yummynepal.com/restaurants/${slug}/careers`,
    },
    openGraph: {
      title,
      description,
      siteName: "Yummy Nepal",
      url: `https://yummynepal.com/restaurants/${slug}/careers`,
      images: [
        {
          url: "/5.jpg",
          width: 1200,
          height: 630,
          alt: `Jobs at ${restaurantName}`,
        },
      ],
      locale: "en_US",
      type: "website",
    },
    twitter: {
      card: "summary_large_image",
      title: `Jobs at ${restaurantName}`,
      description,
      images: ["/5.jpg"],
    },
    robots: {
      index: true,
      follow: true,
      googleBot: {
        index: true,
        follow: true,
        "max-image-preview": "large",
        "max-snippet": -1,
      },
    },
  };
}

export default async function RestaurantCareers({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const vacancies = await getVacanciesByRestaurant(slug);

  const restaurantName = vacancies[0]?.restaurantName ?? "our restaurant";
  const city = vacancies[0]?.location ?? "";
  const openCount = vacancies.filter((v) => v.status === "open").length;
  const departments = Array.from(
    new Set(vacancies.map((v) => v.department))
  ).filter(Boolean);
  const jobTypes = Array.from(
    new Set(vacancies.map((v) => v.jobType))
  ).filter(Boolean);

  return (
    <>
      {/* ─── Structured Data for Google Jobs ─── */}
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify({
            "@context": "https://schema.org",
            "@type": "ItemList",
            name: `Jobs at ${restaurantName}`,
            description: `Open positions at ${restaurantName}`,
            numberOfItems: vacancies.length,
            itemListElement: vacancies.slice(0, 20).map((v, i) => ({
              "@type": "ListItem",
              position: i + 1,
              item: {
                "@type": "JobPosting",
                title: v.title,
                description: v.description,
                datePosted: v.createdAt || new Date().toISOString(),
                validThrough: v.deadline,
                employmentType: (v.jobType || "FULL_TIME")
                  .toUpperCase()
                  .replace("-", "_"),
                hiringOrganization: {
                  "@type": "Organization",
                  name: v.restaurantName,
                },
                jobLocation: {
                  "@type": "Place",
                  address: {
                    "@type": "PostalAddress",
                    addressLocality: v.location || "Kathmandu",
                    addressCountry: "NP",
                  },
                },
              },
            })),
          }),
        }}
      />

      {/* ─── Hero ─── */}
      <header className="relative bg-primary text-white overflow-hidden">
        {/* Decorative blobs */}
        <div className="absolute inset-0 opacity-20 pointer-events-none">
          <div className="absolute -top-20 -right-20 w-80 h-80 rounded-full bg-yellow-300 blur-3xl" />
          <div className="absolute -bottom-20 -left-20 w-80 h-80 rounded-full bg-red-400 blur-3xl" />
        </div>

        <div className="relative max-w-7xl mx-auto px-5 sm:px-8 lg:px-12 py-16 sm:py-20">
          <div className="grid lg:grid-cols-[1fr_auto] gap-10 lg:gap-16 items-center">
            {/* Left: Text */}
            <div className="max-w-3xl">
              {/* Restaurant name pill */}
              <Link
                href={`/restaurants/${slug}`}
                className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-white/15 border border-white/25 backdrop-blur-sm text-xs font-semibold uppercase tracking-[0.15em] hover:bg-white/25 transition-colors"
              >
                <span className="w-1.5 h-1.5 rounded-full bg-green-300" />
                {restaurantName}
              </Link>

              <h1 className="mt-5 text-4xl sm:text-5xl lg:text-6xl font-extrabold leading-tight tracking-tight">
                Join our{" "}
                <span className="italic text-yellow-200">team</span>
              </h1>

              <p className="mt-5 text-base sm:text-lg text-white/90 max-w-2xl leading-relaxed">
                We&apos;re growing fast and looking for passionate people to join
                us. Explore open positions at {restaurantName} and take the next
                step in your hospitality career.
              </p>

              {/* Stats */}
              <div className="mt-8 flex flex-wrap items-center gap-x-8 gap-y-4">
                <StatItem value={vacancies.length} label="Open Positions" />
                <Divider />
                <StatItem value={departments.length} label="Departments" />
                <Divider />
                <StatItem value={jobTypes.length} label="Job Types" />
                {city && (
                  <>
                    <Divider />
                    <StatItem value={1} label="Location" />
                  </>
                )}
              </div>
            </div>

            {/* Right: Circular badge */}
            <div className="flex justify-center lg:justify-end">
              <OpeningsBadge count={openCount} />
            </div>
          </div>
        </div>

        {/* Wave divider */}
        <div className="absolute bottom-0 left-0 right-0 leading-none">
          <svg
            viewBox="0 0 1440 60"
            className="w-full h-8 sm:h-12"
            preserveAspectRatio="none"
          >
            <path
              fill="#faf9f6"
              d="M0,32 C240,64 480,0 720,16 C960,32 1200,64 1440,32 L1440,60 L0,60 Z"
            />
          </svg>
        </div>
      </header>

      {/* ─── Main ─── */}
      <main className="bg-[#faf9f6]">
        <div className="max-w-7xl mx-auto px-5 sm:px-8 lg:px-12 py-10 sm:py-14">
          

          {/* Vacancy list */}
          <VacancyList vacancies={vacancies} />
        </div>
      </main>
    </>
  );
}

// ─── Stat Item ───
function StatItem({ value, label }: { value: number; label: string }) {
  return (
    <div>
      <div className="text-2xl sm:text-3xl font-extrabold text-yellow-200">
        {value}
        <span className="text-yellow-200/60">+</span>
      </div>
      <div className="text-xs uppercase tracking-wider text-white/70 font-semibold mt-0.5">
        {label}
      </div>
    </div>
  );
}

// ─── Divider ───
function Divider() {
  return <div className="hidden sm:block w-px h-10 bg-white/25" />;
}

// ─── Circular Openings Badge ───
function OpeningsBadge({ count }: { count: number }) {
  const size = 180;
  const strokeWidth = 8;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  // 20+ openings = full ring
  const progress = Math.min(count / 20, 1);
  const dashOffset = circumference * (1 - progress);

  return (
    <div className="relative shrink-0 flex items-center justify-center">
      {/* Outer glow */}
      <div className="absolute inset-0 rounded-full bg-yellow-300/30 blur-3xl animate-pulse" />

      {/* Main circle */}
      <div className="relative w-44 h-44 sm:w-52 sm:h-52 lg:w-60 lg:h-60">
        {/* Rotating dashed outer ring */}
        <svg
          className="absolute inset-0 w-full h-full animate-[spin_20s_linear_infinite]"
          viewBox="0 0 200 200"
          fill="none"
        >
          <circle
            cx="100"
            cy="100"
            r="94"
            stroke="rgba(255,255,255,0.2)"
            strokeWidth="1"
            strokeDasharray="4 6"
          />
        </svg>

        {/* Progress ring */}
        <svg
          className="absolute inset-0 w-full h-full -rotate-90"
          viewBox="0 0 200 200"
          fill="none"
        >
          <circle
            cx="100"
            cy="100"
            r={radius * (200 / size) * 0.9}
            stroke="rgba(255,255,255,0.15)"
            strokeWidth={strokeWidth}
          />
          <circle
            cx="100"
            cy="100"
            r={radius * (200 / size) * 0.9}
            stroke="#fef08a"
            strokeWidth={strokeWidth}
            strokeLinecap="round"
            strokeDasharray={circumference * 0.9}
            strokeDashoffset={dashOffset * 0.9}
            style={{
              transition: "stroke-dashoffset 1.5s ease-out",
              filter: "drop-shadow(0 0 8px rgba(254,240,138,0.7))",
            }}
          />
        </svg>

        {/* Inner content */}
        <div className="absolute inset-3 sm:inset-4 rounded-full bg-gradient-to-br from-white/20 to-white/10 backdrop-blur-sm border border-white/30 flex flex-col items-center justify-center text-center p-4">
          <div className="text-4xl sm:text-5xl lg:text-6xl font-extrabold text-yellow-100 leading-none">
            {count}
          </div>
          <div className="text-[10px] sm:text-xs uppercase tracking-[0.2em] text-white/80 font-bold mt-2">
            Now Hiring
          </div>
          <div className="w-8 h-0.5 bg-yellow-200/70 rounded-full mt-2" />
          <div className="text-[9px] sm:text-[10px] text-white/70 mt-2 leading-tight">
            Position{count !== 1 ? "s" : ""} available
          </div>
        </div>

        {/* Pulsing live dot */}
        <div className="absolute top-2 right-3 sm:top-3 sm:right-4">
          <span className="relative flex h-2.5 w-2.5">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-green-300 opacity-75" />
            <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-green-300" />
          </span>
        </div>
      </div>
    </div>
  );
}