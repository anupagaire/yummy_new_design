'use client';

import Link from 'next/link';
import Image from 'next/image';
import { usePathname } from 'next/navigation';
import {
  Bell, Boxes, ChefHat, ClipboardCheck, ClipboardList, Clock, HandPlatter, LogOut,
  PanelLeftClose, PanelLeftOpen, ReceiptText, Trash2, UserRound, X,
} from 'lucide-react';

import { useAuth } from '@/context/AuthContext';
import { useNotifications } from '@/context/NotificationContext';
import { useCoverage } from '@/hooks/useCoverage';
import type { DutyKey } from '@/lib/coverage';
import {
  canOpenWorkspaceRoute, isWorkforceRole, workspaceHome, WORKSPACE_BOARD_LABEL,
  type WorkforceRole,
} from '@/lib/roles';

/** One route + icon per board; the names come from `WORKSPACE_BOARD_LABEL`. */
const WORKSPACE_ITEM: Record<WorkforceRole, { href: string; icon: typeof ChefHat }> = {
  kitchen: { href: '/kitchen', icon: ChefHat },
  waiter: { href: '/waiter', icon: HandPlatter },
  billing: { href: '/billing', icon: ReceiptText },
  staff: { href: '/staff', icon: ClipboardList },
};

/**
 * Fixed order of the covered boards.
 *
 * It must not depend on the path: a billing user clicking "Waiter" used to see
 * that board jump to the top, because the workspace pages hand the sidebar the
 * board they render instead of the signed-in role.
 */
const BOARD_ORDER: DutyKey[] = ['kitchen', 'waiter', 'billing'];

interface WorkforceSidebarProps {
  role: WorkforceRole;
  isOpen: boolean;
  onClose: () => void;
  collapsed?: boolean;
  onToggleCollapse?: () => void;
}

/**
 * Sidebar for the operational workspaces (Kitchen / Waiter / Billing / Staff).
 *
 * These roles previously had a header only, so My profile and My attendance
 * dropped them onto a public-site style page. This is deliberately a *small*
 * nav: the role's own workspace plus the two personal pages. Admin pages
 * (content, website, plans and subscription, settings) never appear here —
 * those live in `AdminSidebar`, which these roles must not reach.
 */
