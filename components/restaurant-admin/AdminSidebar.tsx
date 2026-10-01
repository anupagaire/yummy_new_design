'use client';

import Link from 'next/link';
import Image from 'next/image';
import { usePathname } from 'next/navigation';
import { ChevronDown, ChevronRight, Crown, LogOut, X } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { useNotifications } from '@/context/NotificationContext';
import { useRealtimeStream } from '@/components/restaurant-admin/RealtimeProvider';
import { useState, useEffect, useCallback, useMemo, useSyncExternalStore } from 'react';
import {
  type AdminNavItem,
  type InventoryGroup,
  buildAdminNavSections,
  isAdminNavItemActive,
  planHasFeature,
  resolveAdminNav,
} from '@/lib/adminNav';
import { usePlanLimits } from '@/lib/planFeatures';

// ── Persisted nav fold state ────────────────────────────────────────────────
// Kept in localStorage so the sidebar opens the way the user left it.

/** Where the fold state of every group is stored. */
const OPEN_GROUPS_KEY = 'admin_sidebar_open_groups';
/** Same-tab change signal — the native `storage` event only fires in *other* tabs. */
const OPEN_GROUPS_EVENT = 'admin-sidebar-open-groups';
const EMPTY_OPEN_GROUPS = '{}';

/** The server has no localStorage, so it renders everything unfolder-overridden. */
function getServerOpenGroups(): string {
  return EMPTY_OPEN_GROUPS;
}

function readOpenGroups(): string {
  try {
    return window.localStorage.getItem(OPEN_GROUPS_KEY) ?? EMPTY_OPEN_GROUPS;
  } catch {
    // Private mode and hardened cookie settings can throw on access.
    return EMPTY_OPEN_GROUPS;
  }
}

function subscribeOpenGroups(onChange: () => void): () => void {
  window.addEventListener('storage', onChange);
  window.addEventListener(OPEN_GROUPS_EVENT, onChange);
  return () => {
    window.removeEventListener('storage', onChange);
    window.removeEventListener(OPEN_GROUPS_EVENT, onChange);
  };
}

/** Parse the stored map, dropping anything that is not a boolean. */
function parseOpenGroups(raw: string): Record<string, boolean> {
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {};
    return Object.fromEntries(
      Object.entries(parsed as Record<string, unknown>)
        .filter(([, value]) => typeof value === 'boolean'),
    ) as Record<string, boolean>;
  } catch {
    return {};
  }
}

/** Persist one group's fold and notify this tab's subscribers. */
function writeGroupOpen(title: string, open: boolean): void {
  try {
    const next = { ...parseOpenGroups(readOpenGroups()), [title]: open };
    window.localStorage.setItem(OPEN_GROUPS_KEY, JSON.stringify(next));
    window.dispatchEvent(new Event(OPEN_GROUPS_EVENT));
  } catch {
    // Storage unavailable (private mode / quota): the fold just won't persist.
  }
}

interface AdminSidebarProps {
  isOpen: boolean;
  onClose: () => void;
  collapsed?: boolean;
  onToggleCollapse?: () => void;
}

