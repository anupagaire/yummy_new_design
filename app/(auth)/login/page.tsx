"use client";

import { useState, useEffect } from "react";
import { apiFetch } from "@/lib/api";
import { useAuth } from '@/context/AuthContext';
import { Eye, EyeOff } from 'lucide-react';
import { useRouter } from "next/navigation";

const Base_URL = process.env.NEXT_PUBLIC_API_URL;

// ── Skeleton Component ──────────────────────────────────────
function LoginSkeleton() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-[#FAF9F6]">
      <div className="bg-white p-8 rounded-2xl shadow-md w-full max-w-md space-y-6 animate-pulse">
        {/* Header Skeleton */}
        <div className="text-center space-y-3">
          <div className="h-8 w-48 bg-primary/10 rounded-full mx-auto" />
          <div className="h-4 w-32 bg-primary/5 rounded-full mx-auto" />
        </div>

        {/* Email Field Skeleton */}
        <div className="space-y-2">
          <div className="h-4 w-16 bg-primary/10 rounded-full" />
          <div className="h-12 w-full bg-primary/5 rounded-xl" />
        </div>

        {/* Password Field Skeleton */}
        <div className="space-y-2">
          <div className="h-4 w-20 bg-primary/10 rounded-full" />
          <div className="h-12 w-full bg-primary/5 rounded-xl" />
        </div>

        {/* Button Skeleton */}
        <div className="h-12 w-full bg-secondary/20 rounded-xl" />

        {/* Footer Skeleton */}
        <div className="h-4 w-48 bg-primary/5 rounded-full mx-auto" />
      </div>
    </div>
  );
}

