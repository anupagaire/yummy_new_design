# Plan: Pixabay Image Search for Menu Items (with rate-limit handling)

**Date:** 2026-09-04 · **Status:** Awaiting user review · **Provider:** Pixabay (confirmed free, no card)

Two features:

1. **Menu item image picker** — while typing the dish name, show 3–4 images from the internet; the user picks one and it becomes that menu item's photo.
2. **Scan-paper-menu auto images** — after OCR extracts item names, auto-fetch the best-matching image per item (editable before import).

**Core design rule (your requirement):** when the Pixabay rate limit is reached (too many active users), the image-search feature **disables itself quietly** — never an error, never a red alert — and **resumes automatically** when the limit window resets. Everything else keeps working.

---

## 0. Confirmed facts (verified 2026-09-04)

- **Pixabay API is free** (no card) and Pixabay's docs say: **up to 100 requests per 60 seconds per API key**, tied to the key (not IP).
- Exceeding it returns **HTTP 429 "API rate limit exceeded"**.
- Pixabay requires caching search responses for **24 h** — our plan already caches per-query results 24 h, so this is fully compliant and also makes the limit nearly irrelevant for repeated searches.
- No image API is truly unlimited. Pixabay is the best free fit for dish photos (big food library; a "chicken momo" photo is the same in any photo). Brave Search API is a possible future upgrade behind the same endpoints (its free tier is only ~1,000 searches/month via $5 monthly credit — not recommended now).

---

## 1. Feature 1 — Image search in the Add/Edit Menu Item modal

### Current state
- `restaurant/components/restaurant-admin/MenuModal.tsx` already shows a "Similar items found — choose an existing photo" row (searches **our own DB**). Images can be uploaded (compressed client-side) or pasted as a URL.
- Photos store via the generic `Photo` model (`type=menu`, `object_id=<menuId>`).

### UX flow (normal, unlimited state)
1. User types the item name (existing 500 ms debounce) → a new **"Search the web"** section appears under the image field.
2. 4 thumbnails load with a small spinner. Query = dish name (+ `food` keyword for better results).
3. Click a thumbnail → it's selected (preview shows); on Save, the backend downloads the image and stores it as a normal `Photo` (self-hosted — no hotlinking).
4. Any failure (limit, offline, no results) → see **§4** — the feature just quietly hides; upload / paste-URL / own-DB photos still work.

### Backend (new)
| Piece | Detail |
|---|---|
| Service | `restaurant_backend/restaurant/image_search.py` — Pixabay `GET https://pixabay.com/api/` (`q=<dish>`, `image_type=photo`, `per_page=4`), returns top 4 `{url, thumbnail, source_name}`. |
| Endpoint | `GET /api/v1/menu/image-search/?q=<name>` (authenticated) — key stays server-side. |
| Attach endpoint | `POST /api/v1/photo/from-url/` `{type, object_id, url}` — downloads server-side (validates `image/*`, cap ~10 MB), saves as `Photo`, reuses existing replace-same-purpose logic. |
| Env | `PIXABAY_API_KEY` (backend `.env` only). |

---

## 2. Feature 2 — Scan-paper-menu auto image selection

### Current state
- `restaurant/components/restaurant-admin/BulkMenuOcrModal.tsx`: Tesseract OCR → rows (name/price/category) → POSTed to `/api/v1/menu/`. No images attached currently.

### UX flow (normal state)
1. After OCR, each row gets a **best-match thumbnail** (first result for the item name) in a new **Image** column.
2. Owner can keep it, click it to open the full 4-result picker, or clear it (×).
3. On submit, rows with an image attach via `POST /api/v1/photo/from-url/` (after the menu row is created).
4. **Batching:** `POST /api/v1/menu/image-search/batch/` `{queries: ["momo", "thukpa", …]}` — backend caps concurrency at **2 at a time** (reduces burst vs the 100/min limit).

---

## 3. Rate-limit handling — backend (disable, don't error)

### 3.1 Two-layer design
All Pixabay calls go through a **rate governor** in `image_search.py`. State lives in **Redis** (shared across all gunicorn workers), using keys already available in the project.

