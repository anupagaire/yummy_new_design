import { getAllVacancies } from "@/lib/career/api";
import VacancyList from "@/components/career/VacancyList";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Jobs at Yummy Nepal Restaurants | Restaurant Careers in Nepal",
  description:
    "Explore restaurant jobs across Nepal. Find openings for chefs, servers, managers, and more at top hotels, cafes, and restaurants. Apply online today.",

  keywords: [
    "restaurant jobs Nepal",
    "hotel jobs Kathmandu",
    "chef jobs Nepal",
    "server jobs Nepal",
    "hospitality careers Nepal",
    "waiter jobs Kathmandu",
    "restaurant hiring Nepal",
    "Yummy Nepal careers",
    "food service jobs Nepal",
    "hotel management jobs Nepal",
  ],

  alternates: {
    canonical: "https://yummynepal.com/careers",
  },

  openGraph: {
    title: "Jobs at Yummy Nepal Restaurants | Restaurant Careers in Nepal",
    description:
      "Explore restaurant jobs across Nepal. Find openings for chefs, servers, managers, and more.",
    siteName: "Yummy Nepal",
    url: "https://yummynepal.com/careers",
    images: [
      {
        url: "/5.jpg",
        width: 1200,
        height: 630,
        alt: "Restaurant jobs in Nepal — Yummy Nepal Careers",
      },
    ],
    locale: "en_US",
    type: "website",
  },

  twitter: {
    card: "summary_large_image",
    title: "Jobs at Yummy Nepal Restaurants",
    description: "Find your next hospitality role in Nepal.",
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

export default async function Careers() {
  const vacancies = await getAllVacancies();

  const restaurantCount = new Set(vacancies.map((v) => v.restaurantSlug)).size;
  const openCount = vacancies.filter((v) => v.status === "open").length;
  const departments = Array.from(
    new Set(vacancies.map((v) => v.department))
  ).filter(Boolean);
  const locations = Array.from(
    new Set(vacancies.map((v) => v.location))
  ).filter(Boolean);

  // ─── Structured data for Google Jobs ───
  // Only include postings that can be fully described.
  const jobPostings = vacancies
    .filter((v) => v.status === "open" && !!v.deadline)
    .slice(0, 20)
    .map((v, i) => ({
      "@type": "ListItem",
      position: i + 1,
      item: {
        "@type": "JobPosting",
        title: v.title,
        description: v.description,
        datePosted: v.createdAt || new Date().toISOString(),
        validThrough: v.deadline!,
        employmentType: normalizeEmploymentType(v.jobType),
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
        ...(v.salaryMin || v.salaryMax
          ? {
              baseSalary: {
                "@type": "MonetaryAmount",
                currency: "NPR",
                value: {
                  "@type": "QuantitativeValue",
                  minValue: v.salaryMin ?? undefined,
                  maxValue: v.salaryMax ?? undefined,
                  unitText: "MONTH",
                },
              },
            }
          : {}),
      },
    }));

  return (
    <>
      {/* ─── Structured Data for Google Jobs ─── */}
      {jobPostings.length > 0 && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify({
              "@context": "https://schema.org",
              "@type": "ItemList",
              name: "Restaurant Jobs in Nepal",
              description: "Open positions at top restaurants across Nepal",
              numberOfItems: jobPostings.length,
              itemListElement: jobPostings,
            }),
          }}
        />
      )}

      {/* ─── Hero ─── */}
      <header className="relative bg-primary text-white overflow-hidden">
        {/* Decorative blobs */}
        <div className="absolute inset-0 opacity-10 pointer-events-none">
          <div className="absolute -top-20 -right-20 w-80 h-80 rounded-full bg-amber-400 blur-3xl" />
          <div className="absolute -bottom-20 -left-20 w-80 h-80 rounded-full bg-amber-600 blur-3xl" />
        </div>

        <div className="relative max-w-7xl mx-auto px-5 sm:px-8 lg:px-12 py-22 sm:py-24">
          <div className="grid lg:grid-cols-[1fr_auto] gap-10 lg:gap-16 items-center">
            {/* Left: Text Content */}
            <div className="max-w-3xl">
              <h1 className="mt-5 text-4xl sm:text-5xl lg:text-6xl font-extrabold leading-tight tracking-tight">
                Jobs at{" "}
                <span className="text-secondary italic">Yummy Nepal</span>{" "}
                restaurants
              </h1>

              <p className="mt-5 text-base sm:text-lg text-white/80 max-w-2xl leading-relaxed">
                Discover exciting career opportunities across Nepal&apos;s best
                restaurants, hotels, and cafes. Your next role is waiting for you.
              </p>

              {/* Stats */}
              <div className="mt-8 flex flex-wrap items-center gap-x-8 gap-y-4">
                <StatItem value={vacancies.length} label="Open Positions" />
                <Divider />
                <StatItem value={restaurantCount} label="Restaurants" />
                <Divider />
                <StatItem value={departments.length} label="Departments" />
                <Divider />
                <StatItem value={locations.length} label="Cities" />
              </div>
            </div>

            {/* Right: Circular Badge */}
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
          <VacancyList vacancies={vacancies} showRestaurant />
        </div>
      </main>
    </>
  );
}

