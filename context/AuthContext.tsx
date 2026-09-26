'use client';

import { createContext, useContext, useState, ReactNode, useEffect, useCallback, useMemo } from 'react';
import { initPushNotifications, unsubscribePush } from '@/lib/pushNotifications';
import { dispatchAuthTokensChanged } from '@/lib/authEvents';
import {
  resolvePrimaryRole,
  canSeePrices as roleCanSeePrices,
  canSeeRevenue as roleCanSeeRevenue,
  isWorkspaceRole,
  persistRoleCookie,
} from '@/lib/roles';

const devLog = (...args: unknown[]) => {
  if (process.env.NODE_ENV === 'development') console.log(...args);
};

interface UserPermissions {
  viewOrders: boolean;
  manageOrders: boolean;
  addMenuItems: boolean;
  editMenuItems: boolean;
  menuSettings: boolean;
  globalSettings: boolean;
  /** Outlet operations policy (coverage fallbacks, escalation, sweep).
   *  Wider than `globalSettings`: branch managers tune their own branch. */
  operationsSettings: boolean;
  manageStaff: boolean;
  // Inventory module (mirrors backend inventory codenames; backend enforces)
  inventory: boolean;
  inventoryItems: boolean;
  inventoryCategories: boolean;
  inventoryUnits: boolean;
  inventorySuppliers: boolean;
  inventoryPurchaseOrders: boolean;
  inventoryReceiving: boolean;
  inventoryRecipes: boolean;
  inventoryWastage: boolean;
  inventoryStockCounts: boolean;
  inventoryTransfers: boolean;
  inventoryStock: boolean;
  inventoryAlerts: boolean;
  inventoryValuation: boolean;
  inventoryReports: boolean;
  inventoryAudit: boolean;
  inventorySettings: boolean;
  /** Kitchen/Waiter are always false — the backend also strips prices. */
  viewPrices: boolean;
  /** Billing Counter is false (per-order prices only, no revenue totals). */
  viewRevenue: boolean;
}

interface CurrentUser {
  id: number;
  name: string;
  email?: string;
  role: string;
  /** Set when the account is a dedicated Kitchen/Waiter/Billing workspace. */
  workspace?: 'kitchen' | 'waiter' | 'billing' | null;
  permissions: UserPermissions;
}

interface UserProfile {
  id: number;
  email: string;
  first_name: string;
  last_name: string;
  contact_no?: string;
  address?: string;
  restaurant?: number;
  onboarding_completed?: boolean ;
}