export default function WorkforceSidebar({
  role,
  isOpen,
  onClose,
  collapsed = false,
  onToggleCollapse,
}: WorkforceSidebarProps) {
  const pathname = usePathname();
  const { currentUser, logout } = useAuth();
  const { unreadCount } = useNotifications();

  // The *account's* own role, never the board currently on screen. Workspace
  // pages pass the board they render (the billing console passes "kitchen" for
  // its kitchen tab), which made this sidebar re-sort itself on every click.
  const ownRole: WorkforceRole = isWorkforceRole(currentUser?.role) ? currentUser.role : role;
  const workspaceLabel = WORKSPACE_BOARD_LABEL[ownRole].own;
  const { duty } = useCoverage();

  // The boards this account may actually work: its own first, then the ones it
  // covers *and* is allowed to open — a kitchen account has no `/waiter` route,
  // so listing it would only bounce them back to their own board. `i_can_act` is
  // permission-based on the server, so this only decides what is on screen; the
  // backend enforces the same rules when a button is pressed.
  const boards = [
    ownRole,
    ...BOARD_ORDER.filter(
      (key) =>
        key !== ownRole &&
        Boolean(duty(key)?.i_can_act) &&
        canOpenWorkspaceRoute(ownRole, WORKSPACE_ITEM[key].href),
    ),
  ];

  const items = [
    ...boards.map((key, index) => ({
      ...WORKSPACE_ITEM[key],
      // Only the first entry is the user's own board; the rest are cover, and
      // they are labelled by board instead of as a personal queue.
      label: index === 0
        ? WORKSPACE_BOARD_LABEL[key].own
        : WORKSPACE_BOARD_LABEL[key].board,
      covering: index > 0,
    })),
    // Kitchen-only inventory slice. These live under /kitchen so a cook never
    // needs the admin panel; the backend enforces what each page may do, and
    // costs are stripped server-side for this role.
    ...(ownRole === 'kitchen'
      ? [
          { href: '/kitchen/inventory/stock', label: 'Stock & Ledger', icon: Boxes, covering: false },
          { href: '/kitchen/inventory/wastage', label: 'Wastage', icon: Trash2, covering: false },
          { href: '/kitchen/inventory/stock-counts', label: 'Stock Counts', icon: ClipboardCheck, covering: false },
          { href: '/kitchen/inventory/recipes', label: 'Recipes', icon: ChefHat, covering: false },
        ]
      : []),
    { href: '/notifications', label: 'Notifications', icon: Bell, covering: false },
    { href: '/profile/attendance', label: 'My attendance', icon: Clock, covering: false },
    { href: '/profile', label: 'My profile', icon: UserRound, covering: false },
  ];

  /**
   * Whether a route "owns" the current path.
   *
   * `/profile` must match exactly, otherwise it would also light up while the
   * user is on `/profile/attendance`.
   */
  const matchesPath = (href: string) =>
    href === '/profile'
      ? pathname === '/profile'
      : pathname === href || pathname.startsWith(`${href}/`);

  /**
   * Only the **most specific** match is active.
   *
   * Every board root is a prefix of the pages under it (`/kitchen` also matches
   * `/kitchen/inventory/stock`), so a plain `startsWith` test lit up both the
   * board link and the inventory page at once. Picking the longest matching
   * href keeps exactly one entry highlighted, and stays correct for deeper
   * routes without special-casing each pair.
   */
  const activeHref = items
    .map((item) => item.href)
    .filter(matchesPath)
    .sort((a, b) => b.length - a.length)[0];

  const isActive = (href: string) => href === activeHref;

  return (
    <>
      {isOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/40 backdrop-blur-sm lg:hidden"
          onClick={onClose}
          aria-hidden="true"
        />
      )}

      <aside
        className={`
          fixed inset-y-0 left-0 z-50 flex flex-col border-r border-primary/10 bg-white
          transition-all duration-300 ease-in-out lg:static
          lg:shadow-sm shadow-xl
          ${collapsed ? 'lg:w-16' : 'lg:w-56'}
          w-56
          ${isOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'}
        `}
      >
        {/* Brand — links back to this role's own workspace, which is the only
            place they can reach. */}
        <div className="flex shrink-0 items-center justify-between border-b border-primary/10 p-3">
          <Link href={workspaceHome(ownRole)} className="flex items-center gap-2" title={workspaceLabel}>
            {collapsed ? (
              <div className="mx-auto flex h-10 w-10 items-center justify-center">
                <Image src="/logo.png" alt="YN" width={567} height={208} loading="eager" className="h-full w-full object-contain" />
              </div>
            ) : (
              <div className="flex h-11 w-44 items-center justify-center">
                <Image src="/logo.png" alt="Yummy Nepal" width={567} height={208} loading="eager" className="h-full w-full object-contain" />
              </div>
            )}
          </Link>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close menu"
            className="rounded-lg p-1.5 text-primary transition-colors hover:bg-primary/10 lg:hidden"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto px-2 py-3">
          {!collapsed && (
            <p className="px-3 py-1.5 text-[9px] font-bold uppercase tracking-wider text-primary/30">
              Workspace
            </p>
          )}
          <ul className="space-y-0.5">
            {items.map((item) => {
              const active = isActive(item.href);
              return (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    onClick={onClose}
                    title={collapsed ? item.label : undefined}
                    aria-current={active ? 'page' : undefined}
                    className={`
                      group relative flex items-center gap-2 rounded-lg px-3 py-2 text-sm transition-all duration-200
                      ${collapsed ? 'justify-center px-2' : ''}
                      ${active
                        ? 'bg-gradient-to-r from-primary/10 to-primary/5 font-medium text-primary shadow-sm'
                        : 'text-gray-600 hover:bg-primary/5 hover:text-primary'}
                    `}
                  >
                    <item.icon className={`h-4 w-4 shrink-0 transition-all ${active ? 'text-primary' : 'text-gray-400 group-hover:text-primary'}`} />
                    {!collapsed && <span className="flex-1 truncate">{item.label}</span>}
                    {item.covering && !collapsed ? (
                      <span
                        className="shrink-0 rounded-full bg-amber-100 px-1.5 py-0.5 text-[9px] font-bold text-amber-800"
                        title="Available to you as cover"
                      >
                        cover
                      </span>
                    ) : null}
                    {item.href === '/notifications' && unreadCount > 0 ? (
                      collapsed ? (
                        <span className="absolute right-1 top-1 h-2 w-2 rounded-full bg-accent" aria-hidden="true" />
                      ) : (
                        <span className="shrink-0 rounded-full bg-accent px-1.5 py-0.5 text-[10px] font-bold text-white">
                          {unreadCount > 99 ? '99+' : unreadCount}
                        </span>
                      )
                    ) : null}
                    {active && (
                      <span className={`absolute h-6 w-1 rounded-full bg-primary ${collapsed ? 'right-0' : 'right-2'}`} />
                    )}
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>

        <div className="shrink-0 border-t border-primary/10 bg-gray-50/50 p-3">
          {currentUser && (
            <Link
              href="/profile"
              title={collapsed ? currentUser.name || 'Profile' : undefined}
              className={`mb-2 flex items-center gap-2 rounded-lg bg-primary/5 px-2 py-1.5 transition-colors hover:bg-primary/10 ${collapsed ? 'justify-center' : ''}`}
            >
              <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-primary to-primary/70 text-xs font-bold text-white">
                {currentUser.name?.charAt(0)?.toUpperCase() || 'U'}
              </div>
              {!collapsed && (
                <div className="min-w-0 flex-1">
                  <p className="truncate text-xs font-semibold text-primary">{currentUser.name || 'User'}</p>
                  <p className="truncate text-[10px] text-primary/50">
                    {currentUser.role || ''}
                  </p>
                </div>
              )}
            </Link>
          )}

          {onToggleCollapse && (
            <button
              type="button"
              onClick={onToggleCollapse}
              title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
              className={`mb-1 hidden w-full items-center gap-2 rounded-lg px-2 py-1.5 text-xs font-medium text-primary/60 transition-all hover:bg-primary/5 lg:flex ${collapsed ? 'justify-center' : ''}`}
            >
              {collapsed
                ? <PanelLeftOpen className="h-3.5 w-3.5" />
                : <><PanelLeftClose className="h-3.5 w-3.5" /><span>Collapse</span></>}
            </button>
          )}

          <button
            type="button"
            onClick={() => logout()}
            title={collapsed ? 'Logout' : undefined}
            className={`flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-xs font-medium text-red-500 transition-all hover:bg-red-50 ${collapsed ? 'justify-center' : ''}`}
          >
            <LogOut className="h-3.5 w-3.5" />
            {!collapsed && <span>Logout</span>}
          </button>
        </div>
      </aside>
    </>
  );
}

export type { WorkforceRole };
