# Yummy Nepal — Frontend UI/UX Audit

**Scope:** `restaurant/` (Next.js 16 App Router, Turbopack). Public/customer pages **and** the dashboard / POS workspaces.
**Method:** static review of components and pages; no code changed. Findings are grounded in the files named.
**Date:** 2026-09-27

Sections:

1. [Public (marketing + customer) pages](#1-public-marketing--customer-pages)
2. [Dashboard / POS / admin](#2-dashboard--pos--admin)
3. [Responsive behaviour by screen size](#3-responsive-behaviour-by-screen-size)
4. [Attention & visual hierarchy](#4-attention--visual-hierarchy)
5. [Concrete bugs / quick-win checklist](#5-concrete-bugs--quick-win-checklist)
6. [Suggested sequencing](#6-suggested-sequencing)

---

## 1. Public (marketing + customer) pages

Pages reviewed: `/` homepage and `components/home/*`, `Navbar`/`Footer`, `/about`, `/contact`, `/pricing`, `/faq`, `/register`, `/restaurants`, `/restaurants/[slug]/*`, `/menu/[slug]`, `/track-order/[id]`, `/enterprise`, `/login` + `(auth)/*`.

### 1.1 Critical

| # | Finding | Where |
|---|---------|-------|
| P1 | **Homepage blocks first paint on data the Hero doesn't use.** `page.tsx` awaits `getWebsiteContent()` + `getAllHomeData()` before rendering, yet `<Hero />` takes no props. The Hero (LCP element) waits on two network fetches, then on hydration. | `app/page.tsx` |
| P2 | **Hero hides the headline until JS runs.** Headline/subtext/search start at `opacity-0 translate-y-4` and reveal after a client `useEffect` (+80 ms) plus a 700 ms transition. LCP text is not painted until hydration. | `components/home/Hero.tsx` |
| P3 | **Contact form can stick on "Sending" forever.** `handleSubmit` calls `setLoading(true)` then early-`return`s on a phone-validation failure, *before* the `try/finally` that resets it. Button stays disabled/spinning. | `app/(main)/contact/contactclient.tsx` |
| P4 | **`/about` is a client-only page with no SEO body and no retry.** Fetches `about-page/` with `cache: 'no-store'` in `useEffect`; shows 6 bespoke skeletons, then a bare red error line on failure. Also imports `Head from 'next/head'`, which is a **no-op in the App Router**, so its title/OG tags never render. | `app/(main)/about/aboutclient.tsx` |
| P5 | **Public menu hard-loads Google Fonts with a `<link media="print" onLoad>` hack.** Playfair Display + Lato, page-scoped, while the rest of the site uses the system stack. FOUT/CLS on the highest-traffic customer page. | `app/(main)/menu/[slug]/page.tsx` |

### 1.2 Important

- **P6 — Five visual languages on one public site.** Home/Navbar (`#1A0D06` / `#F2E8D5` / `secondary`+`accent`), About (`#fdf9f4` + amber + `red-500`), Contact (`--cream #FAF6F1` + red, hand-rolled `<style>`), FAQ (`#513012` + serif), Menu/Track-order (`#513012` / `#b8936a` / `#fdf6ec` inline). Almost none read `globals.css` tokens.
- **P7 — Navbar has two different dark panels.** Mobile search panel is `bg-[#1A0D06]`; mobile menu is a `#0F172A→#1E293B` gradient. Same navbar, two "dark" identities.
- **P8 — Search is fragmented into three destinations.** Hero food-search → `/menusearch`; Navbar search → `/search`; plus the `/restaurants` filter row. Same intent, three result layouts.
- **P9 — Restaurant profile layout does uncached work per child.** `restaurants/[slug]/layout.tsx` runs `getRestaurantBySlug` + `getRestaurantDetail` + two `checkPageExists` (`cache:'no-store'`) + `getBranchCount`, then the page re-fetches the same restaurant. No `loading.tsx` for the segment.
- **P10 — Accessibility gaps in public chrome.** Navbar dropdowns (search/track/user) lack `role="menu"`, `aria-expanded`, Escape-to-close and focus containment. FAQ accordion triggers lack `aria-expanded`/`aria-controls`. Hero inputs are placeholder-only with a free-text city field (no datalist). Track-order review name/textarea are placeholder-only.
- **P11 — Unsanitized CMS HTML on `/about`.** `introSection.paragraphs` and `feature.description` use `dangerouslySetInnerHTML` without `sanitizeHTML` (Footer does sanitize).
- **P12 — Canonical inconsistency.** `/about` and `/restaurants` hard-code `https://yummynepal.com/...`; `/menu/[slug]/layout.tsx` sets `canonical: '/menu'` (a route that doesn't exist); other pages use `siteUrl()`.
- **P13 — Fake loading delays on public pages.** `LoginPage` shows a skeleton for a hard-coded 500 ms; the homepage `CTA` section shows skeletons for 1500 ms (`setTimeout`). No data dependency in either.
- **P14 — Logo source drift.** Navbar defaults to `/logo/horizontals.svg`; Footer falls back to `/vertical.svg`. A CMS logo change affects one, not the other.

### 1.3 Nice-to-have

- Bespoke skeletons everywhere (About ×6, Footer, Restaurants, Orders). Extract shared primitives.
- **`PromoMarquee` renders twice** on the homepage with the same `promos` (`app/page.tsx`) — almost certainly accidental.
- Image sizing hygiene: `fill` images with `width={200} height={200}` on full-bleed art (contact `food11.jpg`, about `abc_phone.png`); several `fill` images omit `sizes`.
- Hero `min-h-screen` pushes stats/trust badges far below the fold; trust strip is `hidden md:flex`.
- No `loading.tsx` for `/restaurants/[slug]/*` or `/menu/[slug]`.
- Framer Motion used for small navbar transitions — heavy dependency for the effect.
- `/register` (top conversion page) and `/terms-and-privacy` need their own pass.

---

## 2. Dashboard / POS / admin

Reviewed: `components/workspace/*` (KitchenBoard, WaiterBoard, BillingBoard, OrderCard, DispatchBar, SettlePanel, StaffOnDutyPanel, WaiterCallsPanel, CoverageBanner, StatusPill, NewOrderButton, WorkspaceShell), `components/workforce/WorkforceLayout.tsx`, `components/restaurant-admin/*` (StaffOrderModal, AddItemModal, AdminSidebar, TopHeader).

### 2.1 Critical

| # | Finding | Where |
|---|---------|-------|
| D1 | **Modals have no dialog semantics or keyboard support.** `StaffOrderModal` and `AddItemModal` are plain `fixed inset-0` divs: no `role="dialog"`, no `aria-modal`, no `aria-labelledby`, no focus trap, no Escape-to-close, and the backdrop is a clickable `div` with no label. Focus is not returned to the trigger on close. | `restaurant-admin/{StaffOrderModal,AddItemModal}.tsx` |
| D2 | **`DispatchBar` action density is very high.** On one card a user can see ~12 controls: 5 quick-minute chips + custom-minute input + "Accept & start" + "Dispatch to kitchen" + "Nudge kitchen" + "Add item" + "Assign waiter" + "Call waiter" + "Bill & settle". The primary action is not visually distinct from the ghost buttons — mis-tap risk on touch. | `workspace/DispatchBar.tsx` |
| D3 | **Board highlight loses meaning.** `OrderCard` rings in `border-accent ring-2` whenever `highlight`/`pulse` is set, and Kitchen/Waiter boards pass `highlight` to *every* incoming/unassigned/ready card. On a busy board most cards are ringed, so the visual cue no longer marks "look here". | `workspace/{KitchenBoard,WaiterBoard,OrderCard}.tsx` |

### 2.2 Important

- **D4 — Nightly-safe but midnight-shifting colour semantics.** `CoverageBanner` uses amber (covering), sky (no device), emerald (on duty), muted (disabled); boards add rose error banners, `StaffOnDutyPanel` adds rose/emerald/sky pills. Many reds/ambers compete; the same "attention" hue is used for warnings and for primary actions.
- **D5 — Stacked banners before the work.** A board can render, top-to-bottom: coverage banner → camera panel → error banner → queue meta row → columns. The actual orders start below several full-width strips.
- **D6 — Sidebar badge colour overload.** Red = pending orders, pending payments, notifications; emerald = attendance "on shift"; amber gradient = "Pro" upsell; folded groups aggregate these into more pills. Colours are not reserved.
- **D7 — `StaffOrderModal` mixes two hard-coded palettes** (`#513012` brown buttons/footer, `#16a34a`/`#b45309` item chips, `#fef3c7` custom item) with `dark:` variants bolted onto the submit button only — so it is half-inconsistent in dark mode.
- **D8 — `AddItemModal` has no `onKeyDown` Escape handler and no focus restore** (same class of issue as D1, smaller surface).
- **D9 — Time/age formatting is duplicated.** `OrderCard.timeAgo`, `StaffOnDutyPanel.minutesAgo`, waiter-call `waitingLabel`, track-order elapsed all re-implement relative time with slightly different wording.
- **D10 — `TopHeader` uses `restaurantName` placeholder "Loading..."** and fetches restaurant/branch detail on every profile change with `.find((p: any) => ...)` casts; no loading skeleton for the avatar/logo.

### 2.3 Nice-to-have

- `AdminSidebar` and `WorkforceLayout` implement two separate chrome systems; the sidebar's collapsed rail vs the workforce header could share a nav primitive.
- `WaiterCallsPanel` polls every 20 s *plus* SSE; the poll is documented as intentional but is still duplicate traffic when the stream is healthy.
- `StaffOnDutyPanel` has three fixed role cards with independent actions; on a phone this becomes a long single column.
- Print queue + status chip are mounted globally behind `showPrinting`; verify the 4 s poll is off on read-only screens (it is), and consider pausing it on hidden tabs too (only the document visibility is consulted in places).

---

## 3. Responsive behaviour by screen size

Breakpoints used across the app (Tailwind defaults): `sm 640`, `md 768`, `lg 1024`, `xl 1280`, `2xl 1536`.

### 3.1 Public pages

| Area | ≤639 (mobile) | 640–1023 (tablet) | ≥1024 (desktop) |
|------|---------------|-------------------|------------------|
| Navbar | `h-16`; logo `h-12 w-28`; hamburger + search button; menu is a gradient panel inside `mx-4`, `max-h calc(100vh-80px)` scrollable | same as desktop (`md:flex` h-20) | `h-20`; logo `h-14 w-36/40`; inline links + Search/Track/user |
| Hero | `min-h-screen`, `px-5`, centered; trust strip hidden (`hidden md:flex`); H1 `text-4xl` | trust strip shows | `lg:items-start` left-aligned, `max-w-2xl` |
| Featured Restaurants | dedicated `sm:hidden` vertical list of horizontal cards (`w-28 h-28` thumb) | `sm:grid-cols-2` | `lg:grid-cols-4`, `xl:grid-cols-5`; **no 3-col step at `md`** (2→4 jump) |
| Mood Collections | `grid-cols-1`; cards `h-[50vh]`; illustration hidden | illustration hidden until `lg` | `lg:grid-cols-2`; `w-[500px]` illustration appears |
| PromoMarquee | label/dots hidden (`hidden sm:flex`); only code + discount | label + dots show | same |
| AdBanner | `h-32` | `h-44` (`md`) | `lg:h-100` single-ad, **`lg:h-160` multi-ad** (25rem vs 40rem — mismatched) |
| Footer | `grid-cols-2`, brand spans both; centered text | same | `lg:grid-cols-4`, left-aligned |
| `/restaurants` grid | 1 col, 20 skeletons | 2 col | 3–4 col |
| Restaurant profile | — | — | `RestaurantNavbar` tabs |

Notes:
- **No 3-column step on the Featured grid at `md` (768–1023).** It jumps 2 → 4, so tablet users get small cards.
- **Hero depends on `min-h-screen` + `hidden md:flex` trust strip**, so mobile loses all trust signals above the fold.
- **`AdBanner` height mismatch** between the 1-ad and multi-ad branches (see §5).
- About/Hero illustrations are gated at `lg`, so tablet gets a text-heavy layout with empty gutters.

### 3.2 Dashboard / POS

| Board | mobile | `md` 768 | `lg` 1024 | `xl` 1280 |
|-------|--------|----------|-----------|-----------|
| Kitchen | 1 col | 1 col | `lg:grid-cols-3` | 3 col |
| Waiter | 1 col | `md:grid-cols-2` | 2 col | `xl:grid-cols-4` |
| Billing | 1 col | `md:grid-cols-2` | 2 col | `xl:grid-cols-3` |

- **The three boards use different responsive rhythms** (`lg:3` vs `md:2/xl:4` vs `md:2/xl:3`), so the same app reflows inconsistently between screens.
- **Kitchen has no 2-column tablet step** — 768–1023 is a single long column of three large sections.
- **`WaiterBoard` order of columns is not workflow order**: Unassigned → Ready → Being prepared → Just assigned. "Ready to serve" is second, but the primary serving action is buried among four columns on desktop.
- **`WorkforceLayout` header** is `flex-wrap gap-x-4 gap-y-2`; presence pills hide below `sm`, the kitchen counter hides below `md`, the Live/Polling label hides below `sm` — reasonable, but the remaining icon cluster (theme, bell, wifi, refresh) is 4 controls at 360 px.
- **`DispatchBar` on touch**: the wrap can make a single card taller than the viewport on a phone, pushing the next order off-screen.
- **Modals**: `StaffOrderModal` `maxW 720 / maxH 90vh`, `AddItemModal` `maxW 440 / maxH 85vh`, both with internal scroll — correct pattern, but the 720 px staff modal has a 5-field `grid-cols-1 sm:grid-cols-3` row that gets tall on phones.
- **`AdminSidebar`**: fixed `w-[280px] md:w-72` drawer with a `lg:w-16` collapsed rail; backdrop `bg-black/40`. Fine, but the rail and the workforce sidebar are unrelated components.

---

## 4. Attention & visual hierarchy

### 4.1 What actually grabs attention on the homepage (in render order)

1. **Hero** — full-screen dark photo + gradient, a white search card, a saturated red "Search" button, and a red `secondary` "Browse Restaurants" pill. Highest contrast on the page **but** the H1 only reaches full opacity after hydration (P2).
2. **FeatureShowcase** — cream base, emerald/amber ambient blobs, 9 amber icon cards, and a **dark gray CTA card** at the end (near-black against cream = strong pull).
3. **FeaturedRestaurants** — `#FDF8F0`, 4–5 col grid, **red view-count badges** top-right of every image, gold stars, red-outline "View All".
4. **PromoMarquee** — dark brown gradient bar, **shimmering gold gradient text**, auto-rotating every ~4 s.
5. **MoodCollections** — two large image cards, red italic headline "Right Now", red CTA buttons, rose/orange/emerald/indigo trust icons.
6. **AdBanner** — auto-rotating every 4 s, up to **640 px tall** (`lg:h-160`).
7. **HelpCard** — near-black card with an infinite shimmer gradient rule, a **pulsing amber play button** and a red action button.
8. **PromoMarquee again** (duplicate).
9. **HowItWorks** — red italic "Works", red/gold highlight icons.
10. **CTA** — red gradient button, orange/yellow/green/blue benefit chips, 1.5 s fake skeleton.
11. **Testimonials** — giant `text-[28vw]` ghost quote watermark, black/gold, avatars.
12. **CTASection** — red italic "Great Food?", red "Contact Us", decorative Unsplash food circles.

### 4.2 Attention problems

- **No single focal point.** The `text-red-500 italic` headline accent repeats in **MoodCollections, HowItWorks, CTA, CTASection** (plus `/about`), and `secondary` red appears in the Hero, PromoMarquee-adjacent CTAs and rest. Six-plus red anchors means the eye has no priority order.
- **Two reds are in play.** Buttons use the `secondary` token, while headline spans hard-code Tailwind `red-500`. They are visibly different reds.
- **Continuous motion competes everywhere.** Two auto-playing marquees, an auto-rotating ad carousel, FeatureShowcase infinite `animate-float`, HelpCard's infinite gradient, MoodCollections fade-up. Several have no `prefers-reduced-motion` guard (PromoMarquee and MoodCollections do; FeatureShowcase's float and HelpCard's gradient do not).
- **Four separate CTA blocks** compete on one homepage: `FeatureShowcase`'s dark card, `CTA`, `CTASection`, plus `HelpCard`. The conversion action is ambiguous.
- **The largest non-hero block is an advertisement** (`AdBanner`, up to 640 px), which out-weighs the actual "Browse / Register" CTAs.
- **Trust numbers conflict.** Hero says "500+ Venues"; `/about` stats say "500+"; Testimonials badge/avatars say "120+"; CTA says "500+". Inconsistent social proof undermines credibility.
- **Hero mobile** loses the trust strip (`hidden md:flex`) and stacks stats + pills + two CTAs, so the first screen is mostly chrome and no social proof.

### 4.3 Dashboard attention

- **Every "incoming" / "unassigned" / "ready" card is ring-highlighted** (D3), so alarms do not stand out.
- **Coverage/error banners and camera panels stack above the work** (D5), making the operator scan chrome before orders.
- **Progressively disclosed age badge** (`amber` ≥25/90 min, `rose` ≥40/165 min) is the one *good* attention mechanic — unusual states are the only thing coloured.
- **Badge hues are not reserved** (D6): red means orders, payments and notifications; emerald means attendance; amber means "Pro".

---

## 5. Concrete bugs / quick-win checklist

| # | Type | File | Issue |
|---|------|------|-------|
| 1 | Bug | `app/(main)/contact/contactclient.tsx` | Early return leaves `loading` true → submit button stuck |
| 2 | Bug (markup) | `components/home/HowItWorks.tsx` | `className="… rounded-full bg-primaryflex flex-col …"` — missing space: `bg-primary` and `flex` both lost, step circles lose background + centering |
| 3 | Bug (markup) | `app/(main)/about/aboutclient.tsx` | `className="bg-red rounded-xl …"` — `bg-red` is not a colour class, feature cards lose their tint |
| 4 | Bug (markup) | `app/enterprise/page.tsx` | `className="text-accent-400 …"` — `accent-400` is not a defined token; icon colour is a no-op |
| 5 | Perf | `app/page.tsx` | Blocks on `getWebsiteContent()` + `getAllHomeData()`; Hero needs neither |
| 6 | Perf/LCP | `components/home/Hero.tsx` | Headline hidden behind client `entered` opacity gate |
| 7 | Perf | `components/home/CTA.tsx` | 1500 ms artificial skeleton |
| 8 | Perf | `app/(auth)/login/page.tsx` | 500 ms artificial skeleton |
| 9 | Duplication | `app/page.tsx` | `PromoMarquee` rendered twice |
| 10 | SEO | `app/(main)/menu/[slug]/layout.tsx` | `canonical: '/menu'` points at a non-existent route |
| 11 | SEO | `about/page.tsx`, `restaurants/layout.tsx` | Hard-coded canonicals instead of `siteUrl()` |
| 12 | SEO/dead | `app/(main)/about/aboutclient.tsx` | `next/head` is a no-op in App Router |
| 13 | Security | `app/(main)/about/aboutclient.tsx` | `dangerouslySetInnerHTML` without `sanitizeHTML` |
| 14 | A11y | `restaurant-admin/{StaffOrderModal,AddItemModal}.tsx` | No `role="dialog"`, `aria-modal`, focus trap, or Escape |
| 15 | A11y | `components/layout/Navbar.tsx` | Dropdowns lack `aria-expanded` / Escape / focus containment |
| 16 | A11y | `app/faq/page.tsx` | Accordion triggers lack `aria-expanded`/`aria-controls` |
| 17 | Layout | `components/home/AdBanner.tsx` | `lg:h-100` (1 ad) vs `lg:h-160` (multi) — 400 px jump |
| 18 | Layout | `components/home/CTASection.tsx` | `py-16 sm:py-20 md:py-4` — desktop gets *less* padding than mobile |
| 19 | Tokens | `app/(main)/menu/[slug]/page.tsx` | Inline palette + raw `<link>` fonts instead of `next/font` / tokens |
| 20 | Tokens | `globals.css` / `about` / `contact` / `faq` / `menu` | Five competing palettes; consolidate to tokens |

### Design-system recommendations

1. **Single token set** consumed by every surface (`primary`, `secondary`, `accent`, plus semantic `danger`/`warn`/`ok`/`info`). Ban raw `red-500`/`amber-700`/`emerald-700` in feature code.
2. **One `next/font` stack** (a display serif + a sans) self-hosted with `display: swap`, loaded at the root — remove all page-level `<link>` and inline `font-family`.
3. **Shared primitives**: `SkeletonBlock`, `SectionHeader` (already exists — adopt it everywhere), a `Button` with clear primary/ghost/danger variants, a single modal wrapper with focus trap + Escape.
4. **Reserve accent colours** for one purpose each (e.g. red = destructive/danger only, gold = premium/brand, green = success), so attention is meaningful.

---

## 6. Suggested sequencing

**Phase 1 — correctness & speed (highest leverage)**
1. Contact-button stuck-loading bug (#1).
2. Homepage streaming + Hero reveal (P1, P2).
3. `/about` server fetch + remove `next/head` + sanitize (#4, #12, #13).
4. Remove the artificial skeletons (#7, #8) and the duplicate `PromoMarquee` (#9).

**Phase 2 — one brand**
5. Token set + `next/font` migration (P5, P6, #19, #20).
6. Navbar: unify dark panels, unify search destination (P7, P8).

**Phase 3 — accessibility & dashboard**
7. Modal dialog semantics + focus trap (D1, D8, #14).
8. Navbar/FAQ ARIA (P10, #15, #16).
9. `DispatchBar` priority grouping + fix universal card highlighting (D2, D3).

**Phase 4 — responsive & hierarchy polish**
10. Add tablet (3-col) steps; align board breakpoints; fix `AdBanner` heights (D-§3, #17, #18).
11. Trim homepage attention competition: one CTA hierarchy, one red, reduced motion by default, reconcile trust numbers (P-§4).

---

*Static review only — nothing in this report has been applied to the codebase.*