export default function AdminSidebar({ isOpen, onClose, collapsed = false }: AdminSidebarProps) {
  const pathname = usePathname();
  const { currentUser, logout, isBrandOwner, isLoading } = useAuth();

  // Subscription plan limits — cached across mounts. The dashboard hub reads the
  // same cache, so the sidebar and the hub can never disagree about the plan.
  const { limits: planLimits } = usePlanLimits();

  // Real-time unread notification count from NotificationContext
  const { unreadCount } = useNotifications();

  // Badge counts for pending items (orders, subscription)
  const [badges, setBadges] = useState<Record<string, number>>({});

  const fetchBadges = useCallback(async () => {
    try {
      const token = typeof window !== 'undefined' ? localStorage.getItem('access_token') ?? '' : '';
      const base = process.env.NEXT_PUBLIC_API_URL ?? '';
      const branchId = typeof window !== 'undefined' ? localStorage.getItem('branch_id') ?? '' : '';
      const branchSuffix = branchId && branchId !== 'null' ? `&branch=${branchId}` : '';
      const headers = { Authorization: `Bearer ${token}` };

      const [ordersRes, paymentsRes, liveRes] = await Promise.all([
        fetch(`${base}/api/v1/admin/orders/?status=pending&page_size=1${branchSuffix}`, { headers }),
        fetch(`${base}/api/v1/subscription/payments/?status=pending&page_size=1`, { headers }),
        // Live "on shift" count for the Workforce badge. Users without the
        // manageStaff permission get a 403 here, which we treat as "no badge".
        fetch(
          `${base}/api/v1/attendance/live/${branchId && branchId !== 'null' ? `?branch=${branchId}` : ''}`,
          { headers },
        ),
      ]);

      const ordersData = ordersRes.ok ? await ordersRes.json() : { count: 0 };
      const paymentsData = paymentsRes.ok ? await paymentsRes.json() : { count: 0 };
      const liveData = liveRes.ok ? await liveRes.json() : null;

      const newBadges: Record<string, number> = {};
      if (ordersData.count) newBadges.orders = ordersData.count;
      if (paymentsData.count) newBadges.subscription = paymentsData.count;
      if (liveData?.summary?.on_shift) newBadges.attendance = liveData.summary.on_shift;
      setBadges(newBadges);
    } catch { /* ignore */ }
  }, []);

  // Fetch on mount, re-fetch on navigation
  useEffect(() => { fetchBadges(); }, [fetchBadges, pathname]);

  useEffect(() => {
    const onFocus = () => fetchBadges();
    window.addEventListener('focus', onFocus);
    return () => window.removeEventListener('focus', onFocus);
  }, [fetchBadges]);

  const realtime = useRealtimeStream();
  useEffect(() => {
    if (!realtime) return;
    // One order usually produces a *burst* of events (a status change per
    // batch, item edits, dispatch + coverage in the same second), and badges
    // cost three requests. Firing them per event hammered the API during a rush
    // for information nobody reads that precisely — coalesce each burst into a
    // single refresh, which is still well within "the badge is right".
    let timer: ReturnType<typeof setTimeout> | null = null;
    const refresh = () => {
      if (timer) clearTimeout(timer);
      timer = setTimeout(() => {
        timer = null;
        fetchBadges();
      }, 1500);
    };
    const unCreated = realtime.subscribe('order_created', refresh);
    const unUpdated = realtime.subscribe('order_updated', refresh);
    // A check-in/out elsewhere should move the on-shift badge immediately.
    const unAttendance = realtime.subscribe('attendance_changed', refresh);
    return () => {
      if (timer) clearTimeout(timer);
      unCreated();
      unUpdated();
      unAttendance();
    };
  }, [realtime, fetchBadges]);

  /**
   * Manual fold state per group title.
   *
   * `undefined` means "follow the route": an untouched group shows its items
   * only while the current page lives inside it — a folded sidebar by default,
   * with the group you are in expanded. An explicit value is the user's choice,
   * saved across reloads.
   *
   * Read through `useSyncExternalStore` rather than an effect: the server renders
   * the default snapshot while the client reads the saved one, so there is no
   * hydration mismatch, and another tab's change is picked up for free.
   */
  const openGroupsRaw = useSyncExternalStore(
    subscribeOpenGroups,
    readOpenGroups,
    getServerOpenGroups,
  );
  const openGroups = useMemo(() => parseOpenGroups(openGroupsRaw), [openGroupsRaw]);

  // The items, sections and role/plan rules live in lib/adminNav, so the
  // dashboard hub lists exactly the same pages this sidebar does.
  //
  // Both derivations build maps/arrays over the whole nav, and the sidebar
  // re-renders on every badge/notification/fold change — memoize them so an
  // unrelated re-render does not re-walk the nav on the interaction path.
  const { visible } = useMemo(
    () => resolveAdminNav({ currentUser, isBrandOwner, isLoading, planLimits }),
    [currentUser, isBrandOwner, isLoading, planLimits],
  );
  const sections = useMemo(() => buildAdminNavSections(visible), [visible]);

  const handleLogout = async () => {
    await logout();
  };

  // These builders walk the whole nav — ~60 rows of `Link` + icon. They ran on
  // *every* sidebar render, including each badge fetch, notification-count tick
  // and mobile-drawer toggle, so they are `useCallback`d and the finished tree is
  // memoized against their real inputs.
  const renderNavItem = useCallback((item: AdminNavItem, compact = false) => {
    const isActive = isAdminNavItemActive(pathname, item);
    // Show Pro tag when: (a) item is marked premium AND
    // (b) if it has a featureKey, the plan doesn't include it; otherwise always show
    const needsUpgrade = item.premium && (
      item.featureKey ? !planHasFeature(planLimits, item.featureKey) : true
    );

    return (
      <li key={item.href}>
        <Link
          href={item.href}
          onClick={onClose}
          title={collapsed ? item.title : undefined}
          // `compact` is the nested style used inside a sub-group: a smaller icon
          // and a tighter row, so the group's own label stays the visual parent
          // instead of looking like a caption above full-size buttons.
          className={`group relative flex items-center font-medium transition-colors ${
            compact
              ? 'gap-2.5 rounded-lg px-3 py-2 text-[13px]'
              : `gap-3 rounded-xl text-sm ${collapsed ? 'justify-center p-2.5' : 'px-4 py-3'}`
          } ${
            isActive
              ? 'bg-primary text-white'
              : 'text-gray-700 hover:bg-primary/5 hover:text-primary'
          }`}
        >
          <item.icon className={`shrink-0 ${compact ? 'h-4 w-4' : 'h-5 w-5'}`} />

          {!collapsed && <span className="flex-1 truncate">{item.title}</span>}

          {!collapsed && needsUpgrade && (
            <span className="flex items-center gap-1 px-1.5 py-0.5 rounded-full bg-gradient-to-r from-amber-400 to-orange-400 text-white text-[8px] font-bold uppercase tracking-wider shrink-0">
              <Crown className="w-2.5 h-2.5" />
              Pro
            </span>
          )}

          {!collapsed && item.badgeKey && (() => {
            const count = item.badgeKey === 'notifications' ? unreadCount : (badges[item.badgeKey] ?? 0);
            if (count <= 0 || needsUpgrade) return null;
            // The attendance badge is informational (who is working right now),
            // not a call to action, so it reads green instead of alarm-red.
            if (item.badgeKey === 'attendance') {
              return (
                <span className="shrink-0 rounded-full bg-emerald-100 px-1.5 py-0.5 text-[9px] font-bold text-emerald-700">
                  {count} on shift
                </span>
              );
            }
            return (
              <span className="bg-red-500 text-white text-[10px] font-bold rounded-full min-w-[18px] h-[18px] flex items-center justify-center px-1 shrink-0">
                {count > 99 ? '99+' : count}
              </span>
            );
          })()}

          {collapsed && item.badgeKey && (() => {
            const count = item.badgeKey === 'notifications' ? unreadCount : (badges[item.badgeKey] ?? 0);
            if (count > 0) {
              return (
                <span className={`absolute -top-1 -right-1 text-white text-[9px] font-bold rounded-full min-w-[14px] h-[14px] flex items-center justify-center px-0.5 ${item.badgeKey === 'attendance' ? 'bg-emerald-500' : 'bg-red-500'}`}>
                  {count > 9 ? '9+' : count}
                </span>
              );
            }
            return null;
          })()}

        </Link>
      </li>
    );
  }, [pathname, collapsed, planLimits, badges, unreadCount, onClose]);

  const renderSubGroup = useCallback((group: InventoryGroup) => {
    if (group.items.length === 0) return null;

    const expanded = openGroups[group.key]
      ?? (group.defaultOpen || group.items.some((item) => isAdminNavItemActive(pathname, item)));

    return (
      <li key={group.key}>
        <button
          type="button"
          onClick={() => writeGroupOpen(group.key, !expanded)}
          aria-expanded={expanded}
          className="flex w-full items-center gap-1.5 rounded-lg px-3 py-2 text-left transition-colors hover:bg-primary/5"
        >
          <ChevronRight
            className={`h-3.5 w-3.5 shrink-0 text-gray-400 transition-transform ${expanded ? 'rotate-90' : ''}`}
          />
          <span className="flex-1 truncate text-xs font-semibold uppercase tracking-wider text-gray-500">
            {group.label}
          </span>
          {/* While folded, the count stands in for the rows the user cannot
              see, so a group never looks empty. */}
          {!expanded && (
            <span className="shrink-0 rounded-full bg-gray-100 px-1.5 py-0.5 text-[11px] font-semibold text-gray-500">
              {group.items.length}
            </span>
          )}
        </button>
        {expanded && (
          // Nested rows are indented and compact (see renderNavItem's `compact`)
          // so the label above them reads as their parent, not a sibling.
          <ul className="mt-0.5 space-y-0.5 pl-2">
            {group.items.map((item) => renderNavItem(item, true))}
          </ul>
        )}
      </li>
    );
  }, [openGroups, pathname, renderNavItem]);

  /**
   * A nav group: a bordered card whose header toggles its items, matching the
   * super-admin sidebar so the two consoles read the same.
   *
   * The icon rail has no room for a header, so there the items always show —
   * folding them would leave those pages unreachable.
   */
  const renderSection = useCallback((title: string, items: AdminNavItem[], groups?: InventoryGroup[]) => {
    if (items.length === 0) return null;

    // Named `expanded` so it cannot be confused with the drawer's `isOpen` prop.
    const expanded = collapsed
      || (openGroups[title] ?? items.some(item => isAdminNavItemActive(pathname, item)));

    // A folded header must still carry the signals its rows would have shown,
    // otherwise folding silently hides a pending-orders or on-shift count.
    const foldedBadges = items
      .filter((item): item is AdminNavItem & { badgeKey: string } => Boolean(item.badgeKey))
      .map((item) => ({
        key: item.badgeKey,
        count: item.badgeKey === 'notifications' ? unreadCount : (badges[item.badgeKey] ?? 0),
      }))
      .filter((entry) => entry.count > 0);

    return (
      <div key={title} className={collapsed ? '' : 'overflow-hidden rounded-xl border border-primary/10'}>
        {!collapsed && (
          <button
            type="button"
            onClick={() => writeGroupOpen(title, !expanded)}
            aria-expanded={expanded}
            className="flex w-full items-center justify-between gap-2 bg-primary/5 px-4 py-3 transition-colors hover:bg-primary/10"
          >
            <span className="flex min-w-0 items-center gap-2">
              <span className="truncate text-sm font-semibold text-primary">{title}</span>
              {/* Only while folded — the rows carry these themselves once the
                  group is open. */}
              {!expanded && foldedBadges.length > 0 && (
                <span className="flex shrink-0 items-center gap-1">
                  {foldedBadges.map((entry) => (
                    entry.key === 'attendance' ? (
                      <span key={entry.key} className="rounded-full bg-emerald-100 px-1.5 py-0.5 text-[10px] font-bold text-emerald-700">
                        {entry.count} on shift
                      </span>
                    ) : (
                      <span key={entry.key} className="flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-red-500 px-1 text-[10px] font-bold text-white">
                        {entry.count > 99 ? '99+' : entry.count}
                      </span>
                    )
                  ))}
                </span>
              )}
            </span>
            {expanded
              ? <ChevronDown className="h-4 w-4 shrink-0 text-primary" />
              : <ChevronRight className="h-4 w-4 shrink-0 text-primary" />}
          </button>
        )}
        {expanded && (
          // Sub-groups instead of a flat list, but never in the icon rail:
          // there the flat `items` keep every page reachable.
          groups && !collapsed ? (
            <ul className="space-y-0.5 p-2">
              {groups.map(renderSubGroup)}
            </ul>
          ) : (
            <ul className={collapsed ? 'space-y-0.5' : 'space-y-1 p-2'}>
              {items.map(item => renderNavItem(item))}
            </ul>
          )
        )}
      </div>
    );
  }, [collapsed, openGroups, pathname, badges, unreadCount, renderNavItem, renderSubGroup]);

  // The finished tree only changes when one of those inputs actually does — not
  // when the drawer opens or an auth context provider ticks.
  const navTree = useMemo(
    () => sections.map((section) => renderSection(section.title, section.items, section.groups)),
    [sections, renderSection],
  );

  return (
    <>
      {isOpen && (
        <div
          className="fixed inset-0 bg-black/40 backdrop-blur-sm z-40 lg:hidden"
          onClick={onClose}
        />
      )}

      {/* Same expanded width as the super-admin sidebar (w-[280px] md:w-72).
          The icon rail keeps its own narrow width. */}
      <div className={`
        fixed lg:static inset-y-0 left-0 z-50
        bg-white border-r border-gray-100
        flex flex-col transition-all duration-300 ease-in-out
        shadow-xl lg:shadow-sm
        w-[280px] md:w-72
        ${collapsed ? 'lg:w-16' : ''}
        ${isOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'}
      `}>

        <div className="p-3 border-b border-gray-100 flex items-center justify-between bg-white shrink-0">
          {/* Logo links to the public main website, not the admin dashboard */}
          <Link
            href={process.env.NEXT_PUBLIC_SITE_URL || '/'}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center gap-2"
            title="Go to main website"
          >
            {collapsed ? (
              <div className="w-10 h-10 flex items-center justify-center mx-auto">
                <Image
                  src="/logo.png"
                  alt="YN"
                  width={567}
                  height={208}
                  loading="eager"
                  className="w-full h-full object-contain"
                />
              </div>
            ) : (
              <div className="w-48 h-12 flex items-center justify-center">
                <Image
                  src="/logo.png"
                  alt="Yummy Nepal"
                  width={567}
                  height={208}
                  loading="eager"
                  className="w-full h-full object-contain"
                />
              </div>
            )}
          </Link>

          <button
            onClick={onClose}
            className="lg:hidden p-1.5 text-primary hover:bg-primary/10 rounded-lg transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Navigation - Compact with scroll */}
        <nav className="flex-1 px-2 py-3 overflow-y-auto scrollbar-thin scrollbar-thumb-primary/10 scrollbar-track-transparent">
        {/* <nav className="flex-1 px-2 py-3 overflow-y-hidden"> */}
          <div className={collapsed ? 'space-y-1' : 'space-y-3'}>
            {/* Sections come from the shared nav model, in its display order:
                Overview, Orders & QR, Content, Locations, Workforce, Inventory,
                Website, Help & Support, Account. Empty ones drop out. */}
            {navTree}
          </div>
        </nav>

        {/* Logout. The account block that used to sit above it is gone — the
            header's user menu (right side) already shows the avatar, name,
            email and a "Go to Profile" action. */}
        <div className="p-3 border-t border-gray-100 bg-gray-50/50 shrink-0">
          <button
            onClick={handleLogout}
            title={collapsed ? 'Logout' : undefined}
            className={`flex items-center gap-2 px-2 py-1.5 w-full text-red-500 hover:bg-red-50 rounded-lg text-xs font-medium transition-all duration-200 group ${collapsed ? 'justify-center' : ''}`}
          >
            <LogOut className="w-3.5 h-3.5 transition-transform group-hover:scale-110" />
            {!collapsed && <span>Logout</span>}
          </button>
        </div>
      </div>
    </>
  );
}
