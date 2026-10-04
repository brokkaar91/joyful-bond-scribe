import type { DeepPauseSchedule, DeepPauseSession } from './deepPause';
import type { HardBlockRule, HardBlockRuleVersion } from './hardBlock';

/**
 * When ScreenLimit is not running (Android closed it), the native side decides
 * on its own whether opening an app should bring ScreenLimit forward. It may
 * only do that while something is really switched on for that app *now*:
 * a chosen app with its pause on, a block inside its hours, a running Focus,
 * a strict rule. Otherwise ScreenLimit popped up for nothing, which looked like
 * a block that ignored its switch (Geoff, 2026-10-04).
 *
 * The rules travel to the native side as short strings; the native side
 * (ForegroundBus.kt) reads and checks them exactly like `wakeRuleActive` here.
 */
export type WakeRule =
  | { pkg: string; kind: 'always' }
  | { pkg: string; kind: 'between'; from: number; until: number }
  /** Local days (0 = Sunday, the day the window starts) and minutes since midnight. */
  | { pkg: string; kind: 'window'; days: number[]; fromMin: number; toMin: number };

export function encodeWakeRule(r: WakeRule): string {
  switch (r.kind) {
    case 'always':
      return r.pkg;
    case 'between':
      return `${r.pkg}|u|${r.from}|${r.until}`;
    case 'window':
      return `${r.pkg}|w|${r.days.join(',')}|${r.fromMin}|${r.toMin}`;
  }
}

/** The same check as the native side: is this rule in force at `now` (local time)? */
export function wakeRuleActive(r: WakeRule, now: Date): boolean {
  switch (r.kind) {
    case 'always':
      return true;
    case 'between':
      return now.getTime() >= r.from && now.getTime() < r.until;
    case 'window': {
      const minutes = now.getHours() * 60 + now.getMinutes();
      const wraps = r.fromMin > r.toMin;
      // A window through midnight belongs to the day it started on.
      const startedYesterday = wraps && minutes < r.toMin;
      const day = startedYesterday ? (now.getDay() + 6) % 7 : now.getDay();
      if (!r.days.includes(day)) return false;
      return r.fromMin <= r.toMin ? minutes >= r.fromMin && minutes < r.toMin : minutes >= r.fromMin || minutes < r.toMin;
    }
  }
}

const ALL_DAYS = [0, 1, 2, 3, 4, 5, 6];

function versionRules(v: HardBlockRuleVersion): WakeRule[] {
  if (!v.enabled) return [];
  // During a block: the block's own rules already cover it.
  if (v.trigger === 'deep-pause') return [];
  if (v.trigger === 'after-23') {
    const fromMin = Math.round((v.fromHour ?? 23) * 60);
    const toMin = Math.round((v.toHour ?? 7) * 60);
    return v.packages.map((pkg) => ({ pkg, kind: 'window', days: ALL_DAYS, fromMin, toMin }));
  }
  // "Always", and "an hour over the limit" (only JavaScript knows the minutes used).
  return v.packages.map((pkg) => ({ pkg, kind: 'always' }));
}

export function buildWakeRules(input: {
  /** Chosen apps whose kind of pause (Scroll control, Think first) is switched on. */
  pausedOn: Iterable<string>;
  /** Only while Blocks is on. */
  schedules: DeepPauseSchedule[];
  sessions: DeepPauseSession[];
  /** Only while Strict mode is on. */
  rules: HardBlockRule[];
  now: Date;
}): WakeRule[] {
  const out: WakeRule[] = [];
  for (const pkg of input.pausedOn) out.push({ pkg, kind: 'always' });
  for (const s of input.schedules) {
    if (!s.enabled) continue;
    const fromMin = Math.round(s.fromHour * 60);
    const toMin = Math.round(s.toHour * 60);
    for (const pkg of s.packages) out.push({ pkg, kind: 'window', days: [...s.days], fromMin, toMin });
  }
  for (const s of input.sessions) {
    if (s.endsAt <= input.now.getTime()) continue;
    for (const pkg of s.packages) out.push({ pkg, kind: 'between', from: s.startedAt, until: s.endsAt });
  }
  for (const r of input.rules) {
    out.push(...versionRules(r));
    // A version loosened today still holds until midnight.
    if (input.now.getTime() < r.effectiveFrom) {
      for (const v of r.previous ?? []) {
        for (const rule of versionRules(v)) {
          out.push(rule.kind === 'always' ? { pkg: rule.pkg, kind: 'between', from: 0, until: r.effectiveFrom } : rule);
        }
      }
    }
  }
  return out;
}
