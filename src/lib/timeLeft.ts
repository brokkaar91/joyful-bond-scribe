import { BUDGET_WARN_RATIO } from '@/config/constants';
import { tr, trCount } from '@/i18n';

import { NO_TURNS, dealDay, isLate, morningAfter, turnsLeft, type Deal } from './deal';
import { formatClock, formatDuration } from './format';

/**
 * The numbers on the all-in-one widget (Geoff, 2026-12-24: "Alles in één"):
 * how much of its App limit each app has left today, all of them together in
 * the shield, and the Focus that runs. Pure, so it is tested without a phone.
 */

/** An app the widget counts: really paused now, with a limit. `closedUntil`: "Done for today" (doneForToday.ts), in ms. */
export type LimitedApp = { pkg: string; label: string; limit: number; closedUntil?: number };

export type Limits = {
  apps: LimitedApp[];
  /** One limit for all these apps together (from before App limits existed); 0 when each has its own. */
  total: number;
};

/** What the widget draws from. Kept on the phone, so it can draw while ScreenLimit is closed. */
export type LeftState = Limits & {
  /** The day `used` is about ("2026-12-24"). */
  day: string;
  /** Minutes today per app. */
  used: Record<string, number>;
  /** What was left at the end of the day before; null when that day doesn't count. */
  kept: number | null;
  /** With one agreement per app the widget counts turns, not minutes. */
  turns?: Turns;
};

/** The agreements and what was used of them on `day` (which starts at 06:00, src/lib/deal.ts). */
export type Turns = { day: string; apps: { pkg: string; label: string; deal: Deal; used: number; closedUntil?: number }[] };

/** Green, amber for the last bit (the same 80% as the heads-up), gray when it is used up. Turns are violet, like the shield that asks for them. */
export type Tone = 'ok' | 'low' | 'out' | 'turns';

export type AppLeft = LimitedApp & {
  left: number;
  share: number;
  tone: Tone;
  /** Turns: under its ring, and next to its name. */
  words?: { short: string; long: string };
};

export type TimeLeft = {
  /** In the order the person put them in; none with one limit for all apps. */
  apps: AppLeft[];
  left: number;
  share: number;
  tone: Tone;
  /** Kept yesterday, until one of the apps is opened today. */
  kept: number | null;
  /** Turns: all of them together, in words; and what stands under it when that is not "left today". */
  total?: string;
  unit?: string;
};

/** Whole minutes: never 0 while there is still a bit, so "0m" always means used up. */
function minutesLeft(used: number, limit: number): number {
  return used >= limit ? 0 : Math.max(1, Math.round(limit - used));
}

function toneFor(left: number, limit: number): Tone {
  if (left <= 0) return 'out';
  return limit - left >= limit * BUDGET_WARN_RATIO ? 'low' : 'ok';
}

const sumUsed = (apps: LimitedApp[], used: Record<string, number>) => apps.reduce((sum, a) => sum + (used[a.pkg] ?? 0), 0);

/** What is left today, or null when no app has a limit. An app that is done for today has nothing left. */
export function timeLeft(state: LeftState, now = Date.now()): TimeLeft | null {
  if (state.turns) return turnsView(state.turns, new Date(now));
  const kept = state.kept !== null && sumUsed(state.apps, state.used) < 1 ? state.kept : null;
  if (state.total > 0) {
    if (state.apps.length === 0) return null;
    const left = minutesLeft(sumUsed(state.apps, state.used), state.total);
    return { apps: [], left, share: left / state.total, tone: toneFor(left, state.total), kept };
  }
  const apps = state.apps
    .filter((a) => a.limit > 0)
    .map((a) => {
      const left = (a.closedUntil ?? 0) > now ? 0 : minutesLeft(state.used[a.pkg] ?? 0, a.limit);
      return { ...a, left, share: left / a.limit, tone: toneFor(left, a.limit) };
    });
  if (apps.length === 0) return null;
  const limit = apps.reduce((sum, a) => sum + a.limit, 0);
  // The apps' own rounded minutes added up, so the total is what you see.
  const left = apps.reduce((sum, a) => sum + a.left, 0);
  return { apps, left, share: left / limit, tone: toneFor(left, limit), kept };
}

