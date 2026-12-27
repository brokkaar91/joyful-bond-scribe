import { tr, trCount } from '@/i18n';

import { NO_TURNS, dealDay, isLate, morningAfter, turnsLeft, type Deal } from './deal';
import { nextWindow } from './deepPause';
import { formatClock, formatDuration } from './format';
import { quietOf, type Closings, type Plan, type Quiet, type Skips } from './plan';

/**
 * What the all-in-one widget says (Geoff, 2026-12-24: "Alles in één"): how
 * often each app is still okay today, all of them together in the shield, and
 * a bar while they are closed for a while. Pure, so it is tested without a phone.
 */

/** Kept on the phone, so the widget can draw while ScreenLimit is closed. */
export type WidgetState = {
  /** The day `used` is about. It starts at 06:00 (./deal). */
  day: string;
  apps: { pkg: string; label: string; deal: Deal; used: number; /** "Done for today", in ms. */ doneUntil?: number; /** A turn runs, until then, in ms. */ until?: number }[];
  plans: Plan[];
  skips: Skips;
};

/**
 * The colors of the shield (src/deal/words.ts): violet for turns, green for the
 * time that runs, as next to the phone's clock, and blue for closed for a while.
 * Gray: used up, or closed until tomorrow.
 */
export type Tone = 'turns' | 'runs' | 'closed' | 'out';

export type AppLeft = {
  pkg: string;
  label: string;
  /** Turns agreed for a day; 0 without a maximum. */
  of: number;
  left: number;
  share: number;
  tone: Tone;
  /** Under its icon, and next to its name. */
  short: string;
  long: string;
};

export type TurnsView = {
  /** In the order of the app: what they used most first. */
  apps: AppLeft[];
  share: number;
  tone: Tone;
  /** All of them together: "6 times" "left today", or "Closed" "until 07:00". */
  total: string;
  unit: string;
  /** Every app is closed until tomorrow. */
  shut: boolean;
  /** The last running turn ends here: until then the widget changes every minute. */
  runsUntil: number | null;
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
export function turnsView(state: WidgetState, now = new Date()): TurnsView | null {
  if (state.apps.length === 0) return null;
  // Kept from another day: every turn is back.
  const same = state.day === dealDay(now);
  // The bar below says it when a set time closes them all: here it is about what they keep.
  const bar = allClosed(state, now) !== null;
  /** Closed until tomorrow; Infinity for an app that never opens, 0 when it is not. */
  const overUntil = ({ deal, doneUntil = 0 }: WidgetState['apps'][number]): number =>
    deal.times === 0 ? Infinity : Math.max(isLate(deal, now) ? morningAfter(now).getTime() : 0, doneUntil > now.getTime() ? doneUntil : 0);
  const over = state.apps.map((a) => overUntil(a));
  /** The same, or closed by a set time for now; null when it is open. */
  const until = state.apps.map((a, i) => Math.max(over[i]!, bar ? 0 : (quietOf(a.pkg, closingsOf(state), now)?.until ?? 0)) || null);
  /** The end of the turn that runs in it, 0 without one. A closed hour goes first. */
  const runs = state.apps.map((a, i) => (until[i] === null && !bar && (a.until ?? 0) > now.getTime() ? a.until! : 0));
  const rows = state.apps.map(({ pkg, label, deal, used }, i): AppLeft => {
    const closed = until[i] !== null;
    const left = turnsLeft(deal, { ...NO_TURNS, used: same ? used : 0 });
    if (runs[i]! > 0) {
      const minutes = tr('{m} min', { m: Math.ceil((runs[i]! - now.getTime()) / 60_000) });
      return { pkg, label, short: minutes, long: tr('{time} left', { time: minutes }), of: deal.times ?? 0, left: left ?? 0, share: Math.min(1, (runs[i]! - now.getTime()) / (deal.minutes * 60_000)), tone: 'runs' };
    }
    const long = closed ? tr('closed') : left === null ? tr('no maximum') : left === 0 ? tr('Used up') : trCount(left, '{n} time left', '{n} times left');
    const short = closed ? tr('closed') : left === null ? '∞' : left === 0 ? tr('up') : tr('{n}×', { n: left });
    return {
      pkg, label, short, long,
      of: deal.times ?? 0,
      // A set time ends: what is left stays left (turnsToday in ./deal).
      left: over[i]! > 0 ? 0 : (left ?? 0),
      share: closed ? 0 : left === null ? 1 : left / (deal.times ?? 1),
      tone: closed || left === 0 ? 'out' : 'turns',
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
    share: free ? 1 : of === 0 ? 0 : left / of,
    tone: free || left > 0 ? 'turns' : 'out',
    shut,
    runsUntil: Math.max(...runs) || null,
    // The night, say: everything is closed, whatever is left.
    ...(shut
      ? { total: tr('Closed'), unit: Number.isFinite(opens) ? tr('until {time}', { time: formatClock(new Date(opens)) }) : '' }
      : { total: free ? tr('no maximum') : trCount(left, '{n} time', '{n} times'), unit: tr('left today') }),
  };
}

/**
 * The apps there is room for: one with a turn that runs, then the ones that run
 * out first, and the used-up ones only when there is room left. They keep their
 * own order, so an app doesn't change places during the day.
 */
export function mostUrgent(apps: AppLeft[], room: number): AppLeft[] {
  if (apps.length <= room) return apps;
  const chosen = new Set(
    [...apps].sort((a, b) => Number(b.tone === 'runs') - Number(a.tone === 'runs') || Number(a.left === 0) - Number(b.left === 0) || a.left - b.left).slice(0, Math.max(0, room)),
  );
  return apps.filter((a) => chosen.has(a));
}

/** "Quiet time" that runs, in ms. */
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
