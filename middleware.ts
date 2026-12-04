
import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { WORKSPACE_ROUTE_ROLES, rolesForPath } from "./lib/roles";
import { matchesSlug, toSlug } from "./lib/slug";


function mainDomain(): string {
  const explicit = process.env.NEXT_PUBLIC_DOMAIN;
  if (explicit) return explicit;
  try {
    return new URL(process.env.NEXT_PUBLIC_SITE_URL ?? '').host;
  } catch {
    return 'localhost:3000';
  }
}

const MAIN_DOMAIN = mainDomain();
const API_URL = process.env.NEXT_PUBLIC_API_URL ?? '';

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;



  if (
    pathname.startsWith('/enterprise') ||
    pathname.startsWith('/not-found') ||
    pathname.startsWith('/_next')
  ) {
    return NextResponse.next();
  }

  const host = request.headers.get('host') ?? '';
  const hostname = host.split(':')[0];

  const isMainDomain =
    hostname === MAIN_DOMAIN ||
    hostname === MAIN_DOMAIN.split(':')[0] ||
    hostname.includes('localhost') ||
    hostname.includes('127.0.0.1') ||
    hostname.endsWith('.vercel.app') ||
    hostname.endsWith(".workers.dev") ||
    hostname.endsWith(".pages.dev");

  if (!isMainDomain) {
    try {
      const apiUrl = `${API_URL}/api/v1/restaurant/lookup/?host=${encodeURIComponent(hostname)}`;
      const res = await fetch(apiUrl, { next: { revalidate: 60 } });

      if (res.ok) {
        const restaurant = await res.json();

        const url = request.nextUrl.clone();
        url.pathname = pathname === '/' ? '/enterprise' : `/enterprise${pathname}`;

        // ✅ Fix: headers must be attached to the *request* passed to the
        // rewritten destination — response.headers.set() never reaches it.
        const requestHeaders = new Headers(request.headers);
        requestHeaders.set('x-restaurant-id', String(restaurant.id));
        requestHeaders.set('x-is-enterprise', 'true');
        requestHeaders.set('x-restaurant-name', restaurant.name ?? '');

        return NextResponse.rewrite(url, {
          request: { headers: requestHeaders },
        });
      } else {
        const errorText = await res.text();
        console.error('Restaurant lookup failed:', res.status, errorText);
      }
    } catch (e) {
      console.error('Restaurant lookup error:', e);
    }

    return NextResponse.redirect(new URL('/not-found', request.url));
  }

  // ── Main domain: resolve /restaurants/<slug> ──
  const restaurantMatch = pathname.match(/^\/restaurants\/([^/]+)/);
  if (restaurantMatch && restaurantMatch[1]) {
    try {
      const slug = restaurantMatch[1];
      const apiUrl = `${API_URL}/api/v1/restaurant/?status=true&search=${encodeURIComponent(slug.replace(/-/g, ' '))}&fields=id,name,custom_domain,custom_domain_verified&page_size=20`;
      const res = await fetch(apiUrl, { next: { revalidate: 300 } });
      if (res.ok) {
        const data = await res.json();
        const results = data.results ?? [];
        const restaurant = results.find((r: any) => matchesSlug(r.name ?? '', slug));
        if (restaurant) {
      
          const canonical = toSlug(restaurant.name ?? '');
          if (canonical && canonical !== slug) {
            const url = request.nextUrl.clone();
            url.pathname = `/restaurants/${canonical}${pathname.slice(restaurantMatch[0].length)}`;
            return NextResponse.redirect(url, { status: 308 });
          }
        }
        if (restaurant?.custom_domain && restaurant.custom_domain_verified) {

          return NextResponse.redirect(
            `https://${restaurant.custom_domain}`,
            { status: 308 }
          );
        }
      }
    } catch {
    }
  }

  const isAdminRoute    = pathname.startsWith("/super-admin") || pathname.startsWith("/restaurant-admin");
  const isCustomerRoute = pathname.startsWith("/customer");
  const isProfileRoute  = pathname === "/profile" || pathname.startsWith("/profile/");
  const isNotificationsRoute = pathname === "/notifications" || pathname.startsWith("/notifications/");

  const matchedWorkspace = Object.keys(WORKSPACE_ROUTE_ROLES).find(
    (route) => pathname === route || pathname.startsWith(`${route}/`)
  );
  const isWorkspaceRoute = Boolean(matchedWorkspace);

  if (!isAdminRoute && !isCustomerRoute && !isWorkspaceRoute && !isProfileRoute && !isNotificationsRoute) return NextResponse.next();

  let token = request.cookies.get("access_token")?.value;
  if (!token) {
    token = request.headers.get("authorization")?.replace("Bearer ", "");
  }

  if (!token) {
    const loginUrl = new URL("/login", request.url);
    loginUrl.searchParams.set("redirect", pathname);
    return NextResponse.redirect(loginUrl);
  }

  const role = request.cookies.get("role")?.value?.toLowerCase();

  if (!role) {
    const loginUrl = new URL("/login", request.url);
    loginUrl.searchParams.set("redirect", pathname);
    return NextResponse.redirect(loginUrl);
  }

  // Where a role belongs when it lands on a route it cannot use.
  const homeForRole = (r?: string): string => {
    switch (r) {
      case "super_admin": return "/super-admin";
      case "customer":    return "/customer";
      case "kitchen":     return "/kitchen";
      case "waiter":      return "/waiter";
      case "billing":     return "/billing";
      case "staff":       return "/staff";
      case "admin":
      case "branch_manager": return "/restaurant-admin";
      default:            return "/login";
    }
  };

  // Operational roles only ever get their own workspace.
  const isOperationalOnly = role === "kitchen" || role === "waiter" || role === "billing";

  if (isCustomerRoute) {
    if (role !== "customer") {
      return NextResponse.redirect(new URL(homeForRole(role), request.url));
    }
  }

  if (isWorkspaceRoute) {
    const allowed = rolesForPath(pathname);
    if (allowed.length > 0 && !allowed.includes(role as any)) {
      return NextResponse.redirect(new URL(homeForRole(role), request.url));
    }
  }

  if (isProfileRoute || isNotificationsRoute) {
    return NextResponse.next();
  }

  if (isAdminRoute) {
    if (isOperationalOnly) {
      return NextResponse.redirect(new URL(homeForRole(role), request.url));
    }
    if (pathname.startsWith("/super-admin") && role !== "super_admin") {
      return NextResponse.redirect(new URL(homeForRole(role), request.url));
    }
    if (pathname.startsWith("/restaurant-admin") && role === "super_admin") {
      return NextResponse.redirect(new URL("/super-admin", request.url));
    }

    if (pathname.startsWith("/restaurant-admin") && role === "staff") {
      const staffHome = new URL("/staff", request.url);
      staffHome.search = request.nextUrl.search;
      return NextResponse.redirect(staffHome);
    }
    if (role === "customer") {
      return NextResponse.redirect(new URL("/customer", request.url));
    }
  }

  return NextResponse.next();
}

export const config = {  matcher: [
  "/super-admin/:path*",
  "/restaurant-admin/:path*",    "/kitchen", "/kitchen/:path*",
    "/waiter", "/waiter/:path*",
    "/billing", "/billing/:path*",
    "/staff", "/staff/:path*",
    "/profile", "/profile/:path*",
    "/notifications", "/notifications/:path*",
    "/customer/:path*",
  "/((?!api|_next/static|_next/image|favicon.ico|.*\\..*).*)",
],
};
