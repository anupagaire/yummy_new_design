"use client";

import { Suspense, useState, useEffect } from "react";
import { apiFetch } from "@/lib/api";
import { useAuth } from '@/context/AuthContext';
import { resolvePrimaryRole, workspaceHome, canSeePrices, canSeeRevenue } from '@/lib/roles';
import { getDeviceId } from '@/lib/device';
import { Eye, EyeOff, CheckCircle } from 'lucide-react';
import { useRouter, useSearchParams } from "next/navigation";

const Base_URL = process.env.NEXT_PUBLIC_API_URL;

function LoginSkeleton() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-[#FAF9F6] px-4 sm:px-6">
      <div className="bg-white p-6 sm:p-8 rounded-2xl shadow-md w-full max-w-md space-y-5 sm:space-y-6 animate-pulse">
        <div className="text-center space-y-2 sm:space-y-3">
          <div className="h-7 sm:h-8 w-40 sm:w-48 bg-primary/10 rounded-full mx-auto" />
          <div className="h-3 sm:h-4 w-28 sm:w-32 bg-primary/5 rounded-full mx-auto" />
        </div>

        {/* Email Field Skeleton */}
        <div className="space-y-1.5 sm:space-y-2">
          <div className="h-3 sm:h-4 w-14 sm:w-16 bg-primary/10 rounded-full" />
          <div className="h-10 sm:h-12 w-full bg-primary/5 rounded-xl" />
        </div>

        {/* Password Field Skeleton */}
        <div className="space-y-1.5 sm:space-y-2">
          <div className="h-3 sm:h-4 w-18 sm:w-20 bg-primary/10 rounded-full" />
          <div className="h-10 sm:h-12 w-full bg-primary/5 rounded-xl" />
        </div>

        {/* Button Skeleton */}
        <div className="h-10 sm:h-12 w-full bg-secondary/20 rounded-xl" />

        {/* Footer Skeleton */}
        <div className="h-3 sm:h-4 w-40 sm:w-48 bg-primary/5 rounded-full mx-auto" />
      </div>
    </div>
  );
}

