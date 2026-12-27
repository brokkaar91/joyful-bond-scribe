import { tr } from '@/i18n';

import { dealDay, isEarly, isLate, opensAt, type Deal } from './deal';
import { nextWindow } from './deepPause';
import { formatClock, formatDuration, formatMinutes } from './format';
import { quietOf, type Closings, type Plan, type Quiet, type Skips } from './plan';

/**
 * What the all-in-one widget says (Geoff, 2026-12-24: "Alles in één"): how many
 * minutes each app still has today, all of them together in the shield, and a
 * bar while they are closed for a while. Pure, so it is tested without a phone.
 */

/** Kept on the phone, so the widget can draw while ScreenLimit is closed. */
export type WidgetState = {
  /** The day this is about. It starts at 06:00 (./deal). */
  day: string;
  apps: {
    pkg: string;
    label: string;
    deal: Deal;
    /** Of today's minutes, in ms; null without a maximum. It stands still while they are not in the app. */
    left: number | null;
    /** Used up for today: the minutes, or how often. */
    up: boolean;
    /** "Done for today", in ms. */
    doneUntil?: number;
  }[];
  plans: Plan[];
  skips: Skips;
};

/** Violet is what is left (src/deal/words.ts), blue is closed for a while, gray is used up or closed. */
export type Tone = 'left' | 'closed' | 'out';

export type AppLeft = {
  pkg: string;
  label: string;
  /** Minutes agreed for a day, 0 without a maximum; and what is left of them. */
  of: number;
  left: number;
  share: number;
  tone: Tone;
  /** Under its icon, and next to its name. */
  short: string;
  long: string;
};

export type LeftView = {
  /** In the order of the app: what they used most first. */
  apps: AppLeft[];
  share: number;
  tone: Tone;
  /** All of them together: "54 min" "left today", or "Closed" "until 07:00". */
  total: string;
  unit: string;
  /** Every app is closed for now. */
  shut: boolean;
};

const closingsOf = ({ plans, skips }: WidgetState): Closings => ({ sessions: [], plans, skips });

/** The set time that closes every app on the widget now: the first one to end. */
function allClosed(state: WidgetState, now: Date): (Quiet & { plan: Plan }) | null {
  const each = state.apps.map((a) => quietOf(a.pkg, closingsOf(state), now));
  if (each.length === 0 || each.some((q) => !q)) return null;
  const first = each.reduce((a, b) => (b!.until < a!.until ? b : a))!;
  return first.plan ? { ...first, plan: first.plan } : null;
}

/** What is left today, or null without any app with an agreement. */
export function leftView(state: WidgetState, now = new Date()): LeftView | null {
  if (state.apps.length === 0) return null;
  const at = now.getTime();
  // Kept from another day: every minute is back.
  const same = state.day === dealDay(now);
  // The bar below says it when a set time closes them all: here it is about what they keep.
  const bar = allClosed(state, now) !== null;
  /** Closed until tomorrow; Infinity for an app that never opens, 0 when it is not. */
  const over = state.apps.map(({ deal, doneUntil = 0 }) => (deal.day === 0 ? Infinity : Math.max(isLate(deal, now) ? opensAt(deal, now).getTime() : 0, doneUntil > at ? doneUntil : 0)));
  /** The same, or closed for now: a set time, or a morning that has not begun. Null when it is open. */
  const until = state.apps.map(({ pkg, deal }, i) => Math.max(over[i]!, isEarly(deal, now) ? opensAt(deal, now).getTime() : 0, bar ? 0 : (quietOf(pkg, closingsOf(state), now)?.until ?? 0)) || null);
  const rows = state.apps.map((a, i): AppLeft => {
    const of = a.deal.day ?? 0;
    const minutes = a.deal.day === null ? null : same ? Math.ceil((a.left ?? 0) / 60_000) : of;
    const closed = until[i] !== null;
    const up = !closed && ((same && a.up) || minutes === 0);
    return {
      pkg: a.pkg,
      label: a.label,
      of,
      // A set time ends: what is left stays left (leftToday in ./deal).
      left: over[i]! > 0 || up ? 0 : (minutes ?? 0),
      share: closed || up ? 0 : minutes === null ? 1 : Math.min(1, minutes / Math.max(1, of)),
      tone: closed || up ? 'out' : 'left',
      // Without the last word in hours: "1 h 44" fits under an icon, "1 h 44 min" does not.
      short: closed ? tr('closed') : up ? tr('0 min') : minutes === null ? '∞' : minutes < 100 ? tr('{m} min', { m: minutes }) : formatDuration(minutes).replace(/\smin$/, ''),
      long: closed ? tr('closed') : up ? tr('Used up') : minutes === null ? tr('no maximum') : tr('{time} left', { time: formatMinutes(minutes) }),
    };
  });
  const of = rows.reduce((sum, a) => sum + a.of, 0);
  const left = rows.reduce((sum, a) => sum + a.left, 0);
  // Only apps without a maximum: there is nothing to add up, so the shield stays full.
  const free = of === 0 && rows.some((a) => a.tone !== 'out');
  const shut = until.every((u) => u !== null);
  const opens = Math.min(...until.map((u) => u ?? Infinity));
  return {
    apps: rows,
    share: free ? 1 : of === 0 ? 0 : Math.min(1, left / of),
    tone: free || left > 0 ? 'left' : 'out',
    shut,
    // The night, say: everything is closed, whatever is left.
    ...(shut
      ? { total: tr('Closed'), unit: Number.isFinite(opens) ? tr('until {time}', { time: formatClock(new Date(opens)) }) : '' }
      : { total: free ? tr('no maximum') : formatMinutes(left), unit: tr('left today') }),
  };
}

/**
 * The apps there is room for: the ones that run out first, and the used-up ones
 * only when there is room left. They keep their own order, so an app doesn't
 * change places during the day.
 */
export function mostUrgent(apps: AppLeft[], room: number): AppLeft[] {
  if (apps.length <= room) return apps;
  const chosen = new Set([...apps].sort((a, b) => Number(a.left === 0) - Number(b.left === 0) || a.left - b.left).slice(0, Math.max(0, room)));
  return apps.filter((a) => chosen.has(a));
}

/** "Shield up" that runs, in ms. */
export type FocusSpan = { startedAt: number; endsAt: number };

export type Bar = { left: string; until: string; share: number; endsAt: number };

/** The bar while everything is closed for a while: how long it still takes, and until when. Null: the four times to tap. */
export function barOf(state: WidgetState | null, span: FocusSpan | null, now: number): Bar | null {
  const quiet = state && allClosed(state, new Date(now));
  const running =
    span && span.endsAt > now
      ? { from: span.startedAt, to: span.endsAt, until: tr('Closed until {time}', { time: formatClock(new Date(span.endsAt)) }) }
      : quiet
        ? { from: nextWindow(quiet.plan, new Date(now))!.start.getTime(), to: quiet.until, until: tr('{plan} until {time}', { plan: quiet.plan.label, time: formatClock(new Date(quiet.until)) }) }
        : null;
  if (!running) return null;
  // Rounded up: "1 min left" until it is really over.
  const minutes = Math.ceil((running.to - now) / 60_000);
  return {
    left: tr('{time} left', { time: minutes < 60 ? tr('{m} min', { m: minutes }) : formatDuration(minutes) }),
    until: running.until,
    share: Math.min(1, (running.to - now) / Math.max(1, running.to - running.from)),
    endsAt: running.to,
  };
}