export default function LoginPage() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [showPw, setShowPw] = useState(false);
  const [initialLoading, setInitialLoading] = useState(true);
  const { login } = useAuth();
  const router = useRouter();
  const { isAuthenticated, isLoading, currentUser } = useAuth();

  useEffect(() => {
    // Simulate initial page load
    const timer = setTimeout(() => setInitialLoading(false), 500);
    return () => clearTimeout(timer);
  }, []);

  useEffect(() => {
    if (isLoading) return;
    if (!isAuthenticated) return;

    const role = currentUser?.role?.toLowerCase();
    if (role === 'super_admin') {
      router.replace('/super-admin');
    } else if (role === 'customer') {
      router.replace('/customer');
    } else {
      router.replace('/restaurant-admin');
    }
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
        body: JSON.stringify({ email, password }),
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
      localStorage.setItem("refresh_token", refresh);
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
        (r?.name ?? r?.role ?? '').toLowerCase()
      );

      let primaryRole: string;

//       if (!hasRestaurant) {

// const isSuperAdmin = roleNames.some(r => r.includes('super'));
//         const isCustomer = roleNames.some(r =>
//           r.includes('customer') || r.includes('public') || r.includes('customergroup')
//         );

        
//         const isCustomer = roleNames.some(r =>
//           r.includes('customer') || r.includes('public') || r.includes('customergroup')
//         );
//         const isSuperAdmin = roleNames.some(r => r.includes('super'));
//         if (isCustomer) primaryRole = 'customer';
//         else if (isSuperAdmin) primaryRole = 'super_admin';
//         else primaryRole = 'super_admin';
//       } else {
//         const isCustomer = roleNames.some(r =>
//           r.includes('customer') || r.includes('customergroup')
//         );
//         if (isCustomer) {
//           primaryRole = 'customer';
//         } else {
//           const isAdmin = roleNames.some(r =>
//             r.includes('admin') && !r.includes('super')
//           );
//           primaryRole = isAdmin ? 'admin' : 'staff';
//         }
//       }
      if (!hasRestaurant) {
        // SuperAdmin lai pani pehle priority diyau (just in case)
        const isSuperAdmin = roleNames.some(r => r.includes('super'));
        const isCustomer = roleNames.some(r =>
          r.includes('customer') || r.includes('public') || r.includes('customergroup')
        );
        
        if (isSuperAdmin) primaryRole = 'super_admin';
        else if (isCustomer) primaryRole = 'customer';
        else primaryRole = 'super_admin';
      } else {
        // ✅ FIX: Pehle Admin/Staff check garnus, tyaspachi matra Customer check garnus
        const isAdmin = roleNames.some(r =>
          r.includes('admin') && !r.includes('super')
        );
        const isStaff = roleNames.some(r => r.includes('staff'));
        const isCustomer = roleNames.some(r =>
          r.includes('customer') || r.includes('customergroup')
        );

        if (isAdmin) {
          primaryRole = 'admin'; // Admin role bhaye admin nai hunchha!
        } else if (isStaff) {
          primaryRole = 'staff';
        } else if (isCustomer) {
          primaryRole = 'customer'; // Admin/Staff chaina vane matra customer hunchha
        } else {
          primaryRole = 'staff'; // Default fallback
        }
      }
      document.cookie = `role=${primaryRole}; path=/; max-age=86400; SameSite=Lax`;

      if (primaryRole === 'customer') {
        localStorage.setItem(
          "qr_menu_auth",
          JSON.stringify({ access, refresh, email: me.email }),
        );
      }

      const isAdmin = primaryRole === 'admin';
      const isStaff = primaryRole === 'staff';

      login({
        id: me.id,
        name: `${me.first_name || ""} ${me.last_name || ""}`.trim() || me.email,
        email: me.email,
        role: primaryRole,
        permissions: {
          viewOrders: isAdmin || isStaff,
          manageOrders: isAdmin || isStaff,
          addMenuItems: isAdmin || isStaff,
          editMenuItems: isAdmin || isStaff,
          menuSettings: isAdmin,
          globalSettings: isAdmin,
          manageStaff: isAdmin,
        },
      });

      await new Promise(resolve => setTimeout(resolve, 100));

      if (primaryRole === 'super_admin') {
        window.location.href = "/super-admin";
      } else if (primaryRole === 'customer') {
        window.location.href = "/customer";
      } else {
        window.location.href = "/restaurant-admin";
      }

    } catch (err) {
      setError("Network error. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-[#FAF9F6] relative overflow-hidden">
      {/* Background Blobs */}
      <div className="absolute top-0 right-0 w-125 h-125 bg-accent/10 rounded-full blur-[120px] -translate-y-1/2 translate-x-1/4" />
      <div className="absolute bottom-0 left-0 w-125 h-125 bg-secondary/10 rounded-full blur-[120px] translate-y-1/2 -translate-x-1/4" />

      <form
        onSubmit={handleLogin}
        className="relative z-10 bg-white p-8 rounded-2xl shadow-xl w-full max-w-md space-y-5 border border-primary/5"
      >
        <div className="text-center mb-2">
          <h2 className="text-2xl font-bold text-primary">Welcome Back</h2>
          <p className="text-primary/60 text-sm mt-1">Sign in to your account</p>
        </div>

        {/* Email */}
        <div className="space-y-1.5">
          <label className="text-sm font-semibold text-primary/80">Email</label>
          <input
            className="w-full border border-primary/10 p-3 rounded-xl focus:outline-none focus:ring-2 focus:ring-accent/30 focus:border-accent transition-all text-primary placeholder:text-primary/30"
            type="email"
            placeholder="you@example.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
          />
        </div>

        {/* Password with eye toggle */}
        <div className="space-y-1.5">
          <label className="text-sm font-semibold text-primary/80">Password</label>
          <div className="relative">
            <input
              className="w-full border border-primary/10 p-3 pr-11 rounded-xl focus:outline-none focus:ring-2 focus:ring-accent/30 focus:border-accent transition-all text-primary placeholder:text-primary/30"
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
              {showPw ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {error && (
          <div className="bg-secondary/10 border border-secondary/30 text-secondary text-sm px-4 py-3 rounded-xl text-center font-medium">
            {error}
          </div>
        )}

        <button
          type="submit"
          disabled={loading}
          className="w-full bg-secondary text-white py-3 rounded-xl font-semibold hover:bg-[#c9303c] transition-all disabled:opacity-60 disabled:cursor-not-allowed shadow-lg shadow-secondary/20 hover:shadow-secondary/40 mt-2"
        >
          {loading ? (
            <span className="flex items-center justify-center gap-2">
              <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
              Logging in...
            </span>
          ) : (
            "Login"
          )}
        </button>

        <p className="text-center text-sm text-primary/60 mt-2">
          Don&apos;t have an account?{" "}
          <a
            href="/register"
            className="text-secondary font-semibold hover:text-[#c9303c] hover:underline transition-colors"
          >
            Register
          </a>
        </p>
      </form>
    </div>
  );
}