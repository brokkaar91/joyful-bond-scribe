import { FEATURES } from '@/config/features';
import { tr } from '@/i18n';

import { addDays, calendarDaysBetween, dayKey, startOfDay } from './day';
import { weekdayName } from './format';
import type { DayUsage } from './usage';

/**
 * The 7-day challenge: a week of winning time back, measured against the week
 * before ScreenLimit. When it starts from the paywall it runs alongside the
 * free trial, and the honest reminder two days before the first payment is
 * part of it (docs/DECISIONS.md, 2026-09-24). It can also be started again
 * later, for free, without any purchase.
 */

export const CHALLENGE_DAYS = 7;
const DAY_MS = 24 * 60 * 60 * 1000;
/** The reminder comes this long before the trial turns into a payment. */
export const TRIAL_REMINDER_MS = 2 * DAY_MS;

export type Challenge = {
  startedAt: number;
  /** When the week, and a free trial with it, ends. */
  endsAt: number;
  withTrial: boolean;
  /** The apps it counts: the ones being paused when it started. */
  packages: string[];
  /** Minutes a day in those apps in the week before ScreenLimit. */
  baselineDaily: number;
  /** The result screen has been seen, so Today stops showing the card. */
  resultSeen: boolean;
};

export function startChallenge(params: {
  now: Date;
  packages: string[];
  baselineDaily: number;
  /** The trial's real end from the store, when there is a trial. */
  trialEndsAt?: number | null;
}): Challenge {
  const start = params.now.getTime();
  return {
    startedAt: start,
    endsAt: params.trialEndsAt ?? addDays(params.now, CHALLENGE_DAYS).getTime(),
    withTrial: params.trialEndsAt != null,
    packages: [...new Set(params.packages)],
    baselineDaily: Math.max(0, Math.round(params.baselineDaily)),
    resultSeen: false,
  };
}

/** Day 0 is the day it started, day 7 the last one. */
export function challengeDay(c: Challenge, now: Date): number {
  const days = calendarDaysBetween(new Date(c.startedAt), now);
  return Math.min(CHALLENGE_DAYS, Math.max(0, days));
}

export function isChallengeOver(c: Challenge, now: Date): boolean {
  return challengeDay(c, now) >= CHALLENGE_DAYS || now.getTime() >= c.endsAt;
}

export type ChallengeResult = {
  /** Complete days counted so far (the start day itself is partial and left out). */
  daysMeasured: number;
  /** Minutes won back against the week before, never shown as negative. */
  minutesBack: number;
  /** Days that stayed under the "before" average. */
  daysUnder: number;
  /** Average minutes a day in the counted apps during the challenge. */
  averageDaily: number;
};

/**
 * What the challenge has won back so far. Only complete days after the start
 * day count, up to day 7. A day over the "before" is simply not a day under;
 * the total never goes below zero, because a bad day is not a debt.
 */
export function challengeResult(c: Challenge, days: DayUsage[]): ChallengeResult {
  const first = dayKey(addDays(startOfDay(new Date(c.startedAt)), 1));
  const last = dayKey(addDays(startOfDay(new Date(c.startedAt)), CHALLENGE_DAYS));
  // A day without any phone use is a day without data (a trimmed log, the
  // phone off), not a day of the full "before" won back; see timeBack().
  const counted = days.filter((d) => d.key >= first && d.key <= last && d.total > 0);
  let net = 0;
  let under = 0;
  let total = 0;
  for (const d of counted) {
    const used = c.packages.reduce((sum, p) => sum + (d.perPackage[p] ?? 0), 0);
    total += used;
    net += c.baselineDaily - used;
    if (used < c.baselineDaily) under++;
  }
  return {
    daysMeasured: counted.length,
    minutesBack: Math.max(0, Math.round(net)),
    daysUnder: under,
    averageDaily: counted.length ? Math.round(total / counted.length) : 0,
  };
}

export type ChallengeMomentId = 'day1' | 'day3' | 'reminder' | 'result';