/** The same for turns: per app what is left of its agreement, and all of them in the shield. */
function turnsView({ day, apps }: Turns, now: Date): TimeLeft | null {
  if (apps.length === 0) return null;
  // Kept from another day: every turn is back.
  const same = day === dealDay(now);
  const rows = apps.map(({ pkg, label, deal, used, closedUntil = 0 }): AppLeft => {
    const left = turnsLeft(deal, { ...NO_TURNS, used: same ? used : 0 });
    const closed = deal.times === 0 || closedUntil > now.getTime() || isLate(deal, now);
    const long = closed ? tr('closed') : left === null ? tr('no maximum') : left === 0 ? tr('Used up') : trCount(left, '{n} time left', '{n} times left');
    const short = closed ? tr('closed') : left === null ? '∞' : left === 0 ? tr('up') : tr('{n}×', { n: left });
    const over = closed ? 0 : (left ?? 0);
    return { pkg, label, limit: deal.times ?? 0, left: over, share: closed ? 0 : left === null ? 1 : left / (deal.times ?? 1), tone: closed || left === 0 ? 'out' : 'turns', words: { short, long } };
  });
  const limit = rows.reduce((sum, a) => sum + a.limit, 0);
  const left = rows.reduce((sum, a) => sum + a.left, 0);
  // Only apps without a maximum: there is nothing to add up, so the shield stays full.
  const free = limit === 0 && rows.some((a) => a.tone === 'turns');
  // The night: everything is closed, whatever is left.
  const night = apps.every((a) => isLate(a.deal, now));
  return {
    apps: rows,
    left,
    share: free ? 1 : limit === 0 ? 0 : left / limit,
    tone: free || left > 0 ? 'turns' : 'out',
    kept: null,
    ...(night
      ? { total: tr('Closed'), unit: tr('until {time}', { time: formatClock(morningAfter(now)) }) }
      : { total: free ? tr('no maximum') : trCount(left, '{n} time', '{n} times') }),
  };
}

/**
 * The state after reading the phone's log. On a new day, what was kept the
 * day before is worked out once, with the limits as they were then; not
 * without a reading of that day, or after a day the widget knows nothing of.
 */
export function nextState(
  before: LeftState | null,
  now: Limits & { day: string; yesterday: string; used: Record<string, number>; usedYesterday: Record<string, number> | null },
): LeftState {
  const { yesterday, usedYesterday, ...rest } = now;
  if (before?.day === now.day) return { ...rest, kept: before.kept };
  const counts = before?.day === yesterday && usedYesterday !== null;
  // Closed or not, what wasn't used was kept.
  const left = counts ? timeLeft({ ...before, used: usedYesterday, kept: null }, Infinity) : null;
  return { ...rest, kept: left && left.left > 0 ? left.left : null };
}

/**
 * The apps there is room for: the ones that run out first, and the used-up
 * ones only when there is room left. They keep their own order, so a ring
 * doesn't change places during the day.
 */
export function mostUrgent(apps: AppLeft[], room: number): AppLeft[] {
  if (apps.length <= room) return apps;
  const chosen = new Set(
    [...apps].sort((a, b) => Number(a.left === 0) - Number(b.left === 0) || a.left - b.left).slice(0, Math.max(0, room)),
  );
  return apps.filter((a) => chosen.has(a));
}

/** Time under a ring, short enough for its width: "4m", and from an hour "1h 05". */
export function shortTime(min: number): string {
  if (min < 60) return formatDuration(min);
  return tr('{h}h {mm}', { h: Math.floor(min / 60), mm: String(min % 60).padStart(2, '0') });
}

/** A Focus that runs, in ms. */
export type FocusSpan = { startedAt: number; endsAt: number };

/** The green bar while a Focus runs: how long it still takes, and until when. `deals`: there it is "Quiet time". */
export function focusLeft(span: FocusSpan | null, now: number, deals = false) {
  if (!span || span.endsAt <= now) return null;
  // Rounded up: "1 min left" until it is really over.
  const minutes = Math.ceil((span.endsAt - now) / 60_000);
  return {
    left: tr('{time} left', { time: minutes < 60 ? tr('{m} min', { m: minutes }) : formatDuration(minutes) }),
    until: deals ? tr('Closed until {time}', { time: formatClock(new Date(span.endsAt)) }) : tr('Focus until {time}', { time: formatClock(new Date(span.endsAt)) }),
    share: Math.min(1, (span.endsAt - now) / Math.max(1, span.endsAt - span.startedAt)),
  };
}

/** The ring of an app: what is left, from the top, clockwise. `r` is its radius around (c, c). */
export function ringPath(share: number, c: number, r: number): string {
  // A full circle can't be one arc: stop just before the start.
  const angle = Math.min(0.9999, Math.max(0, share)) * 2 * Math.PI;
  const x = c + r * Math.sin(angle);
  const y = c - r * Math.cos(angle);
  return `M${c} ${c - r}A${r} ${r} 0 ${angle > Math.PI ? 1 : 0} 1 ${x.toFixed(2)} ${y.toFixed(2)}`;
}
