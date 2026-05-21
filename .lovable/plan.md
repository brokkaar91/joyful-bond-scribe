
# What to build next

Three things, in priority order. Each is shipped end-to-end before moving to the next so you always have a working app.

---

## 1. Progress Timeline (primary)

A visual journey of everything the user has done in Soul Direction — readings, coach conversations, and (later) daily check-ins — on a single chronological canvas.

**Where:** new route `/journey` (linked from the home header AuthMenu and from `/profile`).

**What's shown:**
- A vertical timeline, newest at top, grouped by month.
- Each node is one of:
  - **Reading** — title, date, 2-line excerpt, "Open" link to `/reading/$id`.
  - **Coach conversation** — "You spoke with your Soul Coach about *{reading title}*" + count of messages + last message timestamp. Links to the same reading (chat is in-page).
  - **Daily check-in** (placeholder until step 3).
- A small header card on top: total readings, total coach messages, days active, first reading date → "You've been walking this path for X days."
- Empty state nudges them to take the quiz.

**Data:** no new table needed yet. Loader pulls `readings` and `coach_messages` (RLS already scopes to user), groups by reading + month on the client.

**Design:** same starfield / ember / gold tokens. Timeline = vertical gold line with glowing dots, each card sliding in. Reuse existing card styles.

---

## 2. Export reading as PDF

A "Download as PDF" button on `/reading/$id` (and on the streaming `/reading` page once it finishes), so people can save or print their reading.

**Approach:** client-side, no server work, no new deps to wrangle on the worker.
- Add `jspdf` + `html2canvas` (or `html-to-image`) via `bun add`.
- Render a hidden, print-styled version of the reading into a PDF: dark background, Cormorant Garamond title, plain prose, footer "Soul Direction — generated {date}".
- Filename: `soul-direction-{yyyy-mm-dd}.pdf`.
- Also wire a plain "Print" link (`window.print()` + a small `@media print` block in styles.css) as a zero-dep fallback.

**Not in scope:** server-rendered PDF, shareable links, social cards.

---

## 3. Daily practice hooks (light first pass)

Just enough to make the app feel like a daily companion without building the full Daily Direction engine yet.

a. **"Today" card on `/profile`** — top of the page shows:
   - A short, deterministic daily prompt drawn from the user's most recent reading's "Three Next Steps" section (parsed client-side from markdown — no AI call, no cost). Rotates by day-of-year so each day shows a different step.
   - Below it: "I sat with this today" button that records a check-in.

b. **`daily_checkins` table** — minimal:
   - `id`, `user_id`, `reading_id` (nullable), `prompt` (text), `created_at`.
   - RLS: owner-only select/insert/delete (mirrors `readings`).
   - One check-in per user per day (unique index on `(user_id, date(created_at))`).

c. **Streak indicator** on profile and timeline header: "🔥 4-day streak". Computed client-side from `daily_checkins`.

d. **Timeline integration** — check-ins appear as small nodes ("You sat with: *{prompt}*").

This lays the foundation for a future full Daily Direction (AI-generated each morning, push notifications, etc.) without committing to it now.

---

## Out of scope (explicitly)

- Soul Journal (separate freeform journaling)
- AI-generated daily readings (deferred to a follow-up after we see usage)
- Email reminders / push notifications
- Shareable public reading links

---

## Technical details

- **New route:** `src/routes/journey.tsx` — uses `useAuth`, fetches both tables in parallel, derives stats + groups client-side.
- **Profile additions:** new `TodayCard` component at top of `src/routes/profile.tsx`, parses latest reading's `## Three Next Steps` block with the same tiny markdown helper.
- **PDF:** new `src/lib/exportReadingPdf.ts` helper. Add `jspdf` and `html-to-image` via `bun add`. Button lives in `reading.$id.tsx` next to the back link and on `reading.tsx` after `status === "done"`.
- **Migration:** `daily_checkins` table + RLS + unique partial index `(user_id, (created_at::date))`.
- **AuthMenu:** add "Your journey" link above "Your sanctuary".
- **Home page:** swap the "Soul Journal" / "Daily Direction" feature cards' CTAs so they link to `/journey` and the Today card respectively, instead of advertising features that don't fully exist.
- **No edge functions, no cron, no new secrets.** All work is client + one migration.

## Build order

1. Migration for `daily_checkins`.
2. `/journey` route + AuthMenu link.
3. `TodayCard` + check-in flow on `/profile`, plus streak badge.
4. PDF export.
5. Update home page feature cards to reflect what actually exists.

Total scope: ~1 focused build session.
