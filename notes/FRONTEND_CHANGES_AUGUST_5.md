# FRONTEND_CHANGES_AUGUST_5.md — Performance Optimization (Code Only)

> Scope: **code changes only** — everything done today to make the app fast on
> the frontend (Next.js/Vercel/Cloudflare) and backend (Django REST API).
> Server/ops details (gunicorn config, RAM, etc.) are intentionally out of scope.

---

## 1. Backend (`restaurant_backend/`)

### 1.1 SSE (real-time notifications) endpoint was completely broken on Django 5.2
**File:** `notifications/views.py`

Every EventSource connection returned **HTTP 500** — the frontend was stuck in a
permanent reconnect storm. Two Django 5.2 hard errors:

- `Connection: keep-alive` response header → `AssertionError: Hop-by-hop header
  'Connection' not allowed` (Django bans it).
- DRF `Response()` used inside a plain Django view → `AssertionError:
  .accepted_renderer not set`.

**Fix:**
- Removed the `Connection` header entirely.
- Replaced DRF `Response` with Django's `JsonResponse` for the unauthenticated case.

Verified live: unauthenticated → `401` in ~0.01s; authenticated stream sends
heartbeats every 2s with zero errors.

### 1.2 SSE streams now capped — can never pin a server thread forever
**File:** `notifications/views.py` (+ constant `SSE_MAX_STREAM_SECONDS = 60`)

- The streaming generator now checks elapsed time every loop; after 60s it emits
  `retry: 5000` and closes the stream.
- EventSource auto-reconnects, so real-time notifications keep working, but no
  gunicorn thread is held longer than ~60s.
- Previously each open stream occupied a gunicorn worker **forever**; with a
  1-worker server that froze the entire API for everyone (the 7–30s stalls).

### 1.3 Gunicorn headroom in the container entrypoint
**File:** `entrypoint.sh`

- Defaults: `6 workers × 12 threads` (gthread), env-overridable via
  `GUNICORN_WORKERS` / `GUNICORN_THREADS`.
- Added `--max-requests 1000 --max-requests-jitter 100` to recycle workers and
  avoid memory leaks.
- Uses `--worker-class gthread` so SSE streams occupy one thread instead of a
  whole worker process.

> Note: the running VPS used a manual `--workers 1` systemd command (not this
> entrypoint) — that was fixed server-side with `gthread --threads 8`.
>
> **Docker trap removed:** `docker-compose.prod.yml` previously had a
> `command:` override (`gunicorn --workers 3` — plain sync workers) that
> replaced the tuned entrypoint, exactly the mistake the VPS made. The override
> was removed and the service now passes `GUNICORN_WORKERS`/`GUNICORN_THREADS`
> (defaults 6×12) to `entrypoint.sh`, so gthread is always used.

---

## 2. Frontend (`restaurant/`)

### 2.1 Homepage fetch timeouts — site can never hang 30s+ on a congested API
**File:** `lib/homeData.ts`, `lib/websiteContent.ts`

- Every data fetch now uses an `AbortController` with an **8s timeout**
  (try/finally so the timer always clears).
- On timeout/failure, sections fall back to empty and the rest of the page still
  renders — the site self-heals instead of blocking.

### 2.2 ISR — homepage & static routes no longer re-render on every request
**Files:** `app/page.tsx`, `app/layout.tsx`, `app/ClientLayout.tsx`

- **Root cause found:** `app/layout.tsx` called `await headers()` (to detect
  enterprise custom domains) → this forced **every route** to render dynamically
  → the homepage re-ran ~13 backend calls and re-rendered HTML on **every**
  visit (4–7s TTFB, 34s cold).
- **Fix:**
  - Removed `headers()` from the root layout → all routes can now be statically
    generated.
  - `app/page.tsx`: `export const revalidate = 300` (ISR, 5-min refresh; effective
    ~60s because promo data uses `revalidate: 60`).
  - `ClientLayout.tsx` now handles the enterprise `/enterprise/*` shell via
    `usePathname()` (no nav/footer/main-site schema on enterprise domains) and
    renders the main-site JSON-LD schema for normal pages.
- **Result (verified in build route table):**
  - `/` → **ISR** (`○` + revalidate) instead of `ƒ` dynamic.
  - `/about`, `/search`, `/menusearch`, `/restaurants`, `/login`, `/register`,
    `/pricing`, admin/customer shells → all static `○` with 1h revalidation.
  - `/enterprise/*`, `/restaurants/[slug]/*`, `/menu/[slug]` stay dynamic
    (correct — they need request headers / slugs).