**Layer 1 — Token bucket (prevention):**
- Bucket: capacity **100 tokens**, refill **100 tokens per 60 s** (matches Pixabay's limit, Redis-backed).
- Every real Pixabay call consumes 1 token. **Cached queries consume 0 tokens.**
- Bucket empty → the feature reports `unavailable` until a token refills (max ~60 s wait). This means we usually **never actually hit Pixabay's 429** — we throttle ourselves first.

**Layer 2 — 429 backstop (reaction):**
- If Pixabay still returns **429** (our accounting is off, or they change limits): immediately empty the bucket and set a cooldown. Escalating cooldown on repeated hits: **60 s → 5 min → 15 min (max)**.
- Any success clears the cooldown. The feature resumes automatically the moment the bucket refills.

**Manual kill-switch (optional):** env `PIXABAY_IMAGE_SEARCH_ENABLED=false` disables the feature entirely (for emergencies / during maintenance) — same quiet UI, no code change.

### 3.2 API contract (shape is the same for limits and errors — frontend treats it as normal)
```
GET /api/v1/menu/image-search/?q=momo
  200 {"status":"ok",          "query":"momo", "results":[{"url","thumbnail","source_name"} x≤4]}
  200 {"status":"unavailable", "reason":"rate_limit",     "retry_after_seconds":42}   ← feature disabled
  200 {"status":"unavailable", "reason":"provider_error", "retry_after_seconds":null} ← provider down

POST /api/v1/menu/image-search/batch/  {"queries":["momo","thukpa",…]}
  200 {"status":"ok", "results":{"momo":{"status":"ok","results":[…]},
                                 "thukpa":{"status":"unavailable"}}}                  ← per-query isolation
  200 {"status":"unavailable", "reason":"rate_limit", "retry_after_seconds":42}       ← whole batch disabled
```
- **`200` + `status` field on purpose:** the existing frontend fetch wrapper won't throw, so no error toast ever appears for a limit.
- Only genuinely unexpected failures (server 500 / network) behave as today (silent no-image fallback).

### 3.3 Why this satisfies "too many active users"
- 100 tokens/min shared by everyone. One restaurant scanning a 25-item menu ≈ 25 tokens (~15 s of the minute with 2-concurrent cap). Several restaurants working at once can drain the bucket → later searches report `unavailable` with a short retry instead of erroring or hammering Pixabay. Cache keeps repeat lookups free.

---

## 4. Rate-limit handling — UI/UX (the important part)

**Global rule: image-search limits are NEVER shown as errors.** No red alerts, no toasts, no blocking dialogs. The feature quietly turns itself off and quietly turns itself back on. Menu items can always be saved with or without an image.

### 4.1 `MenuModal.tsx` — when search is unavailable
- The "Search the web" row collapses to one quiet gray line (small, muted, not an error):
  > 🔍 Image search is paused for a moment — too many searches right now. It will come back automatically in about a minute. You can still upload or paste an image.
- Upload, paste-URL, and "similar items from our database" all remain fully usable — nothing is blocked.
- **Auto-resume:** the component keeps a countdown from `retry_after_seconds`; when it hits 0, it silently re-runs the search for the current typed name. The thumbnails just reappear. (Typing more, or reopening the modal, also re-triggers naturally.)
- If the user picks no image, the item saves fine with no photo — unchanged behavior.

### 4.2 `BulkMenuOcrModal.tsx` — when search is unavailable
- A **slim gray info banner** appears above the table (not red):
  > Auto image search is paused (search limit reached). Items will import without photos — you can add them later. Resumes automatically in ~45 s.  [Retry now]
- Each row's Image column shows a small **dashed placeholder** with a clock icon: *"image search paused"* — instead of a thumbnail.
- Everything else works exactly as normal: names, prices, categories, editing, the **Import button**. Items simply import **without images**.
- **Auto-resume:** the banner shows a live countdown; at 0 it silently re-runs the batch for rows still missing images → thumbnails appear, banner disappears.
- **Per-row failures** (one query failed while others succeeded — not a global limit): only that row shows "no image"; **no banner** (it's not a limit).
- **Mid-batch limit** (bucket empties while scanning 25 items): rows after the limit get the dashed placeholder; banner explains; retry fills them in.

### 4.3 What the user never sees
- No "Pixabay error", no HTTP status codes, no 429 messages, no red styling, no retry dialogs.
- The feature is invisible when it works and near-invisible when it pauses.

---

## 5. Edge cases
| Case | Behavior |
|---|---|
| Bucket empty while typing fast | Row shows the quiet pause note; resumes in ≤60 s |
| 25-item OCR scan drains bucket mid-way | Tail rows import without images; banner + retry |
| Same dish searched again within 24 h | Cache hit — 0 tokens, instant, no limit impact |
| Pixabay 429 anyway | Bucket emptied + cooldown (60 s → 5 min → 15 min); auto-resume |
| Provider down / network error | Same quiet `unavailable`; upload path unaffected |
| 2+ restaurants active simultaneously | Bucket shared; feature throttles gracefully, never errors |
| Admin wants to disable entirely | `PIXABAY_IMAGE_SEARCH_ENABLED=false` env — same quiet UI |

## 6. Tests
- **Backend (mock Pixabay):** ok → ≤4 results; bucket empty → `status:"unavailable"` + `retry_after_seconds>0` and Pixabay **not called**; Pixabay 429 → bucket emptied, next calls short-circuit, after refill the call succeeds and clears cooldown; batch respects 2-concurrent cap; per-query failure isolation; whole-batch unavailable when bucket empty; repeat query within 24 h → 0 provider calls.
- **Frontend:** `next build` + dev browser check of both modals; simulate disabled state (endpoint returns `status:"unavailable"`) and verify: quiet gray note, no error toast, upload/paste still works, auto-resume brings thumbnails back, OCR import completes with no images + banner.

## 7. Files touched
- **Backend (`restaurant_backend/`):** `restaurant/image_search.py` (new — provider + token bucket + 429 backstop, Redis state), `restaurant/views.py`, `restaurant/serializers.py`, `mainapp/urls.py`, `.env`/`.env.example` (`PIXABAY_API_KEY`, optional `PIXABAY_IMAGE_SEARCH_ENABLED`, `PIXABAY_MAX_PER_MIN=100`).
- **Frontend (`restaurant/`):** `components/restaurant-admin/MenuModal.tsx` (search row + pause state), `components/restaurant-admin/BulkMenuOcrModal.tsx` (image column + pause banner), small shared copy/helpers if useful.

## 8. Decisions needed from you
1. **Pixabay confirmed** as the only provider (free, no card, 100 req/min, 24 h cache required) — OK?
2. **Auto-disable + auto-resume** design above — OK? Or do you want a *fixed* 60 s pause instead of the escalating 60 s → 5 min → 15 min cooldown?
3. **OCR mid-batch limit:** tail items import without photos + banner — OK, or should import be blocked until images resolve?
4. Include the **manual kill-switch** env var — OK?
5. UI tone: quiet gray notes (no red/error styling) — confirm.