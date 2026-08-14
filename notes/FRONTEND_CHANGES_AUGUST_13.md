# FRONTEND_CHANGES_AUGUST_13.md — Mobile Responsiveness & Public Order Tracking

> Scope: everything done today — (1) public order-tracking API on the Django
> backend, (2) a full mobile-responsiveness/professional-polish pass across the
> restaurant-admin, super-admin and customer dashboards, and (3) an app-wide
> font fix that was silently degrading every page.

---

## 1. Backend (`restaurant_backend/`) — public order tracking

### 1.1 `GET /api/v1/orders/<id>/` was token-gated → tracking never loaded
**Files:** `restaurant/views.py`, `restaurant/serializers.py`, `restaurant/tests.py`

The frontend track-order page (`app/track-order/[id]/page.tsx`) polls
`GET /api/v1/orders/<id>/` with **no auth and no token**, but the anonymous
`AnonymousOrderViewSet.retrieve` returned `400 {"error": "Token required"}` —
so the page showed "Could not load order (400). Retrying…" forever.

**Fix:**
- Added `PublicOrderItemSerializer` + `PublicOrderSerializer` — a privacy-safe
  payload: `id`, `restaurant`, `restaurant_name`, `venue_type`,
  `location_type`, `table_number`/`room_number`, `status`, `status_display`,
  `total_price`, `items` (id, `menu_name`, `quantity`, `price_at_order`,
  `subtotal`), `created_on`, `updated_on`. **No** `customer_name` / `phone` /
  `email` / `notes`.
- Anonymous `retrieve` is now public by order ID (404 when missing) and served
  through the public serializer. Authenticated paths (staff/owner/customer)
  are unchanged.
- `tests.py`: `test_anonymous_can_track_order_without_token` (asserts 200, item
  `menu_name`, and that phone/email/name/notes never appear) +
  `test_anonymous_track_missing_order_returns_404` + `OrderItem` import.

**`POST /api/v1/orders/` needed no change** — it already returns the created
order (`id`, `status`, `total_price`, `created_on`), which is exactly what the
frontend's `saveOrder()` consumes.

> Trade-off: a fully public GET means order IDs are enumerable (anyone with an
> ID sees items/table/status — no PII). Matches the contract + frontend; a
> non-guessable tracking token is the natural hardening step if ever needed.

---

## 2. Frontend (`restaurant/`) — restaurant-admin dashboard

### 2.1 Notification dropdown overflowed off-screen left on mobile
**File:** `components/NotificationBell.tsx`

The dropdown was `absolute right-0 w-80` anchored to the bell; on mobile the
bell sits left of the profile avatar, so the 320px panel overflowed the left
edge. Now a full-width **fixed sheet below the header** on small screens,
right-anchored 320px dropdown from `sm:` up. Fixes all three headers that use
the shared bell (restaurant-admin, super-admin, customer).

### 2.2 Dashboard stat cards too big on mobile
**File:** `app/restaurant-admin/page.tsx`

- Cards → compact `size="sm"`; numbers `text-3xl` → `text-2xl sm:text-3xl`;
  tighter grid `gap-4` → `gap-3` (skeleton matched).

### 2.3 Analytics charts forced 2-up on mobile
**File:** `components/restaurant-admin/RestaurantAnalytics.tsx`

Chart grids were hard-coded `gridTemplateColumns: '1fr 1fr'` at every width.
Now `grid-cols-1 sm:grid-cols-2` — charts stack on phones, side-by-side from
`sm:` up. Order-status breakdown stacks too (pie above legend).

### 2.4 Orders page mobile layout
**File:** `app/restaurant-admin/orders/page.tsx`

- Stat cards compacted (`p-4 sm:p-5`, `text-2xl sm:text-3xl`); Monthly Revenue
  spans both columns on mobile so the 5-card grid ends evenly.
- Tabs `flex-wrap` + `whitespace-nowrap` (can never overflow).
- `MobileOrderCard` restructured: order # + customer name + price row, then a
  `Pending` status badge + `Table 2` / `Online` / `Room` type badge row, then
  time + item summary.

### 2.5 Food images in the order table (actual bug)
**File:** `app/restaurant-admin/orders/page.tsx`

The API returns photos nested at `item.menu.photos[0].photo_url`, but the
frontend only looked for `item.menu_photo` / `item.photo_url` (never exist),
so `getItemImage()` always returned null. Fixed to fall back to
`menu.photos[0].photo_url`; added 40px thumbnails to the desktop table and
32px thumbnails to the mobile card / expanded details (utensil placeholder
when no photo).

### 2.6 Page headers that squished on mobile
**Files:** `staffs`, `gallery`, `services`, `about`, `custom-domain`,
`subscription`, `subscription/history` pages

Title + action button were side-by-side (`flex items-center justify-between`),
cramming the button next to long titles on phones. Now stack on mobile
(button below title, full-width), back to a row on ≥`sm`.

