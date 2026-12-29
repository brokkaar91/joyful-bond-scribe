import { tr, trCount } from '@/i18n';

import { addDays, dayKey } from './day';
import { isSessionActive, nextWindow, type DeepPauseSchedule, type DeepPauseSession } from './deepPause';
import { isDoneForToday } from './doneForToday';
import { formatClock, weekdayName, weekdayShort } from './format';

/**
 * Set times (Geoff, 2026-12-25; docs/AFSPRAAK.md): hours at which apps are
 * closed, however many minutes are left. "Study: from 9:00 to 12:00 on weekdays
 * all my apps stay closed." It is a sentence of its own next to the agreement
 * per app, and what used to be an App block. Pure, so it is tested.
 */
export type Plan = DeepPauseSchedule;

/** In `packages`: every app with an agreement, also one chosen later. */
export const ALL_APPS = '*';

/** Set times that were ended early: until when each leaves the apps alone. */
export type Skips = Record<string, number>;

/** What can close an app next to its own agreement: "Shield up", "Done for today" and the set times. */
export type Closings = { sessions: DeepPauseSession[]; plans: Plan[]; skips: Skips };
export const NOTHING_CLOSED: Closings = { sessions: [], plans: [], skips: {} };

/** Closed for a while. `plan`: the set time behind it, null for "Shield up". `strict`: it cannot be ended early. */
export type Quiet = { until: number; strict: boolean; plan: Plan | null };

export const closes = (plan: Plan, packageName: string): boolean => plan.packages.includes(ALL_APPS) || plan.packages.includes(packageName);

/** The set time runs now, and was not ended early. */
export function isPlanOn(plan: Plan, skips: Skips, now: Date): boolean {
  return (skips[plan.id] ?? 0) <= now.getTime() && nextWindow(plan, now)?.active === true;
}

function quiets({ sessions, plans, skips }: Closings, now: Date, covers: (packages: string[]) => boolean): Quiet[] {
  return [
    ...sessions.filter((s) => !isDoneForToday(s) && covers(s.packages) && isSessionActive(s, now)).map((s) => ({ until: s.endsAt, strict: s.unbreakable, plan: null })),
    ...plans.filter((p) => covers(p.packages) && isPlanOn(p, skips, now)).map((p) => ({ until: nextWindow(p, now)!.end.getTime(), strict: p.unbreakable, plan: p })),
  ];
}

/** With more than one at a time the last to end counts, and one lock locks them all. */
function together(running: Quiet[]): Quiet | null {
  if (running.length === 0) return null;
  const last = running.reduce((a, b) => (b.until > a.until ? b : a));
  return { ...last, strict: running.some((q) => q.strict) };
}

/** What keeps this app closed for a while now, or null. */
export function quietOf(packageName: string, closings: Closings, now: Date): Quiet | null {
  return together(quiets(closings, now, (p) => p.includes(ALL_APPS) || p.includes(packageName)));
}

/** The next time it begins: after the one that runs now, when that was ended early. */
function nextStart(plan: Plan, now: Date): Date | null {
  const win = nextWindow(plan, now);
  return (win?.active ? nextWindow(plan, win.end) : win)?.start ?? null;
}

/** When a set time closes this app next. */
export function closesNext(packageName: string, { plans }: Closings, now: Date): number | null {
  const starts = plans.flatMap((p) => (closes(p, packageName) ? (nextStart(p, now)?.getTime() ?? []) : []));
  return starts.length > 0 ? Math.min(...starts) : null;
}

/** What comes next: "Study", "tomorrow at 09:00". Null when nothing is planned in the coming week. */
export function comingUp(plans: Plan[], now: Date): { plan: Plan; when: string } | null {
  const next = plans
    .flatMap((plan) => {
      const at = nextStart(plan, now);
      return at ? [{ plan, at }] : [];
    })
    .sort((a, b) => a.at.getTime() - b.at.getTime())[0];
  if (!next) return null;
  const time = formatClock(next.at);
  const day = dayKey(next.at);
  const when =
    day === dayKey(now) ? tr('today at {time}', { time }) : day === dayKey(addDays(now, 1)) ? tr('tomorrow at {time}', { time }) : tr('{day} at {time}', { day: weekdayName(next.at.getDay()), time });
  return { plan: next.plan, when };
}

