# Changes — August 14, 2026

All frontend (restaurant/) and backend (restaurant_backend/) changes made today,
verified with `tsc --noEmit`, `next build`, `opennextjs-cloudflare build`, and the
backend test suite (36/36 passing).

---

## Frontend (`restaurant/`)

### Bug fixes
- **Staff role dropdown empty** (`AdminSidebar` fix on backend side, see backend section) — restaurant admins can now list and assign subordinate Staff roles.
- **Sidebar active-route highlighting** (`components/restaurant-admin/AdminSidebar.tsx`)
  - Only the most specific menu item is active — a child page (e.g. `/restaurant-admin/menu/qr`) no longer highlights its parent.
- **YummyNepal logo blurry** (`AdminSidebar.tsx`)
  - `<Image>` declared `width={32} height={32}` for a 567×208 PNG → Next served a tiny thumbnail that got upscaled. Declared real intrinsic dimensions; logo is now sharp.
- **Super-admin logo not visible** (`components/super-admin/SuperAdminSidebar.tsx`)
  - Sidebar header rendered a plain letter box; now renders `/logo.png` with correct dimensions.
- **Logout didn't redirect from super-admin/customer** (`context/AuthContext.tsx`)
  - `logout()` only redirected from `/restaurant-admin`. Now redirects to `/login` from `/restaurant-admin`, `/super-admin`, and `/customer`.
- **Custom Domains "Failed to load domain list"** (`app/super-admin/custom-domains/page.tsx`)
  - Frontend called `/api/v1/restaurant/admin-domains/` but the backend route is `/api/v1/admin/restaurant-domain/`. Fixed load + reverify URLs.
- **Console warnings: form fields missing id/name/label** (login, QR menu ordering, navbar search + track-order, track-order review, customer profile, menu-review)
  - Added `id`/`name` to inputs and `htmlFor` on labels. The other console noise (`ERR_BLOCKED_BY_CLIENT`, `CISPL SignerDigital`, CSS preload, CSP eval) is from a browser extension / Next.js — not our code.
- **Restaurant registration 401 "Authentication credentials were not provided"** (`app/(main)/register-restaurant/RegisterRestaurantClient.tsx`)
  - The page hand-rolled captcha and read the site-key response with wrong field names (`data.site_key || data.key`), so no captcha token was ever obtained and the anonymous POST failed the `CaptchaVerified` check (reported as a misleading 401).
  - Now uses the shared `getCaptchaToken()` helper (correct `recaptcha_site_key` / `turnstile_site_key` handling, 5-min caching).

### Features
- **Pricing page — Premium/Enterprise shows "Custom"** (`app/(main)/pricing/pricingclient.tsx`)
  - Premium (flagged `features.custom_contract`) now displays **Custom** + "Contact Sales"; genuinely free plans show **Free**; paid plans show the amount.
  - Uses the upstream `custom_contract` data flag (adopted during the origin/main merge) instead of the initial `code === 'premium'` check.
- **Promo codes — show/hide on main site** (`app/super-admin/subscriptions/promo/page.tsx`, `lib/subscription-api.ts`)
  - New `show_on_site` flag: super-admin can toggle per promo; private promos are hidden from the public listing but remain redeemable by code.

### Super-admin dashboard polish
- **Professional colors** — replaced pink/red `text-secondary`, yellow `border-accent`, and dead `accent-*` shade classes across all super-admin pages with neutral grays; added the missing `accent-50…900` scale to the theme (`app/globals.css`).
- **Expanded rows distinguishable** — expanded rows use cream `#fdf6ec` with a brown left border instead of near-white.
- **Invoices page status buttons** — added Approve/Reject for pending payments (same endpoints as payments page).
- **Debug log cleanup** — removed leftover `console.log`s from advertisements, users, about, LocationSettings, RestaurantAnalytics, AddUserModal, SearchCityModal, and NotificationContext.

### Deployment
- **Node version pinning** — added `engines` (`node >=20.9.0`) to `package.json`, plus `.nvmrc` and `.node-version` (Node 22) so Vercel and Cloudflare Pages builds don't pick an incompatible default.
- **Build verification** — `next build` (Vercel) ✅, `opennextjs-cloudflare build` (Cloudflare Pages) ✅, `tsc --noEmit` ✅.

### Web push notifications (Chrome minimized/closed)
- `lib/pushNotifications.ts` — checks `expirationTime` and drops expired subscriptions; if the backend rejects an existing subscription (dead endpoint), unsubscribes and re-subscribes fresh instead of re-registering the dead endpoint forever.

---

## Backend (`restaurant_backend/`)

### Roles (`accounts/`)
- `can_manage_role()` now lets a role below the actor in the hierarchy be manageable (Staff's parent is Admin); system roles still can't be edited/deleted by non-super-admins.
- `validate_role_not_above_actor()` allows assigning roles below the actor in the hierarchy, not just permission-subsets.
- Regression tests added (list Staff, assign Staff, customer can't assign Staff).

### Web push (`notifications/`)
- `push_service.py` — `send_push_notification()` returns `"expired"` only for 404/410; `send_push_to_user()` keeps subscriptions through transient failures instead of deleting on any error.
- `views.py` — subscribing now pings the endpoint; dead endpoints are rejected (400) and deleted so the frontend re-subscribes fresh.
- Verified end-to-end: dead endpoint rejected, valid saved, flaky kept.

### Promo codes (`subscriptions/`)
- `PromoCode.show_on_site` field (default `True`) + migration `0004_promocode_show_on_site`.
- Public `/promos/available/` filters `show_on_site=True`; `/validate/` untouched so private codes still redeem.
- Django admin list/filter updated; 2 regression tests.

### Misc
- `register-restaurant` captcha handling verified (backend was fine — the bug was frontend).
- `manage.py check --deploy` shows only env-config warnings (DEBUG, SECRET_KEY, HSTS — controlled in `.env`).

---

## Git state after this session

- **Frontend** — 2 commits ahead of origin/main:
  1. `9ba98cd` — session fixes (roles UI, sidebars, super-admin, push, registration, Node pinning)
  2. `7f59c4d` — merge of origin/main (upstream "advertisements" commits); conflict resolved in `pricingclient.tsx` by adopting upstream `custom_contract` flag; removed upstream's duplicate "Register First!" block and debug logs.
- **Backend** — 1 commit ahead: `2c5e044` (roles, push, promo visibility, migration force-added since `**/migrations/` is gitignored).

### Deploy reminders
- Set `NEXT_PUBLIC_API_URL` + `NEXT_PUBLIC_SITE_URL` on Vercel & Cloudflare Pages (gitignored).
- Run `python manage.py migrate` on backend deploy (`0004_promocode_show_on_site`).
