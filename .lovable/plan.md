## Part 1 — Polish the auth flow

**Goal:** make signing in feel solid and lose nothing along the way.

1. **Global header auth state**
   - Add a small auth widget to the home/landing header (`src/routes/index.tsx`) and the quiz/reading shells: when signed out → "Sign in" link; when signed in → avatar/initial with dropdown (My sanctuary, Sign out).
   - Drive it off a tiny `useAuth()` hook that subscribes to `supabase.auth.onAuthStateChange` so it updates everywhere without refresh.

2. **Password reset**
   - Add "Forgot password?" link on `/auth` (signin mode) that calls `supabase.auth.resetPasswordForEmail(email, { redirectTo: origin + "/reset-password" })`.
   - New public route `src/routes/reset-password.tsx` that detects the recovery session and calls `supabase.auth.updateUser({ password })`, then redirects to `/profile`.

3. **Finish the "pending reading" handoff**
   - Today `reading.tsx` writes `pendingReading` to sessionStorage before sending the user to `/auth`, but nothing consumes it after sign-in.
   - On successful sign-in (email/password and Google return), check `sessionStorage.pendingReading`; if present, insert it into `readings` and redirect to the new reading's detail page. Clear the key after.
   - Also handle this when arriving back at `/reading` already authed (defensive).

4. **Email verification UX**
   - On sign-up, show a "Check your email to confirm" state instead of dropping the user on a blank screen. Keep `auto_confirm_email` off (current setting).

## Part 2 — Conversational Soul Coach

**Goal:** after the initial reading streams in, the user can keep asking the Coach follow-up questions about their direction, with the original reading as context.

1. **Data model** (one migration)
   - Add `coach_messages` table: `id uuid pk`, `reading_id uuid → readings.id on delete cascade`, `user_id uuid`, `role text check in ('user','assistant')`, `content text`, `created_at timestamptz default now()`.
   - RLS: user can select/insert/delete only their own rows (`auth.uid() = user_id`).
   - Index on `(reading_id, created_at)`.

2. **Chat backend** — new server function `src/lib/coach.functions.ts`
   - `sendCoachMessage({ readingId, message })` protected by `requireSupabaseAuth`.
   - Loads the reading (title + content + original answers/questions) and the prior `coach_messages` for that reading.
   - Calls Lovable AI Gateway (`google/gemini-3-flash-preview`) via AI SDK `streamText` with a system prompt that re-establishes the Soul Coach persona and pins the original reading as grounding context. Returns `toUIMessageStreamResponse({ originalMessages, onFinish })` and in `onFinish` writes the user+assistant messages to `coach_messages`.
   - Wire `attachSupabaseAuth` in `src/start.ts` is already present — no change.

3. **Chat UI on the reading page**
   - In `src/routes/reading.$id.tsx` (saved reading view), below the reading add a "Continue with your Soul Coach" section using AI Elements (`Conversation`, `Message`, `MessageResponse`, `PromptInput`, `PromptInputTextarea`, `PromptInputFooter`, `PromptInputSubmit`, `Shimmer`).
   - Use `useChat` with `id = readingId`, `transport = DefaultChatTransport` pointing to the server fn, and `initialMessages` from the loader (prior `coach_messages` converted to `UIMessage`).
   - Optimistic user bubble + shimmer while `status === "submitted"`. Auto-focus textarea on mount, after send, after stream end.
   - One conversation per reading (no thread sidebar). Persistent in DB.

4. **Entry point from the streaming page**
   - After the initial `/reading` stream finishes and the user saves, redirect to `/reading/$id` as today; the chat section is right there.
   - For unsaved sessions, show a soft prompt: "Save this reading to keep chatting with your Coach."

## Technical details (for reference)

- `src/lib/useAuth.ts` — shared hook: returns `{ user, loading }`, subscribes to `onAuthStateChange`, unsubscribes on unmount.
- `src/components/AuthMenu.tsx` — header widget (avatar + dropdown via existing shadcn `DropdownMenu`).
- New route file: `src/routes/reset-password.tsx` (public, no auth gate).
- New file: `src/lib/coach.functions.ts` (`sendCoachMessage`), new server route is NOT needed — `useChat` can call the server fn via its fetch transport.
- New file: `src/lib/pendingReading.ts` — helper `consumePendingReading(userId)` used by `auth.tsx` post-signin and by `reading.tsx` on mount when authed.
- AI Elements install: `bun x ai-elements@latest add conversation message prompt-input shimmer`.
- Migration: `coach_messages` table + RLS policies + index. No changes to existing tables.

## Out of scope (not building now)

- Soul Journal feature
- Daily Direction feature
- Custom auth email templates (default Lovable emails are fine)
