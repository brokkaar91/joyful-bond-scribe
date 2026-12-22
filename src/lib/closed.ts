import { atHour, endOfDay } from './day';

/**
 * When an app is closed (the trial, docs/PROEF.md §2), next to the blocks that
 * already exist. Three new reasons, all set by the user, and all with the same
 * way out as a block: "Open anyway", ten minutes. Pure, so it is tested.
 */
export type ClosedWhy =
  /** A Focus, or a moment (App block) that runs now. */
  | 'focus'
  | 'moment'
  /** Closed for good: the left end of the slider. */
  | 'closed'
  /** Its minutes for today are used, and the user wants it closed then. */
  | 'time-up'
  /** "Not today anymore", until 06:00. */
  | 'not-today';

/** `until` null: it does not open by itself. */
export type Closed = { why: ClosedWhy; until: number | null; label?: string };

/** What the user set, per app. */
export type ClosedApps = {
  closed: string[];
  /** Closed for the rest of the day once the minutes are used (Premium). */
  whenUp: string[];
  /** Per app: until when it stays closed after "Not today anymore". */
  notToday: Record<string, number>;
};

export const NOTHING_CLOSED: ClosedApps = { closed: [], whenUp: [], notToday: {} };

/** The hour a new day starts for "Not today anymore". */
export const NEW_DAY_HOUR = 6;

/** Closed until 06:00; pressed after midnight, that same morning. */
export function notTodayUntil(now: Date): number {
  const today = atHour(now, NEW_DAY_HOUR);
  return (today.getTime() > now.getTime() ? today : atHour(now, NEW_DAY_HOUR, 1)).getTime();
}

/**
 * Why this app is closed now, or null when it is not. With more than one reason
 * at a time it is the one that lasts longest, so that "open again at …" is true.
 */
export function closedNow(p: {
  packageName: string;
  now: Date;
  apps: ClosedApps;
  /** The app has minutes of its own, and they are used up. */
  timeUp: boolean;
  entitled: boolean;
  /** The Focus or moment that covers the app now, if any. */
  block: { kind: 'focus' | 'moment'; until: number; label: string } | null;
}): Closed | null {
  const { packageName, now, apps } = p;
  if (apps.closed.includes(packageName)) return { why: 'closed', until: null };
  const reasons: (Closed & { until: number })[] = [];
  if (p.block) reasons.push({ why: p.block.kind, until: p.block.until, label: p.block.label });
  const rest = apps.notToday[packageName] ?? 0;
  if (rest > now.getTime()) reasons.push({ why: 'not-today', until: rest });
  if (p.timeUp && p.entitled && apps.whenUp.includes(packageName)) {
    reasons.push({ why: 'time-up', until: endOfDay(now).getTime() });
  }
  return reasons.sort((a, b) => b.until - a.until)[0] ?? null;
}

/** Without the "Not today" that is over, and without apps that are no longer chosen. */
export function tidyClosed(apps: ClosedApps, chosen: Iterable<string>, now: number): ClosedApps {
  const keep = new Set(chosen);
  return {
    closed: apps.closed.filter((p) => keep.has(p)),
    whenUp: apps.whenUp.filter((p) => keep.has(p)),
    notToday: Object.fromEntries(Object.entries(apps.notToday).filter(([p, until]) => keep.has(p) && until > now)),
  };
}