// ------------------------------------------------------------------ writing one

export const WEEKDAYS = [1, 2, 3, 4, 5];
export const WEEKEND = [6, 0];
/** Monday first, as the app's week does. */
export const ALL_DAYS = [1, 2, 3, 4, 5, 6, 0];

const same = (a: number[], b: number[]) => a.length === b.length && a.every((d) => b.includes(d));

/** The days as they stand in the sentence: "on weekdays", "every day", "on Mon, Wed and Fri". */
export function daysWord(days: number[]): string {
  if (same(days, ALL_DAYS)) return tr('every day');
  if (same(days, WEEKDAYS)) return tr('on weekdays');
  if (same(days, WEEKEND)) return tr('on the weekend');
  const sorted = ALL_DAYS.filter((d) => days.includes(d));
  if (sorted.length === 0) return tr('on no day');
  if (sorted.length === 1) return tr('on {day}', { day: weekdayName(sorted[0]!) });
  return tr('on {days}', { days: listed(sorted.map(weekdayShort)) });
}

/** "a, b and c". */
export function listed(names: string[]): string {
  if (names.length < 2) return names.join('');
  return tr('{names} and {last}', { names: names.slice(0, -1).join(', '), last: names[names.length - 1]! });
}

/** The names of the apps it really closes. "All my apps" is one app for someone with one, as on the free version. */
export const closedNames = (plan: Pick<Plan, 'packages'>, labels: Record<string, string>): string[] =>
  plan.packages.includes(ALL_APPS) ? Object.values(labels) : plan.packages.flatMap((p) => labels[p] ?? []);

/** The apps as they stand in the sentence. `labels`: the ones that are really closed, by package. */
export function appsWord(plan: Pick<Plan, 'packages'>, labels: Record<string, string>): string {
  const names = closedNames(plan, labels);
  if (plan.packages.includes(ALL_APPS) && names.length !== 1) return tr('all my apps');
  if (names.length === 0) return tr('no apps');
  return names.length <= 2 ? listed(names) : trCount(names.length, '{n} app', '{n} apps');
}

/** What still misses before it can be kept; null when it is fine. */
export function planProblem(p: Pick<Plan, 'days' | 'fromHour' | 'toHour' | 'packages'>): string | null {
  if (p.fromHour === p.toHour) return tr('It starts and ends at the same time.');
  if (p.days.length === 0) return tr('Choose at least one day.');
  if (p.packages.length === 0) return tr('Choose at least one app.');
  return null;
}

export type PlanIdea = Pick<Plan, 'label' | 'days' | 'fromHour' | 'toHour'>;

/** The first idea that is not a set time yet, to start a new one with. */
export function freshIdea(plans: Pick<Plan, 'label'>[]): PlanIdea {
  const ideas = planIdeas();
  return ideas.find((idea) => !plans.some((p) => p.label === idea.label)) ?? ideas[0]!;
}

/** To start from: one tap and the sentence is there. */
export function planIdeas(): PlanIdea[] {
  return [
    { label: tr('Study'), days: WEEKDAYS, fromHour: 9, toHour: 12 },
    { label: tr('Exams'), days: ALL_DAYS, fromHour: 9, toHour: 17 },
    { label: tr('Work'), days: WEEKDAYS, fromHour: 9, toHour: 17 },
    { label: tr('School'), days: WEEKDAYS, fromHour: 8.5, toHour: 15.5 },
    { label: tr('Dinner'), days: ALL_DAYS, fromHour: 18, toHour: 19 },
    { label: tr('Morning'), days: ALL_DAYS, fromHour: 7, toHour: 9 },
    { label: tr('Sunday'), days: [0], fromHour: 10, toHour: 18 },
  ];
}

/** A block from the version with separate limits that is really the evening: that is a word of each app's own sentence now. */
export function isEvening(plan: Pick<Plan, 'fromHour' | 'toHour'>): boolean {
  return (plan.fromHour >= 20 || plan.fromHour < 3) && plan.toHour >= 4 && plan.toHour <= 11;
}
