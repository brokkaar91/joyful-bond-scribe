import { tr } from '@/i18n';

import { TIMER_MIN_MIN, TIMER_STEP_MIN, type AppTimers } from './appTimers';
import { dayKey, inTimeWindow, startOfDay } from './day';
import type { DeepPauseSchedule } from './deepPause';

/**
 * The pact with yourself (Geoff, 2026-10-05: PA1 + PA2 + PA3). One sentence
 * in the person's own words, and only promises the app can measure honestly:
 * minutes in the chosen apps (Android's own log) and whether those apps stayed
 * closed in the evening (opening them through a pause in that window). Pure,
 * so the sentence, the settings it makes and every day's verdict are tested.
 */
export type PactReason = 'sleep' | 'focus' | 'people' | 'calm';

export type Pact = {
  /** The apps the pact is about. */
  apps: string[];
  /** Minutes a day for all of them together. */
  dailyLimitMin: number;
  /** From this hour the apps stay closed (0 = midnight); null when the pact has no evening part. */
  closedFrom: number | null;
  /** Until this hour the next morning. */
  closedUntil: number;
  reason: PactReason;
  signedAt: number;
};

export const PACT_ID = 'pact';
export const PACT_LIMIT_STOPS = [15, 30, 45, 60, 75, 90, 105, 120, 150, 180, 210, 240] as const;
export const PACT_CLOSE_HOURS = [20, 21, 22, 23, 0] as const;
export const PACT_REASONS: PactReason[] = ['sleep', 'focus', 'people', 'calm'];
const MORNING = 7;

/** A first pact from what the person uses now: about two thirds of it, in steps of 15 minutes. */
export function defaultPact(apps: string[], usualPerApp: Record<string, number>, now: number): Pact {
  const usual = apps.reduce((sum, p) => sum + (usualPerApp[p] ?? 0), 0);
  const target = usual > 0 ? usual * 0.66 : 60;
  return {
    apps,
    dailyLimitMin: nearestStop(target),
    closedFrom: 23,
    closedUntil: MORNING,
    reason: 'sleep',
    signedAt: now,
  };
}

function nearestStop(minutes: number): number {
  return PACT_LIMIT_STOPS.reduce((best, s) => (Math.abs(s - minutes) < Math.abs(best - minutes) ? s : best), PACT_LIMIT_STOPS[0]);
}

/** "Instagram", "Instagram and TikTok", "Instagram, TikTok and YouTube", "Instagram, TikTok and 2 more". */
export function appsPhrase(labels: string[]): string {
  if (labels.length === 0) return tr('my apps');
  if (labels.length === 1) return labels[0]!;
  if (labels.length <= 3) return tr('{list} and {last}', { list: labels.slice(0, -1).join(', '), last: labels[labels.length - 1]! });
  return tr('{list} and {n} more', { list: labels.slice(0, 2).join(', '), n: labels.length - 2 });
}

export function limitPhrase(min: number): string {
  if (min < 60) return tr('{n} minutes', { n: min });
  if (min === 60) return tr('1 hour');
  const h = Math.floor(min / 60);
  const m = min % 60;
  return m === 0 ? tr('{n} hours', { n: h }) : tr('{h} h {m} min', { h, m });
}

export function hourPhrase(hour: number): string {
  return `${String(hour % 24).padStart(2, '0')}:00`;
}

export function reasonPhrase(reason: PactReason): string {
  switch (reason) {
    case 'focus': return tr('focus on what matters');
    case 'people': return tr('be there for the people around me');
    case 'calm': return tr('feel calmer');
    default: return tr('sleep better');
  }
}

/** Which part of the sentence a piece is, so the editor can make it tappable. */
export type PactPart = 'apps' | 'limit' | 'time' | 'reason';
export type PactPiece = { text: string; part?: PactPart };

/**
 * The sentence in pieces. The template is one translated string, so word order
 * follows the language; the placeholders become the tappable parts.
 */
export function pactPieces(pact: Pact, appLabels: string[]): PactPiece[] {
  const template = pact.closedFrom === null
    ? tr('From today, I keep {apps} under {limit} a day, so I can {reason}.')
    : tr('From today, I keep {apps} under {limit} a day, and they stay closed after {time}, so I can {reason}.');
  const values: Record<PactPart, string> = {
    apps: appsPhrase(appLabels),
    limit: limitPhrase(pact.dailyLimitMin),
    time: pact.closedFrom === null ? '' : hourPhrase(pact.closedFrom),
    reason: reasonPhrase(pact.reason),
  };
  const pieces: PactPiece[] = [];
  const re = /\{(apps|limit|time|reason)\}/g;
  let last = 0;
  for (const m of template.matchAll(re)) {
    if (m.index! > last) pieces.push({ text: template.slice(last, m.index) });
    const part = m[1] as PactPart;
    pieces.push({ text: values[part], part });
    last = m.index! + m[0].length;
  }
  if (last < template.length) pieces.push({ text: template.slice(last) });
  return pieces;
}

export function pactSentence(pact: Pact, appLabels: string[]): string {
  return pactPieces(pact, appLabels).map((p) => p.text).join('');
}