export type ChallengeMoment = { id: ChallengeMomentId; at: Date; title: string; body: string };

function at(day: Date, hour: number): Date {
  return new Date(day.getFullYear(), day.getMonth(), day.getDate(), hour, 0, 0, 0);
}

/**
 * The notifications of the week, all local. The reminder before a trial ends
 * says the price and the date plainly: nobody should be surprised by a charge.
 * Moments already in the past are left out.
 */
export function challengeMoments(c: Challenge, now: Date, yearlyPrice: string): ChallengeMoment[] {
  const start = startOfDay(new Date(c.startedAt));
  const end = new Date(c.endsAt);
  const moments: ChallengeMoment[] = [
    {
      id: 'day1',
      at: at(addDays(start, 1), 20),
      title: tr('Day 1 of your challenge'),
      body: tr('How did today go? Your first numbers are in ScreenLimit.'),
    },
    {
      id: 'day3',
      at: at(addDays(start, 3), 19),
      title: tr('Halfway there'),
      body: tr('Three days in. See how this week compares with the week before.'),
    },
  ];
  if (c.withTrial) {
    moments.push({
      id: 'reminder',
      at: new Date(c.endsAt - TRIAL_REMINDER_MS),
      title: tr('Your free week ends in 2 days'),
      body: tr(
        'On {day} Premium continues at {price} a year. Don’t want that? Cancel in Google Play before then and you pay nothing.',
        { day: weekdayName(end.getDay()), price: yearlyPrice },
      ),
    });
  }
  moments.push({
    id: 'result',
    at: at(addDays(start, CHALLENGE_DAYS), 10),
    title: tr('Your 7-day challenge is done'),
    body: tr('See how much time you won back this week.'),
  });
  return moments.filter((m) => m.at.getTime() > now.getTime()).sort((a, b) => a.at.getTime() - b.at.getTime());
}

/**
 * What the Premium diamond on Today says (Geoff, 2026-09-29: design PD3):
 * "7 days free" to someone on the free version, the challenge day while the
 * challenge runs, and nothing extra once Premium is theirs.
 */
export type DiamondState = { kind: 'try' } | { kind: 'challenge'; day: number } | { kind: 'premium' };

export function diamondState(entitled: boolean, challenge: Challenge | null, now: Date): DiamondState {
  if (challenge && !isChallengeOver(challenge, now)) return { kind: 'challenge', day: shownDay(challenge, now) };
  return entitled ? { kind: 'premium' } : { kind: 'try' };
}

/**
 * C3 (Geoff, 2026-10-03): seven days, seven unlocks. Everything is on from the
 * start; each day the challenge puts one Premium feature forward, with a short
 * how-to, and day 7 is the report.
 */
export type ChallengeUnlock = 'strict' | 'feed' | 'websites' | 'doomscroll' | 'timeBack' | 'apps' | 'schedules' | 'focus';

/**
 * The six days, given what this build ships. A module that is off never gets
 * a day (it would be a button to nowhere): v1 puts Doomscroll limit and Time
 * back in the place of Feed filter and Websites (docs/DECISIONS.md, 2026-10-11).
 */
export function challengeUnlocks(on: { feed: boolean; websites: boolean }): ChallengeUnlock[] {
  return ['strict', on.feed ? 'feed' : 'doomscroll', on.websites ? 'websites' : 'timeBack', 'apps', 'schedules', 'focus'];
}

export const CHALLENGE_UNLOCKS: ChallengeUnlock[] = challengeUnlocks(FEATURES);

/** The day shown to people: 1 on the day it starts, 7 on the last. */
export function shownDay(c: Challenge, now: Date): number {
  return Math.min(CHALLENGE_DAYS, challengeDay(c, now) + 1);
}

/** What a day of the challenge puts forward: a feature on days 1–6, the report on day 7. */
export function unlockForDay(day: number): ChallengeUnlock | 'report' {
  if (day >= CHALLENGE_DAYS) return 'report';
  return CHALLENGE_UNLOCKS[Math.max(1, day) - 1]!;
}
