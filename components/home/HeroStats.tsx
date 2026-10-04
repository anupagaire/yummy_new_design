import { getHeroStats, type HeroStat } from '@/lib/directory';

/**
 * The homepage hero's stat row.
 *
 * This is a *server* component on purpose: `Hero` is a client component that
 * ships in the initial shell, so it receives this rendered tree as a prop and
 * wraps it in its own Suspense boundary. That way the hero still paints without
 * waiting on the API, but the counters arrive as real server-rendered markup
 * (crawlable, no client fetch) instead of a hardcoded claim.
 */

const ROW_CLASS =
  'flex flex-wrap items-center justify-center lg:justify-start gap-x-8 gap-y-4 mt-10';

function StatRow({ stats }: { stats: HeroStat[] }) {
  return (
    <div className={ROW_CLASS}>
      {stats.map((stat) => (
        <div key={stat.label} className="flex items-center gap-2 text-parchment">
          <span className="text-lg" aria-hidden>
            {stat.icon}
          </span>
          <div className="text-left leading-tight">
            <div className="text-sm sm:text-base font-semibold">{stat.value}</div>
            <div className="text-[10px] sm:text-xs text-parchment/60">{stat.label}</div>
          </div>
        </div>
      ))}
    </div>
  );
}

/** Same geometry as the loaded row, so streaming it in costs no layout shift. */
export function HeroStatsFallback() {
  return (
    <div className={ROW_CLASS} aria-hidden="true">
      {[0, 1, 2, 3, 4].map((i) => (
        <div key={i} className="flex items-center gap-2 animate-pulse">
          <span className="w-5 h-5 rounded-full bg-parchment/20" />
          <div className="text-left leading-tight space-y-1">
            <div className="h-4 w-12 rounded bg-parchment/20" />
            <div className="h-3 w-16 rounded bg-parchment/10" />
          </div>
        </div>
      ))}
    </div>
  );
}

export default async function HeroStats() {
  const stats = await getHeroStats();
  // No data yet (or a cold backend) — render nothing rather than a fake number.
  if (stats.length === 0) return null;
  return <StatRow stats={stats} />;
}
