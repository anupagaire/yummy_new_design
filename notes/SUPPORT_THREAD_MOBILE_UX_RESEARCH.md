# Support Thread — Messenger-Grade UX Research (review before we build)

**Goal:** make the ticket conversation feel and behave like WhatsApp / Telegram / iMessage / Intercom support, on desktop **and** mobile.

---

## 1. What we have today (verified in the live browser)

### Layout
- The chat opens as a **centered floating dialog card on every screen size** (fixed, `translate(-50%,-50%)`, ~88vh, side margins ~16px on phones).
  → On mobile it looks like a "card in the middle of the screen", not a conversation screen.
- Messages area: full-width scroller, bubbles flush to left/right edges with per-row avatar/“Me” circle.

### Message rows (current DOM structure per message)
```
[other]  (avatar)  [bubble]              |   (own)  [bubble]  (“Me” circle)      ← row
                    bubble text          |            bubble text                 ← bubble
                    Author · 2:31 PM     |            Author · 2:31 PM            ← caption row BELOW every bubble
```
Per-message problems:
- Bubbles are **not flush to the device edges** (the row reserves the avatar gap on both sides, and the dialog floats as a card in the middle of the phone screen).
- **Every message has its own “Author · time” caption row underneath** → the column of captions makes it look like a document, and adds a line of gray text below every single bubble (noise + height on mobile).
- Consecutive messages from the same person are **not grouped** (no WhatsApp-style clusters): each gets full spacing, no shared tails.
- No bubble **tails** (the little corner triangle that visually attaches a bubble to its sender).
- Own side uses a text “Me”/“You” circle instead of a real avatar circle on the outer edge.
- The opening message = the ticket **description** is rendered as an ordinary bubble (no distinction between “opened ticket” and a reply).

### Header (mobile complaint: “taking too much space”)
```
[avatar]  payment done                    [In progress]
          #00001 · Billing / Payment · namasta test test · opened 1h ago   ← wraps to 2–3 lines
```
- The meta line mixes 4 facts (`number · category · restaurant · opened when`) into one sentence that wraps on phones.
- Plus (admin side) a **4-button status bar** that wraps vertically, eating more height.

### Composer (mobile)
- Functional (Enter=send, attach, autosize) but visually a raw bordered box, no safe-area padding for iOS home bar, send/attach as plain square buttons.

### Known hard bugs already fixed earlier (for context)
- Dialog used to grow to content height (no scroll) — fixed with an inline flex column.
- Own bubbles were white-on-transparent in dev (stale CSS) — fixed with inline colors.
- We verify everything again in a real mobile browser after the rebuild.

---

## 2. What messengers actually do (the reference)

### 2.1 Canvas
- **WhatsApp/Telegram/iMessage**: the conversation fills the screen edge-to-edge (mobile) or a centered narrow column (~680–800px, desktop). Background is a subtle tint/pattern; bubbles live on that canvas — there is **no floating card** around the chat on mobile.
- Alignment comes from the *bubbles* (left/right), never from centering the whole card.

### 2.2 Bubble anatomy (WhatsApp reference)
```
  incoming — flush LEFT edge                outgoing — flush RIGHT edge
┌──┐ ┌────────────────────┐                  ┌──────────────────────┐ ┌──┐
│● │ │ Hi, we’re checking │      │✓✓ 2:31 PM│                      │ │● │
│  │ │ your QR now  ───┐  │      │           │ we’re on it, ETA 5 min│ │  │
└──┘ └────────────────┴──┘      │           └──────────────────────┘ └──┘
 (avatar at the   tail toward    (time INSIDE the      tail toward    (avatar at the
  far left)       sender)         bubble, bottom)       sender         far right)
```
- **Rows are flush to the device edges**: avatar circle at the far edge, bubble right next to it, and the bubble’s opposite side toward the middle of the screen is where the open space lives (not a centered card).
- Own/outgoing: **avatar circle on the far RIGHT**, then the message; incoming: **avatar circle on the far LEFT**, then the message — same anatomy mirrored.
- **Max bubble width ~70–78%** on mobile (WhatsApp text bubbles are ~75%); long text wraps; text is ≥14px, high contrast.
- **Tail** on the bottom corner toward the sender (next to the avatar).
- Own = strong brand color + white text; other = white/very light + dark text.
- Images/attachments render **inside the bubble** (inline photo bubble), same alignment.