- **Live measurement:** homepage TTFB dropped from 4–7s to **0.2–0.5s**.

### 2.3 Suspense boundaries for `useSearchParams` pages
**Files:**
- `app/(main)/menusearch/page.tsx`
- `app/(main)/search/page.tsx`
- `app/(main)/menu/[slug]/page.tsx`
- `app/restaurant-admin/orders/page.tsx`

Once routes became statically prerenderable, Next.js fails the build if a page
uses `useSearchParams()` outside a `<Suspense>` boundary (CSR bailout). Wrapped
the consumers in `<Suspense>` (the `/restaurants` and `/review` pages already
did this). This was required for the ISR change above.

### 2.4 SSE hygiene on the frontend
**Files:** `components/restaurant-admin/RealtimeProvider.tsx`,
`components/NotificationBell.tsx`

- **Pause on hidden tab:** streams close when the tab is hidden and reconnect on
  focus — frees server threads when nobody is looking.
- **Exponential reconnect backoff:** 3s → 30s max instead of a fixed 3s hammer.
- **Connect race guard:** attempt counter prevents overlapping `connect()` calls
  from leaking a second EventSource.
- **Re-sync on reconnect:** NotificationBell refetches the unread count on
  `onopen` so notifications missed during a disconnect gap are caught up.
- Hidden-tab guard also applied to the 10-minute interval refresh.

### 2.5 Removed dead code
**File:** `hooks/useSSE.tsx` (deleted)

- Connected to `/api/v1/sse/orders/` which doesn't exist on the backend; zero
  imports in the codebase. Removed.

---

## 3. Verified results (live measurements, Aug 2026)

| Test | Before | After |
|---|---|---|
| yummynepal.com TTFB | 34.6s cold / 4–7s warm | **0.2–0.5s** |
| `/api/v1/restaurant/` | random 10–33s stalls | **0.05–0.35s** |
| `/api/v1/website-content/` | same stalls | **0.13s** |
| SSE endpoint | 500 on every connection | **401 in 0.01s** + heartbeats |
| 8 parallel API requests | all queue 30s+ | **0.11–0.63s** |
| nginx static (`sw.js`) | 21s stall (infra issue) | **0.06s** |

Validation on final code: backend **131/131 tests OK**, `manage.py check` clean,
frontend `tsc` clean, `next build` exit 0, `opennextjs-cloudflare build` exit 0.

---

## 4. Recommended next optimizations (NOT yet implemented — for later)

### Backend
1. **Move media/static to S3-compatible storage** — already coded
   (`mainapp/storages.py`, `USE_S3=True` in .env). Keeps images off the app
   server; nginx/Django never touch photo bytes. High impact for image-heavy
   pages.
2. **Add missing `cache_response` on hot GET endpoints** that still hit the DB
   each time (e.g. some `menu/search` paths). Check `restaurant/views.py` lines
   without the decorator.
3. **Database indexes on hot filter fields** — most are indexed already; audit
   `Menu` (`status`, `restaurant`, `category`), `Order` (`status`, `created_on`),
   `Review` (`restaurant`, `is_published`) composite indexes.
4. **Celery for heavy analytics** — some analytics views compute on request with
   300s cache; consider pre-computing via celery beat on the new server.

### Frontend
5. **Self-host fonts** — the menu page loads Playfair Display + Lato from Google
   Fonts; move to `next/font` (self-hosted, no render-blocking third-party CSS).
6. **`next/dynamic` for below-fold home sections** (Testimonials, CTA) to shrink
   the initial JS bundle and LCP.
7. **ISR for `/restaurants/[slug]` detail pages** via `generateStaticParams` —
   cache the most-visited restaurant pages the same way the homepage is cached.
8. **Image CDN for photos** — with S3 enabled, point `next.config.ts` remote
   patterns at the bucket and let `next/image` optimize (already partially set
   up with `qualities`).

---

## 5. What fixed the *server* slowness (context only, not code)

- The VPS ran gunicorn with **1 sync worker** — one SSE stream froze the whole
  API.
- Server change (not in this repo): systemd `mainapp.service` now runs
  `gthread --threads 8` on the same unix socket nginx uses.
- 384MB RAM was at OOM (1.8MB free); reduced to 2 gunicorn processes → ~175Mi
  used. A **4-core / 6GB** server is planned — the code is ready for it
  (entrypoint defaults 6×12, compose file included, S3 ready).