### 2.7 Tighter mobile gutters everywhere (Google/YouTube density)
**Files:** `app/restaurant-admin/layout.tsx` + all 15 dashboard pages

Root cause was **double padding**: layout `<main>` `p-4` + each page's own
`px-4` = 32px per side (64px total) on a 390px phone; services/about pages
had `p-6` on top = 40px per side. Now: layout `p-3 md:p-6`, pages `px-2 py-4`
with `sm:px-6 lg:px-8` preserved → **20px per side** on mobile, desktop
unchanged. Verified zero overflow on all 15 pages at 390px.

### 2.8 Font/color consistency
**Files:** `subscription`, `subscription/history`

Removed `fontFamily: 'Georgia, serif'` from 5 headings; `#E63946` inline
colors → theme's `text-secondary`. (The brown `#513012` and the QR page's
Georgia were kept — deliberate brand / print design.)

---

## 3. Frontend — super-admin dashboard

**Files:** `app/super-admin/layout.tsx` + `page.tsx` + `users`, `payments`,
`custom-domains`, `contact`, `settings`, `subscription-info`,
`restaurant-applications`, `subscriptions/plans|invoices|promo`

Same defect class as restaurant-admin (it had not been touched yet):

- Main wrapper `p-4 md:p-6` → `p-3 md:p-6`.
- Dashboard: stat numbers `text-4xl` (36px) → `text-2xl sm:text-3xl`, cards
  2-per-row on mobile, removed a leftover empty grid, tightened gutters.
- All list/form pages: mobile padding → `px-2 py-4` (20px/side total),
  `sm:px-6 lg:px-8` on desktop.
- Georgia-serif headings removed from `subscriptions/plans|invoices|promo`
  and `subscription-info`.

Verified: all 19 super-admin pages + 10 customer/public pages, zero overflow
at 390px.

---

## 4. Frontend — customer dashboard & auth

### 4.1 Double padding in the customer area
**Files:** `app/customer/layout.tsx`, `profile/page.tsx`, `menu-review/page.tsx`

Layout `main p-6` + profile/menu-review pages' own `px-4` = 40px per side.
Layout → `p-4 md:p-10`; the two pages dropped their duplicate `px-4`
(16px/side total, single source).

### 4.2 Georgia-serif headings → app font
**Files:** `app/customer/page.tsx` (greeting h1 + 2 section h2s),
`app/customer/orders/page.tsx` (h1), `app/(main)/pricing/pricingclient.tsx`
(modal h2). Left alone: the invoice document (formal serif on a legal doc) and
the QR page (print aesthetic).

### 4.3 Register page
**File:** `app/(auth)/register/page.tsx` — added `px-4` to the wrapper so the
card never touches screen edges on small phones (login already had it).

---

## 5. ⭐ App-wide font fix — everything was rendering in Times New Roman

**File:** `app/globals.css`

`--font-sans: var(--font-sans)` was a **circular self-reference** that resolves
to nothing, and no webfont is loaded anywhere — so `html { font-family: ... }`
fell back to the browser default serif (**Times New Roman**) on **every page**
of the app.

**Fix:**
```css
--font-sans: ui-sans-serif, system-ui, -apple-system, 'Segoe UI', Roboto,
             'Helvetica Neue', Arial, 'Noto Sans', sans-serif;
--font-heading: <same stack>;   /* used by CardTitle / Dialog */
```
System fonts only — no network dependency, fast, Google/YouTube-style.
Verified via computed styles on 12 key pages (home, register, pricing, QR
menu, restaurant page, customer ×4, restaurant-admin ×2, super-admin): all
`ui-sans-serif`. Pages that explicitly opt into a brand font (Playfair/Lato on
the QR-menu & track-order flow) are unaffected.

---

## 6. Verification

- Backend: `manage.py check` clean; full `restaurant.tests` suite **102/102**.
- Frontend: `tsc --noEmit` clean (lint noise in `ttt.jsx`/`sw.js` is
  pre-existing and unrelated).
- Browser: headless Chrome at 390px + 1280px — zero horizontal overflow on all
  15 restaurant-admin + 19 super-admin + customer/auth/enterprise pages;
  notification dropdown, stat cards, chart stacking, order images, headers and
  fonts all verified live against the running Django + Next dev servers.
- Builds: `next build` (Vercel) and `opennextjs-cloudflare build`
  (Cloudflare Pages) both pass — see the build-check section of this file.

---

## 7. Test data added to the dev DB (safe to delete)

- Order #32 ("Test Customer") — open `http://localhost:3000/track-order/32`.
- QR token `verify-…` minted for restaurant 8.
- Photo attached to menu item "Red Sauce Pasta" (restaurant 8) so order images
  could be verified.
- Test logins: `verify_admin@test.local`, `verify_super@test.local`,
  `verify_customer@test.local` (all `VerifyPass123!`).