### 2.3 Grouping (clusters) — the big one we’re missing
- Consecutive messages from the same sender within ~2–5 minutes form a **cluster**:
  - radius is *reduced on the sides touching the next bubble* (stacked look),
  - the **avatar shows only on the last message** of the cluster,
  - **intra-cluster spacing is tighter** than between clusters.
- WhatsApp shows the time **inside** each bubble (tiny, bottom-right, under the ✓✓), so there is no caption row under every message. When it does show a caption (name in groups / Telegram replies) it’s on the **first** message of a cluster only.

### 2.4 Status / system events
- WhatsApp: “You deleted this message”, calls, encryption notice → **small centered pills** between messages.
- Intercom/Drift support: “Ticket reopened”, “Assigned to X” → same centered pill pattern.
- We currently show no status transitions in the thread at all.

### 2.5 Time separators
- Big time gaps (same day hours apart, or new day) get a tiny centered label: `Today 2:31 PM`, `Yesterday`, `Monday`.

### 2.6 Mobile composer & input
- Font **≥16px** (prevents iOS auto-zoom).
- **Safe-area padding** at the bottom (`env(safe-area-inset-bottom)`) so the home bar never overlaps.
- Modern form: rounded “pill” input, paperclip/plus on the left, mic/send on the right; textarea autosizes 1–5 rows; Enter sends; send is disabled when empty.
- Keyboard opens → composer rises above it; the list auto-scrolls to the newest message.

### 2.7 Header on mobile
- Messengers: **compact 1–2 line top bar** — back chevron, avatar/name + “online / last seen” or status; the name truncates. Support tools add a status chip on the right. **Nothing wraps to 3+ lines.**

---

## 3. Gap analysis (ours vs. the reference)

| # | Messenger convention | Our current state | Impact |
|---|---|---|---|
| 1 | Chat canvas is full-bleed (mobile) / narrow column (desktop); no floating card on phones | Centered card on phones too | “Feels like a popup in the middle”, wastes sides |
| 2 | Bubbles + avatar circles flush to the edges: own = avatar far right → bubble; other = avatar far left → bubble | Bubbles left/right but NOT flush (avatar gap reserved both sides, card floats mid-screen); own uses a text “Me” circle | Wrong feel on phones |
| 3 | Cluster grouping, avatar only on cluster end, tight intra-cluster gaps | 1 bubble = 1 full row + caption | Noisy, un-messenger |
| 4 | Tails on bubbles | No tails | Flat, hard to read who said what at a glance |
| 5 | Time inside bubble (WhatsApp) or only at cluster boundaries | Caption row under **every** bubble | Extra gray text under everything → taller on mobile |
| 6 | Centered system pills (status changes) | Not shown in thread | No context in long threads |
| 7 | Day/time separators for gaps | None | Hard to follow long tickets |
| 8 | Header: 1–2 compact lines, truncation | Meta sentence wraps to 2–3 lines + 4-button status bar | “Takes too much space” on mobile |
| 9 | Composer pill + safe-area + ≥16px | Plain bordered box, no safe-area | Feels non-native on iOS |
| 10 | Opening description as a system-style first item | Rendered as an ordinary own-bubble | Confusing who “wrote” the ticket |

---

## 4. Proposed spec (what we’ll build after your review)

### 4.1 Container / responsiveness
- **Mobile (<640px): full-screen bottom sheet**, codebase pattern already used elsewhere (`items-end sm:items-center`, rounded top, `height: 100dvh`, width 100%) — one swipe/tap backdrop closes. List + composer inside.
- **Desktop (≥640px): centered column** `max-w-[720px]`, height ~88vh, rounded card — same message layout inside.

### 4.2 Message canvas
- Subtle app background (light gradient).
- **Row anatomy — exactly WhatsApp, flush to the device edges:**
  - **Own messages:** avatar circle at the **far right edge**, message bubble to its left, bubble’s right edge touches the avatar. Row occupies full width; empty space is only on the far left.
  - **Other-side messages:** avatar circle at the **far left edge**, message bubble to its right, flush left. Empty space only on the far right.
  - Avatar = color-hashed initials circle (existing Avatar component) — restaurant avatar vs Support avatar (🛟 with initials), identical placement rules both roles (super-admin sees the mirrored view of the same rows).
