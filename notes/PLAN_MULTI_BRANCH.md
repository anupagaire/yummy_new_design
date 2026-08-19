# Plan: Multi-Branch Restaurants (Enterprise plan)

**Status:** Proposal — not started
**Scope:** Backend (`restaurant_backend/`) + Frontend (`restaurant/`)
**Feature gate:** `PREMIUM` (Premium/Enterprise) plan only

---

## 1. Goal

A restaurant brand on the Enterprise plan can run **multiple physical branches**
(locations) under one brand, one subscription, one custom domain and one website.
Branches differ by location, hours, tables, QR codes and orders; the brand owns
the menu, website content and subscription.

## 2. Product model (decided)

| Shared at brand level | Per branch |
|---|---|
| Name, logo, brand photos, amenities | Address, city, zip, lat/lng |
| **Menu** (items, categories, prices) + **per-branch availability flags** | Hours / `availability` |
| Subscription (one covers all branches) | Tables (`DineLocation`) |
| Custom domain + verification | QR tokens (`MenuToken`) |
| Enterprise website + sections + SEO | Orders (they carry the branch) |
| Staff pool — **owner admin (brand)** + **one manager (admin) per branch** + staff | Branch-specific photos |

- **Menu:** one brand-level menu; each branch toggles which items are available
  there (`MenuBranchAvailability`).
- **Roles (settled):** the brand owner is the only full admin (menu, website,
  subscription, branches, staff). Each branch may have **one manager** (admin
  role on that branch) who manages only their branch's orders, tables, QRs and
  menu-availability toggles — no menu CRUD, no website, no billing, no other
  branches. Staff accounts are assigned to one branch and are operational only
  (orders/tables). The existing one-admin-per-restaurant rule gives this for
  free (brand has one admin; each branch may have one).
- **Reviews (settled):** brand-wide single aggregate rating and review list.
- **Website:** one enterprise site on the brand's custom domain with a branch
  (location) selector that swaps address/hours/tables/order links.

## 3. Data model (backend)

### 3.1 `Restaurant.parent` — self-referencing brand/branch

```python
# restaurant/models.py — Restaurant
parent = models.ForeignKey(
    "self",
    on_delete=models.CASCADE,
    null=True,
    blank=True,
    related_name="branches",
    db_index=True,
    help_text="Set on a branch row; points at the brand (parent=None).",
)
```

- A row with `parent = NULL` is a **brand** (today's restaurants — zero data
  migration, every existing row is automatically a brand).
- A row with `parent = <brand>` is a **branch**. Branches never have branches
  (enforced in `clean()` / serializer).
- Everything already keyed on `Restaurant` (menu, categories, dine locations,
  orders, tokens, reviews, website sections) keeps working **unchanged**:
  branch data points at the branch row, brand data at the brand row.
- Validation: branch requires `address`, `city`, `availability`; `parent.parent`
  must be null; `custom_domain` only allowed on brands.

### 3.2 Menu with per-branch availability

```python
class MenuBranchAvailability(TimeStampedModal):
    menu = models.ForeignKey(Menu, on_delete=models.CASCADE, related_name="branch_availability")
    branch = models.ForeignKey(Restaurant, on_delete=models.CASCADE, related_name="menu_availability")
    is_available = models.BooleanField(default=True)
    class Meta:
        constraints = [models.UniqueConstraint(fields=["menu", "branch"], name="uniq_menu_branch_avail")]
```

- Menus live on the **brand**. Absence of a row = available everywhere (so
  single-branch restaurants need no new rows).
- Public menu endpoint accepts `?branch=<id>` and filters items whose
  availability row is `is_available=False` for that branch.
- Admin menu page shows an availability toggle per branch (Enterprise only).

### 3.3 Plan limit — `max_branches`

- Add `"max_branches": 0` to `DEFAULT_LIMITS` / `FREE_FOREVER_LIMITS`
  (`subscriptions/services.py`).
- Plan seeds (`_seed` in `subscriptions/services.py`): `premium →
  "max_branches": None` (**unlimited** — settled); all other plans `0`.
