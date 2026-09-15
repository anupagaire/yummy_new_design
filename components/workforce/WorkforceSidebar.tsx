'use client';

import Link from 'next/link';
import Image from 'next/image';
import { usePathname } from 'next/navigation';
import {
  Bell, ChefHat, ClipboardList, Clock, HandPlatter, LogOut, PanelLeftClose, PanelLeftOpen,
  ReceiptText, UserRound, X,
} from 'lucide-react';

import { useAuth } from '@/context/AuthContext';
import { useNotifications } from '@/context/NotificationContext';
import { useCoverage } from '@/hooks/useCoverage';
import type { DutyKey } from '@/lib/coverage';
import { workspaceHome, type WorkforceRole } from '@/lib/roles';

/** The one and only entry per role — the sidebar shows nothing else. */
const WORKSPACE_ITEM: Record<WorkforceRole, { href: string; label: string; icon: typeof ChefHat }> = {
  kitchen: { href: '/kitchen', label: 'Kitchen Display', icon: ChefHat },
  waiter: { href: '/waiter', label: 'My Orders', icon: HandPlatter },
  billing: { href: '/billing', label: 'Billing Counter', icon: ReceiptText },
  staff: { href: '/staff', label: 'Orders', icon: ClipboardList },
};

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

  const workspace = WORKSPACE_ITEM[role];
  const { duty } = useCoverage();

  // The boards this account may actually work: its own, plus the ones it covers
  // (the billing counter can run kitchen/serving; the kitchen can serve). The
  // backend enforces the same rules — this only decides what is on screen.
  const boards = [workspace];
  (['kitchen', 'waiter', 'billing'] as DutyKey[]).forEach((key) => {
    if (key === role) return;
    const state = duty(key);
    if (!state?.i_can_act) return;
    boards.push(WORKSPACE_ITEM[key as WorkforceRole]);
  });

  const items = [
    ...boards.map((board) => ({
      ...board,
      covering: boards.length > 1 && board.href !== workspace.href,
    })),
    { href: '/notifications', label: 'Notifications', icon: Bell, covering: false },
    { href: '/profile/attendance', label: 'My attendance', icon: Clock, covering: false },
    { href: '/profile', label: 'My profile', icon: UserRound, covering: false },
  ];

  // `/profile` must match exactly, otherwise it would also light up while the
  // user is on `/profile/attendance`.
  const isActive = (href: string) =>
    href === '/profile'
      ? pathname === '/profile'
      : pathname === href || pathname.startsWith(`${href}/`);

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
          <Link href={workspaceHome(role)} className="flex items-center gap-2" title={workspace.label}>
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