interface AuthContextType {
  currentUser: CurrentUser | null;
  profile: UserProfile | null;
  profileLoading: boolean;
  login: (user: CurrentUser) => void;
  logout: () => Promise<void>;
  isAuthenticated: boolean;
  isLoading: boolean;
  refetchProfile: () => Promise<void>;
  token: string | null;
  /**
   * Multi-branch: the currently-selected branch id.  When null the brand
   * (top-level restaurant) is the active scope.  Persisted in localStorage
   * so a page reload keeps the selected branch.
   */
  branchId: number | null;
  setBranchId: (id: number | null) => void;
  /** True when the user's restaurant IS the brand (no parent). */
  isBrandOwner: boolean;
  /** Price/revenue visibility for the current role (backend-enforced). */
  canSeePrices: boolean;
  canSeeRevenue: boolean;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

function buildUserFromProfile(me: any): CurrentUser {
  const roleNames: string[] = (me?.roles ?? []).map((r: any) => r?.name ?? '');
  const role = me?.role || resolvePrimaryRole(roleNames, !!me?.restaurant);

  const r = String(role).toLowerCase();
  const isOwnerOrAdmin = r === 'owner' || r === 'admin' || r === 'super_admin';
  const isBranchManager = r === 'branch_manager';
  const isStaff = r === 'staff';
  const isKitchen = r === 'kitchen';
  const isWaiter = r === 'waiter';
  const isBilling = r === 'billing';

  const backendPerms: string[] = (me?.roles ?? []).flatMap((role: any) =>
    (role?.permissions ?? []).map((p: any) => p?.codename ?? '')
  );

  const hasPerm = (codename: string) =>
    isOwnerOrAdmin || isBranchManager || isStaff || backendPerms.includes(codename) || false;

  // Inventory access is role-based: admin/brand owner full access, branch
  // managers operational, staff their branch documents, and config/approval
  // pages stay admin-only (the backend enforces the real permissions).
  const invOperational = isOwnerOrAdmin || isBranchManager || isStaff;

  // Price/revenue visibility mirrors the backend. An explicit permission wins
  // so a custom role granted `view_order_prices` still sees prices.
  const viewPrices = backendPerms.includes('view_order_prices') || roleCanSeePrices(role);
  const viewRevenue = backendPerms.includes('view_revenue') || roleCanSeeRevenue(role);

  return {
    id: me.id,
    name: me.name || `${me.first_name || ''} ${me.last_name || ''}`.trim() || me.email || 'User',
    email: me.email,
    role,
    workspace: isWorkspaceRole(role) ? (r as 'kitchen' | 'waiter' | 'billing') : null,
    permissions: {
      viewOrders:     isOwnerOrAdmin || isBranchManager || isStaff || isKitchen || isWaiter || isBilling || hasPerm('view_order'),
      manageOrders:   isOwnerOrAdmin || isBranchManager || isStaff || isKitchen || isWaiter || hasPerm('change_order'),
      addMenuItems:   isOwnerOrAdmin || isBranchManager || hasPerm('add_menuitem'),
      editMenuItems:  isOwnerOrAdmin || isBranchManager || hasPerm('change_menuitem'),
      menuSettings:   isOwnerOrAdmin || isBranchManager,
      globalSettings: isOwnerOrAdmin,
      // The backend lets the owner, an admin *or* a branch manager change the
      // outlet's operational policy, so the nav/guard must match.
      operationsSettings: isOwnerOrAdmin || isBranchManager,
      // Branch managers can manage staff for their branch (scoped by backend)
      manageStaff:    isOwnerOrAdmin || isBranchManager,
      // ── Inventory ───────────────────────────────────────────────────────
      inventory:              invOperational || hasPerm('view_stockbalance'),
      inventoryItems:         invOperational || hasPerm('view_inventoryitem'),
      inventoryCategories:    isOwnerOrAdmin,
      inventoryUnits:         isOwnerOrAdmin,
      inventorySuppliers:     isOwnerOrAdmin,
      inventoryPurchaseOrders: isOwnerOrAdmin || isBranchManager || hasPerm('view_purchaseorder'),
      inventoryReceiving:     isOwnerOrAdmin || hasPerm('receive_purchaseorder'),
      // Kitchen gets a narrow slice: read stock/ledger (cost-free), record
      // wastage, run counts, and read recipes. Its own workspace renders these
      // under /kitchen/inventory/*, never the admin pages.
      inventoryRecipes:       isOwnerOrAdmin || isKitchen || hasPerm('view_recipe'),
      inventoryWastage:       invOperational || isKitchen || hasPerm('view_wastage'),
      inventoryStockCounts:   invOperational || isKitchen || hasPerm('view_stockcount'),
      inventoryTransfers:     invOperational || hasPerm('view_stocktransfer'),
      inventoryStock:         invOperational || isKitchen || hasPerm('view_stockbalance'),
      inventoryAlerts:        invOperational || hasPerm('view_stockbalance'),
      inventoryValuation:     isOwnerOrAdmin || hasPerm('view_valuation'),
      inventoryReports:       isOwnerOrAdmin || hasPerm('view_valuation'),
      inventoryAudit:         isOwnerOrAdmin || hasPerm('view_audit'),
      inventorySettings:      isOwnerOrAdmin,
      viewPrices,
      viewRevenue,
    },
  };
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [currentUser, setCurrentUser] = useState<CurrentUser | null>(null);
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [profileLoading, setProfileLoading] = useState(false);
  const [token, setToken] = useState<string | null>(null);
  // Multi-branch: persisted in localStorage so the selection survives reloads
  const [branchId, setBranchIdState] = useState<number | null>(() => {
    if (typeof window === 'undefined') return null;
    const stored = localStorage.getItem('branch_id');
    return stored ? Number(stored) : null;
  });
  // True when the logged-in user's restaurant row IS the brand (no parent).
  // Branch managers/staff have a parent and thus false.
  const [isBrandOwner, setIsBrandOwner] = useState<boolean>(false);

  const setBranchId = useCallback((id: number | null) => {
    setBranchIdState(id);
    if (id === null) {
      localStorage.removeItem('branch_id');
    } else {
      localStorage.setItem('branch_id', String(id));
    }
  }, []);

 useEffect(() => {
    const checkToken = () => {
      const t = localStorage.getItem('access_token');
      setToken(t);
    };
    
    checkToken();
    
    // Listen for storage changes (in case token is updated in another tab)
    const handleStorageChange = () => checkToken();
    window.addEventListener('storage', handleStorageChange);
    
    return () => window.removeEventListener('storage', handleStorageChange);
  }, []);
  /**
   * Wipe the cached session and tell same-tab consumers (SSE stream,
   * notification resync) to react immediately.
   *
   * Declared before `fetchProfile` because that callback depends on it, and a
   * `useCallback` dependency array is evaluated during render — a later
   * declaration would be a temporal-dead-zone error.
   */
  const clearAuthStorage = useCallback(() => {
    localStorage.removeItem('user');
    localStorage.removeItem('currentUser');
    localStorage.removeItem('access_token');
    localStorage.removeItem('refresh_token');
    localStorage.removeItem('restaurant_id');
    localStorage.removeItem('branch_id');
    // Same-tab consumers (SSE stream, notification resync) must close/re-sync
    // immediately instead of waiting for a reload.
    dispatchAuthTokensChanged();
  }, []);

  // ✅ FIXED: fetchProfile - handle errors gracefully
  const fetchProfile = useCallback(async () => {
  const token = localStorage.getItem('access_token');
  if (!token) {
    setProfileLoading(false);
    return;
  }

  setProfileLoading(true);
  try {
    let res = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/api/v1/user/me/`, {
      headers: { Authorization: `Bearer ${token}` },
    });

   
    if (res.status === 401) {
      devLog('🔄 Access token expired, trying refresh...');
      const refresh = localStorage.getItem('refresh_token');
      
      if (!refresh) {
        devLog('❌ No refresh token, logging out');
        clearAuthStorage();
        setCurrentUser(null);
        setIsAuthenticated(false);
        setProfile(null);
        return;
      }

      // Refresh token call
      const refreshRes = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/api/v1/token/refresh/`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ refresh }),
      });