// ─── Helpers ───
function normalizeEmploymentType(jobType: string | undefined): string {
  switch (jobType) {
    case "full-time":
      return "FULL_TIME";
    case "part-time":
      return "PART_TIME";
    case "contract":
      return "CONTRACTOR";
    case "internship":
      return "INTERN";
    default:
      return "FULL_TIME";
  }
}

// ─── Stat Item ───
function StatItem({ value, label }: { value: number; label: string }) {
  return (
    <div>
      <div className="text-2xl sm:text-3xl font-extrabold text-amber-400">
        {value}
        <span className="text-amber-400/60">+</span>
      </div>
      <div className="text-xs uppercase tracking-wider text-white/60 font-semibold mt-0.5">
        {label}
      </div>
    </div>
  );
}

function Divider() {
  return <div className="hidden sm:block w-px h-10 bg-white/15" />;
}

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
      <div className="absolute inset-0 rounded-full bg-amber-400/20 blur-3xl animate-pulse" />

      <div className="relative w-44 h-44 sm:w-52 sm:h-52 lg:w-60 lg:h-60">
        <svg
          className="absolute inset-0 w-full h-full animate-[spin_20s_linear_infinite]"
          viewBox="0 0 200 200"
          fill="none"
        >
          <circle
            cx="100"
            cy="100"
            r="94"
            stroke="rgba(255,255,255,0.15)"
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
            stroke="rgba(255,255,255,0.1)"
            strokeWidth={strokeWidth}
          />
          <circle
            cx="100"
            cy="100"
            r={radius * (200 / size) * 0.9}
            stroke="#fbbf24"
            strokeWidth={strokeWidth}
            strokeLinecap="round"
            strokeDasharray={circumference * 0.9}
            strokeDashoffset={dashOffset * 0.9}
            style={{
              transition: "stroke-dashoffset 1.5s ease-out",
              filter: "drop-shadow(0 0 8px rgba(251,191,36,0.6))",
            }}
          />
        </svg>

        {/* Inner content */}
        <div className="absolute inset-3 sm:inset-4 rounded-full bg-gradient-to-br from-white/10 to-white/5 backdrop-blur-sm border border-white/20 flex flex-col items-center justify-center text-center p-4">
          <div className="text-4xl sm:text-5xl lg:text-6xl font-extrabold text-amber-400 leading-none">
            {count}
          </div>
          <div className="text-[10px] sm:text-xs uppercase tracking-[0.2em] text-white/70 font-bold mt-2">
            Now Hiring
          </div>
          <div className="w-8 h-0.5 bg-amber-400/60 rounded-full mt-2" />
          <div className="text-[9px] sm:text-[10px] text-white/60 mt-2 leading-tight">
            Position{count !== 1 ? "s" : ""} available
          </div>
        </div>

        {/* Pulsing live dot */}
        <div className="absolute top-2 right-3 sm:top-3 sm:right-4">
          <span className="relative flex h-2.5 w-2.5">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-green-400 opacity-75" />
            <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-green-400" />
          </span>
        </div>
      </div>
    </div>
  );
}