- Helper `get_branch_limit(brand) -> int | None` and
  `assert_branches_allowed(brand)` (mirrors `assert_custom_domain_allowed`).
- Branch create endpoint is gated on `plan == PREMIUM` + count < limit.

### 3.4 Subscription expiry → automatic free-QR fallback (branch handling)

The existing flow already handles single-restaurant expiry and needs **no change**:
`get_current_subscription()` (`subscriptions/services.py`) marks the paid sub
`EXPIRED` when `end_date` passes, notifies, and calls `_ensure_free_fallback()`
which activates/re-activates `FREE_FOREVER` so QR ordering never fully locks
out. Grace period keeps the expired plan's limits (`get_effective_limits`) and
the daily `notify_grace_period` beat task drives the milestones.

What multi-branch adds is **branch state synced to the effective plan**:

- **New field:** `Restaurant.branch_auto_deactivated = BooleanField(default=False)`
  on branch rows — set by the downgrade so a later re-upgrade can distinguish
  "auto-deactivated by plan expiry" from "owner manually deactivated this
  branch" (manually deactivated branches stay off after re-upgrade).
- **New service:** `subscriptions/services.py::sync_branches_to_plan(brand)`,
  idempotent:
  - Effective plan **allows branches** (`get_limit(brand, "max_branches") > 0`):
    reactivate branches where `branch_auto_deactivated=True` (clear the flag),
    and re-activate their QR tokens.
  - Effective plan **does not allow branches** (FREE_FOREVER/expired past grace):
    set `status=False` + `branch_auto_deactivated=True` on active branches, and
    deactivate their `MenuToken`s (scanning an old branch QR then returns 403
    via the existing token cache invalidation). Brand-level tokens are untouched
    (same as today's behavior for over-limit QRs).
- **Call sites (hook into existing flow, not a new one):**
  1. `activate_subscription()` — after activating a PREMIUM sub →
     `sync_branches_to_plan` (re-upgrade restores branches + tokens).
  2. The daily `notify_grace_period` beat task — for each expired paid brand
     past its grace period, call `sync_branches_to_plan` so the downgrade bites
     exactly when FREE_FOREVER limits take effect (NOT at expiry — grace keeps
     paid features, branches stay up during grace).
  3. Lazy safety net: `resolve_scope()`/`get_limit()` paths for branches fall
     back to the same sync if the effective plan changed (self-healing for
     brands missed by the beat task).
- **Effects while on the free plan:**
  - Branch rows stay in the DB (never deleted) but are `status=False`; owner's
    Branches page and branch switcher disappear behind the "upgrade to
    Enterprise" gate; the free brand keeps its own single QR.
  - Branch staff keep their accounts but see a "branch deactivated — upgrade to
    restore" state; tenant resolution rejects requests targeting inactive
    branches (403/410). `max_staff_accounts` already blocks new staff.
  - Custom domain stays live (grandfathered per existing
    `restaurant_can_use_custom_domain`); the enterprise website filters to
    active branches and shows no branch selector when `branches.active == 0`.
  - Notifications: reuse the expiry/restricted notify helpers to send a
    `branches_disabled` notice to staff + super admins when the downgrade
    actually applies (grace end), and a `branches_restored` notice on re-upgrade.
- **Cache:** subscription cache keys are per brand (`subscriptions:current:{brand_id}`)
  — tenant resolution must always look up via the brand id (see §4) so branch
  requests and brand requests see the same plan state.

## 4. Tenancy resolution (the critical piece)

Today `_get_domain_restaurant(request)` returns `request.user.restaurant`.
New rules:

- **Owner** (user on the brand row, role admin): brand-level actions operate
  on the brand; branch-level actions (tables, orders, QRs, menu availability)
  operate on the branch passed as `?branch=<id>` (validated to be a child of
  the brand).
- **Branch manager** (user on a branch row, role admin): always their branch;
  allowed branch-level actions only (orders, tables, QRs, availability toggles
  for that branch). Brand-level actions (menu CRUD, website sections,
  subscription, custom domain, branches, staff) → 403.
- **Staff** (user on a branch row, role staff): always their branch, operational
  actions only; any `?branch=` param that isn't their branch → 403.
- Implement a single helper, e.g.
  `restaurant/tenant.py::resolve_scope(user, request, level) -> Restaurant`
  returning either the brand or the branch, used by every viewset that needs a
  restaurant. `_get_domain_restaurant` becomes a thin wrapper.
- **Subscription inheritance:** `get_limit`, `has_active_subscription` and
  `restaurant_can_use_custom_domain` resolve `branch.parent or branch` so a
  branch inherits the brand's subscription. Cache keys
  (`subscriptions:current:{id}`) must use the brand id.
- Custom-domain `lookup/?host=` returns the **brand** (unchanged); the lookup
  response additionally includes `branches: [{id, name, city, slug}]`.

## 5. Frontend — admin

- **AuthContext:** store `restaurant_id` (brand) + `branch_id` (current branch,
  default = brand). `lib/api.ts` appends `?branch=<branch_id>` to admin calls
  when set.
- **New "Branches" page** (`app/restaurant-admin/branches/`), visible only when
  the plan allows branches: list, create, edit, deactivate branches (name,
  address, city, lat/lng, availability, table count, cover photo). Gated by the
  same `PLAN_CODES_WITH_CUSTOM_DOMAIN`-style constant (extend to a shared
  `planSupports('branches')`).
- **Branch switcher** in the admin top bar (owner only): dropdown of branches →
  sets `branch_id` and reloads. Staff see a locked badge with their branch name.
- **Page scoping:** Dashboard, Orders, QR page, Menu availability, Analytics
  all operate on the selected branch. Analytics optionally aggregates across
  branches for the owner (brand-level toggle).
- **Sidebar/route gating by scope:** `AdminSidebar` (and the backend views)
  hide brand-only items from branch managers/staff — Menu Management (item
  CRUD), Custom Domain, Subscription, Hero/About/Service website pages,
  Branches, Staff. Branch managers/staff see only Dashboard (orders), Tables/QR,
  Analytics, and Menu availability toggles for their branch. The middleware
  `role` cookie already admits admin/staff to `/restaurant-admin`; scoping is
  enforced server-side by `resolve_scope` + the §10 permission matrix, and
  client-side by the sidebar.

## 6. Frontend — QR ordering & public menu

- QR tokens are minted per branch (`MenuToken.restaurant` = branch) via the
  existing QR page — the branch switcher selects which branch's QRs are shown.
- The scanned menu URL is unchanged (`/menu/<id>?token=...`); the token already
  resolves the branch server-side, so the public menu page renders that branch's
  tables and filtered menu items. Return `branch: {id, name, address}` in the
  token/menu response and show "ordering from <branch>" on the page.
- Table labels stay per branch (`DineLocation.restaurant` = branch), no change.

## 7. Frontend — enterprise website (branch selector)

- `/enterprise` pages keep `x-restaurant-id` = **brand**.
- Brand lookup adds branch data; `?branch=<id>` (or a small client-side picker
  persisted in localStorage) selects the branch.
- `EnterpriseNavbar` / `EnterpriseLocation` / CTA get a branch-aware variant:
  - Location section renders the **selected branch** (address, hours, map).
  - "Order Now" links carry `?branch=<id>` so QR/order flow starts on the right
    branch.
  - A compact "Choose location" dropdown appears only when `branches.length > 1`.
- SEO: brand canonical unchanged; `x-restaurant-id` header unchanged.

## 8. Public directory & SEO

- `/restaurants/<slug>` (brand page): add a "Branches / Locations" section
  listing branches; the existing no-redirect behavior stays.
- Branch rows get their own slug (`toSlug(name)` is name-based today — brand
  names are unique; branch names need `name` + parent uniqueness and branch
  slugs like `hello-kathmandus-bhaktapur` if the directory lists them).
- sitemap.ts: include verified brands (as today) + their branches (optional v1).

## 9. Implementation phases

1. **Phase 1 — Backend core:** `Restaurant.parent` + `branch_auto_deactivated`
   + migration (gitignored per repo convention — apply via `makemigrations` on
   deploy), `max_branches` limit + plan seeds, `tenant.py` scope resolution,
   branch CRUD endpoints (create/update/deactivate, gated), subscription
   inheritance, `sync_branches_to_plan` wired into expiry/grace/activation
   (free-QR fallback keeps branches consistent), validation, **plus every guard
   listed in §11** (directory exclusion, owner-vs-branch permissions, order
   notification fan-out, explicit cache invalidation, cascade-safe
   deactivation), backend tests (tenant isolation, inheritance, limit gating,
   expiry → grace → downgrade → re-upgrade cycle, idempotency, directory
   exclusion, permission matrix).
2. **Phase 2 — Admin UI:** Branches page + branch switcher + scoping of
   Dashboard/Orders/QR/Menu by branch; AuthContext/`lib/api.ts` branch id.
3. **Phase 3 — Menu availability + QR per branch:** `MenuBranchAvailability`
   model + public filter + admin toggles; QR minting/listing per branch;
   public menu shows branch info.
4. **Phase 4 — Enterprise website:** branch selector + branch-aware location/
   order links on the custom-domain site.
5. **Phase 5 — Directory/SEO polish:** branches on the brand page, sitemap,
   branch slugs, cross-branch analytics for owners.

Each phase ends with backend tests green + `tsc --noEmit` + `next build`.

## 10. Pre-implementation review — bugs the plan must guard against (Phase 1)

Findings from reviewing the plan against the current code. Every item below is a
**required Phase-1 guard** — skipping any of them ships a latent bug:

1. **Directory pollution (highest priority).** Every public listing filters only
   `status=True`: `/api/v1/restaurant/` list/search, homepage Featured /
   NewArrivals / TopRated, the search page, `getRestaurantBySlug` in
   `lib/restaurant.ts`, and super-admin restaurant lists. The moment the first
   branch is created (`status=True`), it shows up as a duplicate standalone
   restaurant across the whole public site. **Guard:** public
   `RestaurantViewSet` base queryset + frontend fetches add
   `parent__isnull=True`; super-admin lists filter brands only; test asserts
   branch rows never appear in public listings.

2. **Owner is denied branch objects.** Object-level permission checks compare
   ids directly: `mainapp/permissions.py:26`, `accounts/permissions.py:107`,
   and `restaurant/views.py:1028/1091/2204` do
   `user.restaurant_id == obj.restaurant_id` (or `user.restaurant != restaurant`).
   A brand owner acting on a branch (tables, orders, QRs) has `restaurant_id` =
   brand id ≠ branch id → **403**. **Guard:** tenant helper adds
   `is_owner_of(obj)` = `user.restaurant_id == obj.restaurant_id OR == obj.restaurant.parent_id`
   (or super-admin) and the permission classes/checks use it.

3. **Order notifications/realtime miss the owner.** `notifications/redis_pubsub.py:137`
   publishes order events with `order.restaurant_id` (the branch), and the
   frontend `RealtimeProvider` subscribes to the user's restaurant id. Branch
   staff hear their branch, but the **brand owner never hears branch orders**.
   **Guard:** owner subscribes to brand + all branch channels (or events are
   published to both), and the order-created signal notifies brand staff too.

4. **Bulk `.update()` skips signals → stale caches.** `sync_branches_to_plan`
   must use queryset `.update()` (no post_save signals), so deactivated branch
   QRs keep returning cached 200s and deactivated branches stay in cached
   directory listings unless caches are explicitly busted. **Guard:** after
   every bulk update call `invalidate_for_model("Restaurant")` and
   `invalidate_for_model("MenuToken")` (cache_utils) + `invalidate_subscription_cache(brand_id)`.

5. **Plan validation undercounts tables/QRs.** `subscriptions/services.py:716/744`
   count `DineLocation`/`MenuToken` for the restaurant only. For a brand with
   branches, `max_tables`/`max_qr_codes` validation would ignore branch rows.
   **Guard:** brand-level limit counts sum brand + branches, or skip
   table/QR limits for brands that have branches (Enterprise is unlimited anyway).

6. **Hard delete cascades data loss.** `Order.restaurant`, `DineLocation`,
   `MenuToken`, `Category`, `Menu`, reviews all use `on_delete=CASCADE`.
   Deleting a branch row destroys its orders/history. **Guard:** branches are
   never hard-deleted through any API — only deactivated (`status=False`);
   protect at the serializer/viewset level (and block deleting a Restaurant
   that has children).

7. **Staff/user scoping is brand-only today.** `accounts/views.py:158-161`
   (`restaurant_users`) and `accounts/services.py:368-391` filter
   `restaurant=request.user.restaurant` and enforce one-admin-per-restaurant.
   **Guard:** owner-side user lists use `restaurant__in=[brand]+branches`;
   staff/manager creation targets a branch; the one-admin-per-restaurant rule
   naturally yields one brand owner + one manager per branch (settled).

8. **Subscription/billing views must stay brand-only.** `subscriptions/views.py:81,87,143`
   and `subscriptions/serializers.py:225` (promo validation) resolve
   `request.user.restaurant` — branch managers and staff must get 403 on these,
   and promo redemption only for the owner. **Guard:** tenant rules deny any
   non-owner (user not on the brand row) on subscription/payment views.

9. **Complete `user.restaurant` touch-point list (don't miss one):**
   restaurant/views.py 820, 1028, 1091, 1674, 1788, 2174, 2204 +
   `_get_public_restaurant`/`_get_write_restaurant` (816–834);
   restaurant/serializers.py 350, 353, 421; subscriptions/views.py 81, 87, 143;
   subscriptions/serializers.py 225; accounts/views.py 158, 161;
   accounts/services.py 368–391; accounts/permissions.py 107;
   mainapp/permissions.py 26; accounts/admin_filters.py 33, 50, 59–63;
   restaurant/analytics_services.py (all `restaurant=restaurant` filters).
   Each resolves to the branch for branch-staff, the brand (or `?branch=`) for
   the owner.

10. **Frontend scoping.** `AuthContext` stores `restaurant_id` (login
    response) — add `branch_id`; `lib/api.ts` appends `?branch=<id>` to admin
    calls; `RealtimeProvider` subscribes per the rule in #3; pages that pass
    `restaurant=<id>` explicitly must use the resolved scope.

11. **Cache keys stay brand-keyed.** `subscriptions:current:{brand_id}` and
    `menu_list:{restaurant_id}` — tenant resolution must always pass the brand
    id for subscription lookups so branch and brand requests share one plan
    state.

12. **SEO URL builder is safe.** `restaurant/seo.py` builds
    `/restaurants/{restaurant_id}-{slug}/…` from `menu.restaurant_id` (the
    brand) — menu/website URLs stay on the brand; no change needed.

## 11. Decisions (all settled)

- **Branch cap: unlimited** on Enterprise (`max_branches: None`); 0 on every
  other plan.
- **Billing: one subscription covers all branches.** Per-branch pricing/
invoices out of scope (invoices stay keyed on the brand).
- **Reviews/bookmarks: brand-wide** single aggregate rating and review list.
- **Roles: brand owner (one admin) + one manager (admin) per branch + staff
  per branch**, with the scope rules in §2/§4.
- **Zero-migration for existing data:** existing restaurants are brands
  automatically (`parent = NULL`); nothing existing breaks.
- **Free-fallback behavior is preserved:** the existing automatic FREE_FOREVER
  fallback is untouched — branches just follow the effective plan
  (active during grace, deactivated when FREE_FOREVER actually takes over,
  restored on re-upgrade). Branch data is never deleted, only hidden.
- **Hotels:** a hotel brand's branches work the same way (rooms per branch) —
  reuse `room_number`/`DineLocation` machinery unchanged.
- **Middleware** (`restaurant/lookup/?host=`) returns the brand; no change to
  custom-domain routing. Branch managers/staff never touch custom domains.

---
*Reviewed against the current codebase — every guard in §10 is required in
Phase 1; the test matrix in Phase 1 must include the permission matrix and
directory-exclusion cases from §10.*