      if (!refreshRes.ok) {
        devLog('❌ Refresh failed, logging out');
        clearAuthStorage();
        setCurrentUser(null);
        setIsAuthenticated(false);
        setProfile(null);
        return;
      }

      const refreshData = await refreshRes.json();
      const refreshPayload = refreshData.data ?? refreshData;
      const newAccess = refreshPayload.access;

      if (!newAccess) {
        devLog('❌ Refresh returned no access token, logging out');
        clearAuthStorage();
        setCurrentUser(null);
        setIsAuthenticated(false);
        setProfile(null);
        return;
      }

      // ✅ New token save (also persist a rotated refresh token)
      localStorage.setItem('access_token', newAccess);
      document.cookie = `access_token=${newAccess}; path=/; max-age=86400; SameSite=Lax`;
      if (refreshPayload.refresh) {
        localStorage.setItem('refresh_token', refreshPayload.refresh);
      }
      dispatchAuthTokensChanged();

      // ✅ Retry /me/ with new token
      res = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/api/v1/user/me/`, {
        headers: { Authorization: `Bearer ${newAccess}` },
      });
    }

    if (!res.ok) {
      devLog('Profile fetch failed:', res.status);
      return;
    }

    const raw = await res.json();
    const data = raw.data ?? raw;

    // Keep the middleware's role cookie in step with the live session — it is
    // what every role rule on protected routes reads.
    persistRoleCookie(data);

    setProfile({
      id:         data.id,
      email:      data.email      ?? '',
      first_name: data.first_name ?? '',
      last_name:  data.last_name  ?? '',
      contact_no: data.contact_no ?? '',
      address:    data.address    ?? '',
      restaurant: data.restaurant,
    });

    const stored = localStorage.getItem('user');
    if (stored) {
      try {
        localStorage.setItem('user', JSON.stringify({ ...JSON.parse(stored), ...data }));
      } catch {}
    }

    if (data.restaurant) {
      localStorage.setItem('restaurant_id', String(data.restaurant));
      // Multi-branch: determine if the user is on a brand row or branch row
      try {
        // Use the latest token from localStorage (may have been refreshed above)
        const currentToken = localStorage.getItem('access_token');
        const restRes = await fetch(
          `${process.env.NEXT_PUBLIC_API_URL}/api/v1/restaurant/${data.restaurant}/?fields=id,parent`,
          { headers: { Authorization: `Bearer ${currentToken}` } },
        );
        if (restRes.ok) {
          const restData = await restRes.json();
          devLog('[Auth] isBrandOwner check:', { restaurantId: data.restaurant, parent: restData.parent, isBrandOwner: !restData.parent });
          setIsBrandOwner(!restData.parent);
        } else {
          devLog('[Auth] Restaurant fetch failed:', restRes.status);
        }
      } catch (e) {
        devLog('[Auth] Failed to determine brand owner:', e);
      }
    }
  } catch (e) {
    devLog('Profile fetch error:', e);    } finally {
      setProfileLoading(false);
    }
  }, [clearAuthStorage]);


 useEffect(() => {
  const initAuth = async () => {
    if (typeof window !== 'undefined' && window.location.pathname === '/login') {
      setIsLoading(false);
      return;
    }
    
    const token = localStorage.getItem('access_token');
    const savedUser = localStorage.getItem('currentUser') || localStorage.getItem('user');

    if (token && savedUser) {
      try {
        const me = JSON.parse(savedUser);
        const user = buildUserFromProfile(me);
        setCurrentUser(user);
        setIsAuthenticated(true);
        fetchProfile(); 
        initPushNotifications().catch(console.warn);


      } catch (e) {
        devLog('Auth parse error:', e);
        clearAuthStorage();
      }
    }
    setIsLoading(false);
  };

  initAuth();

  const interval = setInterval(async () => {
    const t = localStorage.getItem('access_token');
    if (!t) return;

    try {
      const payload = JSON.parse(atob(t.split('.')[1]));
      const minutesLeft = (payload.exp * 1000 - Date.now()) / 60000;
      // devLog(`⏱️ Token expires in ${Math.round(minutesLeft)} min`);

      if (minutesLeft < 2) {
        const refresh = localStorage.getItem('refresh_token');
        if (!refresh) return;

        const res = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/api/v1/token/refresh/`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ refresh }),
        });

        if (!res.ok) {
          return;
        }

        const data = await res.json();
        const payload = data.data ?? data;
        if (!payload.access) return;
        localStorage.setItem('access_token', payload.access);
        document.cookie = `access_token=${payload.access}; path=/; max-age=86400; SameSite=Lax`;
        if (payload.refresh) {
          localStorage.setItem('refresh_token', payload.refresh);
        }
        dispatchAuthTokensChanged();
        // The access cookie is refreshed here but the role cookie is not —
        // re-issue it from the cached profile so it cannot lapse under a
        // long-lived tab open for days.
        try {
          persistRoleCookie(
            JSON.parse(localStorage.getItem('currentUser') ?? localStorage.getItem('user') ?? 'null'),
          );
        } catch {
          /* malformed cache — the next profile fetch re-issues it */
        }
        devLog('✅ Token proactively refreshed!');
      }
    } catch (e) {
      devLog('Token check error:', e);
    }
  }, 60 * 1000); 

  return () => clearInterval(interval);
}, [fetchProfile, clearAuthStorage]);

  const login = useCallback((user: CurrentUser) => {
    setCurrentUser(user);
    setIsAuthenticated(true);
    localStorage.setItem('currentUser', JSON.stringify(user));
    fetchProfile();
    initPushNotifications().catch(console.warn);
  }, [fetchProfile]);

  const logout = useCallback(async () => {
    try {
      await unsubscribePush();
    } catch (error) {
      console.warn('Push unsubscribe error:', error);
    }
    try {
      const refresh = localStorage.getItem('refresh_token');
      if (refresh) {
        await fetch(`${process.env.NEXT_PUBLIC_API_URL}/api/v1/logout/`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ refresh }),
        });
      }
    } catch (error) {
      devLog('Logout error:', error);
    } finally {
      clearAuthStorage();

      document.cookie = 'access_token=; path=/; max-age=0';
      document.cookie = 'role=; path=/; max-age=0';
      setCurrentUser(null);
      setIsAuthenticated(false);
      setProfile(null);

      // ✅ Redirect to login from any protected dashboard (restaurant-admin,
      // super-admin, customer) — not just /restaurant-admin
      if (typeof window !== 'undefined') {
        const path = window.location.pathname;
        const isProtected =
          path.startsWith('/restaurant-admin') ||
          path.startsWith('/super-admin') ||
          path.startsWith('/kitchen') ||
          path.startsWith('/waiter') ||
          path.startsWith('/billing') ||
          path.startsWith('/customer');
        if (isProtected) {
          window.location.href = '/login';
        }
      }
    }
  }, [clearAuthStorage]);

  // A single stable value object. Without this the provider created a new object
  // on every AuthProvider render, so any session-state change re-rendered every
  // `useAuth()` consumer in the app. The callbacks above are all `useCallback`d,
  // so this identity only changes when real session state does.
  const value = useMemo(() => ({
    currentUser,
    profile,
    profileLoading,
    login,
    logout,
    isAuthenticated,
    isLoading,
    refetchProfile: fetchProfile,
    token,
    branchId,
    setBranchId,
    isBrandOwner,
    canSeePrices: currentUser?.permissions.viewPrices ?? false,
    canSeeRevenue: currentUser?.permissions.viewRevenue ?? false,
  }), [
    currentUser, profile, profileLoading, login, logout, isAuthenticated,
    isLoading, fetchProfile, token, branchId, setBranchId, isBrandOwner,
  ]);

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => {
  const context = useContext(AuthContext);
  // Return safe defaults when outside AuthProvider (e.g. SSR streaming)
  if (!context) {
    return {
      currentUser: null,
      profile: null,
      profileLoading: false,
      login: () => {},
      logout: async () => {},
      isAuthenticated: false,
      isLoading: true,
      refetchProfile: async () => {},
      token: null,
      branchId: null,
      setBranchId: () => {},
      isBrandOwner: false,
      canSeePrices: false,
      canSeeRevenue: false,
    };
  }
  return context;
};