'use client';

import { useMemo } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { ArrowRight, Crown, LayoutGrid } from 'lucide-react';

import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { useAuth } from '@/context/AuthContext';
import { useNotifications } from '@/context/NotificationContext';
import {
  type AdminNavItem,
  type AdminNavSectionView,
  INVENTORY_HREF_PREFIX,
  buildAdminNavSections,
  navItemPlanFeature,
  resolveAdminNav,
} from '@/lib/adminNav';
import { usePlanLimits } from '@/lib/planFeatures';

/**
 * "Everything in one place" — every page this user may open, on the dashboard.
 *
 * The sidebar already lists all of them, but it is a long scroll with most
 * sections folded, so the dashboard is where an owner actually looks for a page
 * they use rarely (stock counts, discount caps, custom domain). This renders the
 * same model, so a page can never be in one and missing from the other.
 *
 * Three groups matter here:
 *  - pages this user can open (role, brand and plan all pass) — full tiles;
 *  - pages only the *plan* blocks — summarised in an upgrade strip, and only for
 *    the brand owner, because a branch manager cannot change the plan;
 *  - pages the role may not see at all — not rendered anywhere, so nobody is
 *    advertised a door they cannot walk through.
 */

/** Human names for the plan features an item can be gated on. */
const FEATURE_LABELS: Record<string, string> = {
  inventory_enabled: 'Inventory management',
  hero_slider: 'Hero slider',
  custom_domain_enabled: 'Custom domain',
  max_branches: 'Multiple branches',
};

export default function DashboardHub({ badges = {} }: { badges?: Record<string, number> }) {
  const pathname = usePathname();
  const { currentUser, isBrandOwner, isLoading } = useAuth();
  const { unreadCount } = useNotifications();
  const { limits: planLimits } = usePlanLimits();

  const { visible, locked } = resolveAdminNav({
    currentUser,
    isBrandOwner,
    isLoading,
    planLimits,
  });

  const sections: AdminNavSectionView[] = useMemo(
    () => buildAdminNavSections(visible).filter((section) => section.items.length > 0),
    [visible],
  );

  /**
   * What the plan is holding back, as one line per feature.
   *
   * Grouping by feature (rather than listing all sixteen inventory pages) is the
   * difference between an upsell and a wall of noise.
   */
  const lockedFeatures = useMemo(() => {
    const byFeature = new Map<string, AdminNavItem[]>();
    for (const item of locked) {
      const feature = navItemPlanFeature(item);
      if (!feature) continue;
      byFeature.set(feature, [...(byFeature.get(feature) ?? []), item]);
    }
    return [...byFeature.entries()].map(([feature, items]) => ({
      feature,
      label: FEATURE_LABELS[feature] ?? items.map((item) => item.title).join(', '),
      count: items.length,
    }));
  }, [locked]);

  // While the profile is still loading `resolveAdminNav` returns nothing, and an
  // empty hub reads as "your account is broken". Render nothing for that beat.
  if (isLoading) return null;

  const badgeCount = (item: AdminNavItem): number => {
    if (!item.badgeKey) return 0;
    if (item.badgeKey === 'notifications') return unreadCount;
    return badges[item.badgeKey] ?? 0;
  };

  const renderTile = (item: AdminNavItem) => {
    const count = badgeCount(item);
    // The dashboard links to itself; a "Dashboard" tile on the dashboard is
    // clutter, not a shortcut.
    if (item.href === pathname) return null;

    return (
      <Link
        key={item.href}
        href={item.href}
        className="group flex items-start gap-3 rounded-xl border border-gray-100 p-3 transition-colors hover:border-primary/30 hover:bg-primary/5"
      >
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
          <item.icon className="h-4 w-4" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="flex items-center gap-1.5">
            <span className="truncate text-[13px] font-semibold text-gray-800 group-hover:text-primary">
              {item.title}
            </span>
            {/* Pending work is the one thing worth surfacing on a hub tile. */}
            {count > 0 && (
              <span className="shrink-0 rounded-full bg-red-500 px-1.5 py-px text-[10px] font-bold text-white">
                {count > 99 ? '99+' : count}
              </span>
            )}
          </span>
          {item.description && (
            <span className="mt-0.5 block text-[11px] leading-snug text-gray-500">
              {item.description}
            </span>
          )}
        </span>
      </Link>
    );
  };

  return (
    <section className="mb-6 sm:mb-8">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2 sm:mb-4">
        <h2 className="flex items-center gap-2 text-base font-semibold text-gray-800 sm:text-lg md:text-xl">
          <LayoutGrid className="h-4 w-4 text-[#513012] sm:h-5 sm:w-5" />
          Everything in one place
        </h2>
        <p className="text-[11px] text-gray-400 sm:text-xs">
          {visible.length} page{visible.length === 1 ? '' : 's'} your role can open
        </p>
      </div>

      {/* Pages the plan blocks. Brand-only: a branch manager cannot buy a plan,
          and the billing page is not theirs to see either. */}
      {isBrandOwner && lockedFeatures.length > 0 && (
        <Card className="mb-4 border-amber-200 bg-amber-50/60 shadow-sm">
          <CardContent className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="min-w-0">
              <p className="flex items-center gap-1.5 text-sm font-semibold text-amber-900">
                <Crown className="h-4 w-4" />
                Not in your current plan
              </p>
              <p className="mt-1 text-xs leading-relaxed text-amber-800">
                {lockedFeatures.map((entry) => entry.label).join(' · ')} — hidden from the menu
                until your plan includes {lockedFeatures.length === 1 ? 'it' : 'them'}.
              </p>
            </div>
            <Button
              asChild
              size="sm"
              className="shrink-0 bg-[#513012] text-white hover:bg-[#3f250e]"
            >
              <Link href="/restaurant-admin/subscription">See plans</Link>
            </Button>
          </CardContent>
        </Card>
      )}

      <div className="space-y-4">
        {sections.map((section) => (
          <Card key={section.key} className="shadow-sm">
            <CardContent className="p-4 sm:p-5">
              <div className="mb-3">
                <h3 className="text-sm font-semibold text-[#513012]">{section.title}</h3>
                <p className="text-[11px] text-gray-400">{section.blurb}</p>
              </div>

              {/* Inventory is too big for one grid, so it keeps the sidebar's
                  sub-groups (Stock, Purchasing, …) as labelled blocks. */}
              {section.groups ? (
                <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
                  {section.groups
                    .filter((group) => group.items.length > 0)
                    .map((group) => (
                      <div key={group.key}>
                        <p className="mb-1.5 text-[10px] font-bold uppercase tracking-wider text-gray-400">
                          {group.label}
                        </p>
                        <div className="grid grid-cols-1 gap-2 2xl:grid-cols-2">
                          {group.items.map(renderTile)}
                        </div>
                      </div>
                    ))}
                </div>
              ) : (
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                  {section.items.map(renderTile)}
                </div>
              )}
            </CardContent>
          </Card>
        ))}
      </div>

      {visible.length <= 1 && (
        <p className="mt-3 text-xs text-gray-500">
          Your role has no pages to open yet — ask the owner to review your permissions.
        </p>
      )}

      {/* A pointer for anyone who scrolled this far expecting a long list. */}
      {visible.some((item) => item.href.startsWith(INVENTORY_HREF_PREFIX)) && (
        <p className="mt-3 flex items-center gap-1 text-[11px] text-gray-400">
          Tip: every one of these is also in the sidebar, grouped the same way.
          <ArrowRight className="h-3 w-3" />
        </p>
      )}
    </section>
  );
}