function LoginForm() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [showPw, setShowPw] = useState(false);
  const [initialLoading, setInitialLoading] = useState(true);
  const { login } = useAuth();
  const router = useRouter();
  const { isAuthenticated, isLoading, currentUser } = useAuth();
  const searchParams = useSearchParams();
  const registered = searchParams.get('registered') === '1';

  useEffect(() => {
    const timer = setTimeout(() => setInitialLoading(false), 500);
    return () => clearTimeout(timer);
  }, []);

  useEffect(() => {
    if (isLoading) return;
    if (!isAuthenticated) return;

    // Already signed in → go straight to this role's workspace.
    router.replace(workspaceHome(currentUser?.role));
  }, [isAuthenticated, isLoading, currentUser, router]);

  if (initialLoading || isLoading || isAuthenticated) {
    return <LoginSkeleton />;
  }

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);

    try {
      const res = await fetch(`${Base_URL}/api/v1/login/`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        // device_id lets the backend tell this browser apart from a new one, so
        // the "new login" alert only fires the first time we sign in here.
        body: JSON.stringify({ email, password, device_id: getDeviceId() }),
      });

      const data = await res.json();
      if (!res.ok) {
        setError(data?.detail || data?.message || "Invalid email or password");
        return;
      }

      const access = data?.access ?? data?.data?.access;
      const refresh = data?.refresh ?? data?.data?.refresh;
      if (!access) {
        setError("Token missing from response");
        return;
      }

      localStorage.setItem("access_token", access);

      if (refresh) localStorage.setItem("refresh_token", refresh);
      else localStorage.removeItem("refresh_token");
      document.cookie = `access_token=${access}; path=/; max-age=86400; SameSite=Lax`;

      const meRes = await apiFetch("/api/v1/user/me/");
      const meRaw = await meRes.json();
      if (!meRes.ok) {
        setError("Failed to fetch user profile");
        return;
      }

      const me = meRaw.data ?? meRaw;
      localStorage.setItem("user", JSON.stringify(me));
      if (me?.restaurant) {
        localStorage.setItem("restaurant_id", String(me.restaurant));
      }

      const hasRestaurant = !!me?.restaurant;
      const roleNames: string[] = (me?.roles ?? []).map((r: any) =>
        r?.name ?? r?.role ?? ''
      );
      const lowerNames = roleNames.map(n => String(n).toLowerCase());

      let primaryRole: string;

      if (!hasRestaurant) {
        const isSuperAdmin = lowerNames.some(r => r.includes('super'));
        const isCustomer = lowerNames.some(r =>
          r.includes('customer') || r.includes('public') || r.includes('customergroup')
        );

        if (isSuperAdmin) primaryRole = 'super_admin';
        else if (isCustomer) primaryRole = 'customer';
        else {
          // No restaurant and not a known role — likely an orphaned branch user.
          // Block login instead of incorrectly granting super_admin access.
          setError('Your restaurant assignment has been removed. Please contact your administrator.');
          setLoading(false);
          return;
        }
      } else {
        // Handles admin / branch manager / staff / kitchen / waiter / billing.
        primaryRole = resolvePrimaryRole(roleNames, true);
      }
      document.cookie = `role=${primaryRole}; path=/; max-age=86400; SameSite=Lax`;

      if (primaryRole === 'customer') {
        localStorage.setItem(
          "qr_menu_auth",
          JSON.stringify({ access, refresh, email: me.email }),
        );
      }

      const isAdmin = primaryRole === 'admin';
      const isBranchManager = primaryRole === 'branch_manager';
      const isStaff = primaryRole === 'staff';
      const isKitchen = primaryRole === 'kitchen';
      const isOperational = ['admin', 'branch_manager', 'staff', 'kitchen', 'waiter', 'billing']
        .includes(primaryRole);

      login({
        id: me.id,
        name: `${me.first_name || ""} ${me.last_name || ""}`.trim() || me.email,
        email: me.email,
        role: primaryRole,
        workspace: ['kitchen', 'waiter', 'billing'].includes(primaryRole)
          ? (primaryRole as 'kitchen' | 'waiter' | 'billing')
          : null,
        permissions: {
          viewOrders: isOperational,
          manageOrders: isOperational,
          addMenuItems: isAdmin || isBranchManager,
          editMenuItems: isAdmin || isBranchManager,
          menuSettings: isAdmin || isBranchManager,
          globalSettings: isAdmin,
          operationsSettings: isAdmin || isBranchManager,
          manageStaff: isAdmin || isBranchManager,
          inventory: isAdmin || isBranchManager || isStaff,
          inventoryItems: isAdmin || isBranchManager || isStaff,
          inventoryCategories: isAdmin,
          inventoryUnits: isAdmin,
          inventorySuppliers: isAdmin,
          inventoryPurchaseOrders: isAdmin || isBranchManager,
          inventoryReceiving: isAdmin,
          // Kitchen's narrow slice (read stock/recipes, record wastage, run
          // counts) must match `AuthContext.buildUserFromProfile`.
          inventoryRecipes: isAdmin || isKitchen,
          inventoryWastage: isAdmin || isBranchManager || isStaff || isKitchen,
          inventoryStockCounts: isAdmin || isBranchManager || isStaff || isKitchen,
          inventoryTransfers: isAdmin || isBranchManager || isStaff,
          inventoryStock: isAdmin || isBranchManager || isStaff || isKitchen,
          inventoryAlerts: isAdmin || isBranchManager || isStaff,
          inventoryValuation: isAdmin,
          inventoryReports: isAdmin,
          inventoryAudit: isAdmin,
          inventorySettings: isAdmin,
          viewPrices: canSeePrices(primaryRole),
          viewRevenue: canSeeRevenue(primaryRole),
        },
      });

      await new Promise(resolve => setTimeout(resolve, 100));

      // Each role lands on its own workspace.
      window.location.href = workspaceHome(primaryRole);

    } catch (err) {
      setError("Network error. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-[#FAF9F6] relative overflow-hidden px-4 sm:px-6">
      {/* Background Blobs */}
      {/* Decorative only. A 120px blur is expensive to rasterise, so promote
          each blob to its own layer (`willChange`) — otherwise every keystroke
          in the form can re-rasterise the blurs and delay the next paint. */}
      <div className="pointer-events-none absolute top-0 right-0 w-80 sm:w-100 md:w-125 h-80 sm:h-100 md:h-125 bg-accent/10 rounded-full blur-[120px] -translate-y-1/2 translate-x-1/4" style={{ willChange: 'filter' }} />
      <div className="pointer-events-none absolute bottom-0 left-0 w-80 sm:w-100 md:w-125 h-80 sm:h-100 md:h-125 bg-secondary/10 rounded-full blur-[120px] translate-y-1/2 -translate-x-1/4" style={{ willChange: 'filter' }} />

      <form
        onSubmit={handleLogin}
        className="relative z-10 bg-white p-5 sm:p-6 md:p-8 rounded-2xl shadow-xl w-full max-w-md space-y-4 sm:space-y-5 border border-primary/5"
      >
        <div className="text-center mb-1 sm:mb-2">
          <h2 className="text-xl sm:text-2xl font-bold text-primary">Welcome Back</h2>
          <p className="text-xs sm:text-sm text-primary/60 mt-0.5 sm:mt-1">Sign in to your account</p>
        </div>

        {/* Email */}
        <div className="space-y-1 sm:space-y-1.5">
          <label htmlFor="login-email" className="text-xs sm:text-sm font-semibold text-primary/80">Email</label>
          <input
            id="login-email"
            name="email"
            className="w-full border border-primary/10 p-2.5 sm:p-3 rounded-xl focus:outline-none focus:ring-2 focus:ring-accent/30 focus:border-accent transition-all text-primary text-sm sm:text-base placeholder:text-primary/30"
            type="email"
            placeholder="you@example.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
          />
        </div>

        {/* Password with eye toggle */}
        <div className="space-y-1 sm:space-y-1.5">
          <label htmlFor="login-password" className="text-xs sm:text-sm font-semibold text-primary/80">Password</label>
          <div className="relative">
            <input
              id="login-password"
              name="password"
              className="w-full border border-primary/10 p-2.5 sm:p-3 pr-10 sm:pr-11 rounded-xl focus:outline-none focus:ring-2 focus:ring-accent/30 focus:border-accent transition-all text-primary text-sm sm:text-base placeholder:text-primary/30"
              type={showPw ? "text" : "password"}
              placeholder="••••••••"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />
            <button
              type="button"
              onClick={() => setShowPw(p => !p)}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-primary/40 hover:text-accent transition-colors"
            >
              {showPw ? <EyeOff className="w-4 h-4 sm:w-5 sm:h-5" /> : <Eye className="w-4 h-4 sm:w-5 sm:h-5" />}
            </button>
          </div>
        </div>

        {registered && (
          <div className="bg-green-50 border border-green-200 text-green-700 text-xs sm:text-sm px-3 sm:px-4 py-2.5 sm:py-3 rounded-xl flex items-center gap-2">
            <CheckCircle className="w-4 h-4 shrink-0" />
            <span className="font-medium">Account created successfully! Please sign in.</span>
          </div>
        )}

        {error && (
          <div className="bg-secondary/10 border border-secondary/30 text-secondary text-xs sm:text-sm px-3 sm:px-4 py-2.5 sm:py-3 rounded-xl text-center font-medium">
            {error}
          </div>
        )}

        <a href="/forgot-password" className="text-secondary text-sm font-medium hover:underline transition-colors">
          Forgot Password?
        </a>

        <button
          type="submit"
          disabled={loading}
          className="w-full bg-secondary text-white py-2.5 sm:py-3 rounded-xl font-semibold hover:bg-[#c9303c] transition-all disabled:opacity-60 disabled:cursor-not-allowed shadow-lg shadow-secondary/20 hover:shadow-secondary/40 text-sm sm:text-base"
        >
          {loading ? (
            <span className="flex items-center justify-center gap-2">
              <span className="w-3.5 h-3.5 sm:w-4 sm:h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
              Logging in...
            </span>
          ) : (
            "Login"
          )}
        </button>

        <p className="text-center text-xs sm:text-sm text-primary/60 mt-1 sm:mt-2">
          Don&apos;t have an account?{" "}
          <a
            href="/user-register"
            className="text-secondary font-semibold hover:text-[#c9303c] hover:underline transition-colors"
          >
            Register
          </a>
        </p>
      </form>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={<LoginSkeleton />}>
      <LoginForm />
    </Suspense>
  );
}