- Bubble max width **~75% mobile / ~68% desktop**, `14–15px` text, `break-words`, high contrast:
  - Restaurant’s own messages: solid brand green (#059669) + white.
  - Staff/Support messages: white bubble + near-black text.
- **Tails** (CSS triangle) on the bubble corner next to the avatar (bottom-right for own, bottom-left for other).
- Images/attachments render **inside the bubble** (inline photo), same alignment.
- Every message gets this row (not just cluster ends) so the avatar circle is always at the edge like the reference; clustering then only controls spacing, corner radii, and **when the timestamp shows** (Section 4.3).

### 4.3 Clusters & metadata
- Group consecutive same-author messages (< ~4 min apart) into clusters:
  - tighter vertical gap inside; normal gap between clusters;
  - radius logic (rounded on outer corners only); the corner next to the avatar keeps its tail on the cluster’s first/last bubble;
  - **avatar circle stays at the edge on every row** (per Section 4.2) — WhatsApp keeps the row structure; clustering only tightens spacing/radius;
  - **time shown inside the bubble** (tiny, bottom-right/bottom-left) on the last message of a cluster only → no caption under every message.
- Ticket **opening description** becomes the first message of the restaurant’s cluster, with an icon/label “Opened by <name>” on that first item only.

### 4.4 Status pills & separators
- Status changes render as centered micro-pills in the thread: `Ticket moved to In progress · 2:31 PM` (both dashboards, based on status history already in data).
- Gaps > ~1h get a centered time separator: `Today 2:31 PM` / `Yesterday`.

### 4.5 Compact header (mobile complaint resolved)
- **Mobile:** two rows, total ~64px:
  1. `← back` + **subject** (clamp 1 line) + `Status` chip right;
  2. tiny gray line: `#00001 · Billing · namasta test test` — **single line, `truncate`**, and the age (`opened 1h ago`) moved into a tooltip / the status bar area, never on the meta line.
- **Admin status bar:** becomes a **horizontally scrollable single row** on mobile (no vertical wrap), or moves under the messages as quick actions on desktop only. SLA chip stays top-right.
- **Desktop:** same compact two rows + full meta available (avatar, restaurant, opened date).

### 4.6 Composer (mobile-grade)
- Pill-shaped light-gray input (rounded-2xl) growing 1–5 rows, **16px font** (no iOS zoom), `Enter` = send, `Shift+Enter` = newline.
- Paperclip (attach screenshot, with preview chip) on the left inside the pill; **Send** circular brand button right, disabled when empty.
- Composer sits above `env(safe-area-inset-bottom)` padding.

### 4.7 Scroll behavior (already good, keep)
- Open at newest; auto-stick only when at bottom; “Jump to latest (n)” pill when scrolled up; new-message pulse.

---

## 5. Open choices for you to confirm

1. **Mobile = full-screen bottom sheet** (recommended, matches OrderDrawer pattern) — OK?
2. **Avatar circles at the edge on EVERY message** (as you asked) vs only on the last message of a cluster (pure WhatsApp)? Recommend: every row keeps the edge avatar (row structure always clear), timestamps still cluster-only.
3. Own-bubble color: keep **green for restaurant / indigo for support** (role identity), or one WhatsApp-style color for all? (Recommend keeping role colors — support tool, color = who is who.)
4. Show **time inside bubbles** (WhatsApp style) — OK to drop the under-bubble captions entirely?
5. Status pills in-thread: worth it (small backend addition — status transitions already exist)? Include or skip in v1?
6. Super-admin queue page header/meta — apply the same compact-header treatment?

---

## 6. Build plan (after approval)

1. `ticket-thread.tsx`: rewrite layout → bottom-sheet/column containers, cluster grouping util, tails, inside-bubble timestamps, compact 2-row header, scrollable status bar, safe-area composer.
2. Small utils in `support-ui.tsx` (cluster builder, relative/inside time, tail CSS).
3. Both list pages: only props/state changes (open state already exists), meta-line cleanup for rows if approved.
4. Verify: automated headless-Chrome checks at 390px & 1280px (bubble alignment sides, cluster counts, no horizontal overflow, composer visible above keyboard-safe area) + `next build` + screenshots for you to eyeball.