/** The short version for the pause: "Closed after 23:00, so I can sleep better." */
export function pactPromise(pact: Pact): string {
  return pact.closedFrom === null
    ? tr('Under {limit} a day, so I can {reason}.', { limit: limitPhrase(pact.dailyLimitMin), reason: reasonPhrase(pact.reason) })
    : tr('Closed after {time}, so I can {reason}.', { time: hourPhrase(pact.closedFrom), reason: reasonPhrase(pact.reason) });
}

/**
 * The app timers that add up to the pact's limit: shared out by how much each
 * app is used now, in 5-minute steps, at least 5 minutes each, never more in
 * total than the limit.
 */
export function pactTimers(pact: Pact, usualPerApp: Record<string, number>): AppTimers {
  const apps = pact.apps;
  if (apps.length === 0) return {};
  const weights = apps.map((p) => Math.max(1, usualPerApp[p] ?? 0));
  const total = weights.reduce((a, b) => a + b, 0);
  const timers: AppTimers = {};
  apps.forEach((p, i) => {
    const share = (pact.dailyLimitMin * weights[i]!) / total;
    timers[p] = Math.max(TIMER_MIN_MIN, Math.floor(share / TIMER_STEP_MIN) * TIMER_STEP_MIN);
  });
  // The minimum of 5 minutes each can push the sum over a small limit: take it back from the largest.
  let over = Object.values(timers).reduce((a, b) => a + b, 0) - Math.max(pact.dailyLimitMin, apps.length * TIMER_MIN_MIN);
  while (over > 0) {
    const biggest = apps.reduce((a, b) => (timers[b]! > timers[a]! ? b : a));
    if (timers[biggest]! <= TIMER_MIN_MIN) break;
    timers[biggest] = timers[biggest]! - TIMER_STEP_MIN;
    over -= TIMER_STEP_MIN;
  }
  return timers;
}

/** The evening block the pact makes, every day; null when the pact has no evening part. */
export function pactSchedule(pact: Pact): DeepPauseSchedule | null {
  if (pact.closedFrom === null) return null;
  return {
    id: PACT_ID,
    label: tr('My pact'),
    days: [0, 1, 2, 3, 4, 5, 6],
    fromHour: pact.closedFrom,
    toHour: pact.closedUntil,
    packages: [...pact.apps],
    unbreakable: false,
    enabled: true,
  };
}

/** Whether `at` falls in the pact's closed window. */
export function inPactWindow(pact: Pact, at: Date): boolean {
  if (pact.closedFrom === null) return false;
  return inTimeWindow(at, pact.closedFrom, pact.closedUntil);
}

/**
 * The day an evening belongs to: an opening at 01:00 is part of the evening
 * before, so it counts against that day's pact, not the next one.
 */
export function pactDayOf(at: Date, pact: Pact): string {
  const morningPart = pact.closedFrom !== null && at.getHours() < pact.closedUntil && (pact.closedFrom === 0 || pact.closedFrom > pact.closedUntil);
  const d = new Date(at);
  if (morningPart) d.setDate(d.getDate() - 1);
  return dayKey(d);
}

export type PactDay = {
  key: string;
  /** Minutes in the pact's apps that day; null when Android had no log for it. */
  minutes: number | null;
  /** Times a pact app was opened anyway in the closed window that belongs to this day. */
  openedLate: number;
};

export type PactVerdict = {
  limitKept: boolean | null;
  closedKept: boolean | null;
  /** kept: every part held; bent: a part did not; open: the day is still running or not measured. */
  state: 'kept' | 'bent' | 'open';
};

export function judgeDay(pact: Pact, day: PactDay, finished: boolean): PactVerdict {
  const limitKept = day.minutes === null ? null : day.minutes <= pact.dailyLimitMin;
  const closedKept = pact.closedFrom === null ? null : day.openedLate === 0;
  if (limitKept === false || closedKept === false) return { limitKept, closedKept, state: 'bent' };
  if (!finished || limitKept === null) return { limitKept, closedKept, state: 'open' };
  return { limitKept, closedKept, state: 'kept' };
}

/** The last seven days up to `now`, oldest first, from the day the pact was signed. */
export function pactWeek(pact: Pact, now: Date): { key: string; date: Date; signed: boolean; today: boolean }[] {
  const today = startOfDay(now);
  const signedDay = startOfDay(new Date(pact.signedAt)).getTime();
  return Array.from({ length: 7 }, (_, i) => {
    const d = new Date(today);
    d.setDate(today.getDate() - (6 - i));
    return { key: dayKey(d), date: d, signed: d.getTime() >= signedDay, today: i === 6 };
  });
}

/** True when `next` asks less of the person than `current`: that change starts tomorrow. */
export function isLighter(current: Pact, next: Pact): boolean {
  if (next.dailyLimitMin > current.dailyLimitMin) return true;
  if (current.closedFrom !== null && next.closedFrom === null) return true;
  if (current.closedFrom !== null && next.closedFrom !== null && closeOrder(next.closedFrom) > closeOrder(current.closedFrom)) return true;
  if (next.closedUntil < current.closedUntil) return true;
  return current.apps.some((p) => !next.apps.includes(p));
}

/** 20 < 21 < 22 < 23 < 0 (midnight is the latest). */
function closeOrder(hour: number): number {
  return hour === 0 ? 24 : hour;
}
