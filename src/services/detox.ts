import { Platform } from 'react-native';
import * as Application from 'expo-application';
import Purchases from 'react-native-purchases';

import { DETOX_TOGETHER_ENABLED } from '@/config/features';
import { WEBSITE } from '@/config/contact';
import { getSetting, setSetting } from '@/db/repositories';
import { dayKey } from '@/lib/day';
import {
  daysBetween,
  detoxGoal,
  firstDetoxDay,
  judgeDay,
  leagueFromReferrer,
  shiftDay,
  type DayResult,
  type DetoxLeague,
  type DetoxMember,
  type Wager,
} from '@/lib/detox';
import { isAnonymousAppUser } from '@/lib/invites';
import { averageDaily } from '@/lib/usage';
import { billingAvailable } from '@/services/billing';
import * as systemUsage from '@/services/usage';
import { usePermissions } from '@/store/permissions';

/**
 * Detox Together (docs/DECISIONS.md, 2026-10-12) talks to getscreenlimit.com
 * (website/functions/api/detox.js). What goes there: the phone's anonymous
 * RevenueCat id (turned into a per-league id on the server, never stored),
 * the name the person chose, the optional "why", and per finished day "kept"
 * or "bent". Never minutes, apps or times: the day is judged here, against
 * the person's own goal, and only the verdict is sent.
 *
 * Nothing in this file runs while DETOX_TOGETHER_ENABLED is false.
 */

/** The view of a league the server returns. */
export type LeagueView = DetoxLeague & {
  link: string;
  you: string;
  waves: { from: string; day: string }[];
  /** Last week's wager, for Monday's finale. */
  lastWager?: Wager | null;
};

/** What this phone keeps about its own detox. Stays on the phone. */
export type MyDetox = {
  code: string;
  /** The usual day before joining, in minutes: only ever on this phone. */
  usualDaily: number;
  goal: number;
  joinedDay: string;
};

const MINE = 'detoxMine';
const CACHE = 'detoxLeague';
const REPORTED = 'detoxReported';
const REFERRER = 'detoxReferrerRead';
const PENDING = 'detoxPendingCode';
/** A finished day can be sent up to two weeks late, as the server allows. */
const REPORT_WINDOW = 14;

export type DetoxError = 'off' | 'unreachable' | 'too-young' | 'invalid-name' | 'full' | 'no-league' | 'no-money' | 'not-a-member' | 'error';
type Answer<T> = { ok: true; value: T } | { ok: false; error: DetoxError };

async function appUser(): Promise<string | null> {
  if (!DETOX_TOGETHER_ENABLED || !billingAvailable()) return null;
  try {
    const id = await Purchases.getAppUserID();
    return isAnonymousAppUser(id) ? id : null;
  } catch {
    return null;
  }
}

async function post<T>(path: string, body: object, send: typeof fetch): Promise<Answer<T>> {
  const user = await appUser();
  if (!user) return { ok: false, error: 'off' };
  try {
    const response = await send(`${WEBSITE}/api/detox/${path}`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', accept: 'application/json' },
      body: JSON.stringify({ ...body, user, day: dayKey(new Date()) }),
    });
    const json = (await response.json().catch(() => null)) as (T & { ok?: boolean; error?: string }) | null;
    if (!json) return { ok: false, error: 'unreachable' };
    if (!json.ok) return { ok: false, error: (json.error as DetoxError) ?? 'error' };
    return { ok: true, value: json };
  } catch {
    return { ok: false, error: 'unreachable' };
  }
}

/** This phone's own detox, if it is in a league. */
export function myDetox(): Promise<MyDetox | null> {
  return getSetting<MyDetox | null>(MINE, null);
}

/** The league as last seen, for when the phone is offline. */
export function cachedLeague(): Promise<LeagueView | null> {
  return getSetting<LeagueView | null>(CACHE, null);
}

/** The usual day: the average of the 7 complete days before now, from Android's own log. */
export async function usualDaily(): Promise<number> {
  return averageDaily(await systemUsage.completeDays(7)).minutes;
}

async function remember(league: LeagueView, usual: number, goal: number): Promise<LeagueView> {
  const me = league.members.find((m) => m.id === league.you);
  const mine: MyDetox = { code: league.code, usualDaily: usual, goal, joinedDay: me?.joinedDay ?? dayKey(new Date()) };
  await setSetting(MINE, mine);
  await setSetting(CACHE, league);
  await setSetting(PENDING, null);
  return league;
}

/** Before joining: the league's name, who started it, and whether there is room. */
export async function previewLeague(code: string, send: typeof fetch = fetch): Promise<{ name: string; by: string | null; full: boolean } | null> {
  if (!DETOX_TOGETHER_ENABLED) return null;
  try {
    const r = await send(`${WEBSITE}/api/detox/preview`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', accept: 'application/json' },
      body: JSON.stringify({ code }),
    });
    const json = (await r.json().catch(() => null)) as { ok?: boolean; name?: string; by?: string | null; full?: boolean } | null;
    return json?.ok && json.name ? { name: json.name, by: json.by ?? null, full: !!json.full } : null;
  } catch {
    return null;
  }
}

/** Start a league; the starter is its first member. */
export async function createLeague(
  input: { leagueName: string; name: string; age: number; why?: string; goal?: number },
  send: typeof fetch = fetch,
): Promise<Answer<LeagueView>> {
  const usual = await usualDaily();
  const r = await post<{ league: LeagueView }>('create', { name: input.leagueName, me: { name: input.name, age: input.age, why: input.why } }, send);
  if (!r.ok) return r;
  return { ok: true, value: await remember(r.value.league, usual, input.goal ?? detoxGoal(usual)) };
}

/** Join a friend's league with its code. */
export async function joinLeague(
  input: { code: string; name: string; age: number; why?: string; goal?: number },
  send: typeof fetch = fetch,
): Promise<Answer<LeagueView>> {
  const usual = await usualDaily();
  const r = await post<{ league: LeagueView }>('join', { code: input.code, me: { name: input.name, age: input.age, why: input.why } }, send);
  if (!r.ok) return r;
  return { ok: true, value: await remember(r.value.league, usual, input.goal ?? detoxGoal(usual)) };
}

/** Change the goal; it never goes above the usual day (src/lib/detox.ts clampGoal does the sum). */
export async function setGoal(goal: number): Promise<void> {
  const mine = await myDetox();
  if (mine) await setSetting(MINE, { ...mine, goal });
}

/** The league as it is now; the cached one when the server cannot be reached. */
export async function fetchLeague(send: typeof fetch = fetch): Promise<LeagueView | null> {
  const mine = await myDetox();
  if (!mine) return null;
  const r = await post<{ league: LeagueView }>('league', { code: mine.code }, send);
  if (r.ok) {
    await setSetting(CACHE, r.value.league);
    return r.value.league;
  }
  // Left on another phone, or forgotten after 30 quiet days: not in it any more.
  if (r.error === 'not-a-member') {
    await forget();
    return null;
  }
  return cachedLeague();
}

/**
 * Judge every finished day not sent yet (up to two weeks back, from day 1)
 * against the goal, and send only the verdict. Without usage access there is
 * nothing honest to judge, so nothing is sent: the group then sees "resting".
 */
export async function reportFinishedDays(send: typeof fetch = fetch, now = new Date()): Promise<number> {
  const mine = await myDetox();
  if (!mine) return 0;
  await usePermissions.getState().refresh();
  if (!usePermissions.getState().usageStats) return 0;
  const today = dayKey(now);
  const reported = new Set(await getSetting<string[]>(REPORTED, []));
  const first = firstDetoxDay(mine.joinedDay);
  const days = await systemUsage.completeDays(REPORT_WINDOW, now);
  let sent = 0;
  for (const day of days) {
    if (reported.has(day.key) || daysBetween(first, day.key) < 0 || daysBetween(day.key, today) < 1) continue;
    const result: DayResult = judgeDay(day.total, mine.goal);
    const r = await post<object>('day', { code: mine.code, date: day.key, result }, send);
    if (!r.ok) break;
    reported.add(day.key);
    sent += 1;
  }
  // Only the last few weeks need remembering.
  const keep = [...reported].filter((d) => daysBetween(d, today) <= REPORT_WINDOW + 7);
  await setSetting(REPORTED, keep);
  return sent;
}

/** One tap of encouragement for a friend. */
export async function wave(to: string, send: typeof fetch = fetch): Promise<boolean> {
  const mine = await myDetox();
  return !!mine && (await post<object>('wave', { code: mine.code, to }, send)).ok;
}

/** This week's wager, in words (empty clears it). Never money: the server refuses it too. */
export async function setWager(wager: Wager | null, send: typeof fetch = fetch): Promise<Answer<object>> {
  const mine = await myDetox();
  if (!mine) return { ok: false, error: 'not-a-member' };
  return post<object>('wager', { code: mine.code, place: wager?.place ?? 'last', does: wager?.does ?? '' }, send);
}

/** A new detox round from tomorrow, measured against a fresh usual day. */
export async function newRound(send: typeof fetch = fetch): Promise<Answer<LeagueView>> {
  const mine = await myDetox();
  if (!mine) return { ok: false, error: 'not-a-member' };
  const r = await post<{ league: LeagueView }>('round', { code: mine.code }, send);
  if (!r.ok) return r;
  await setSetting(CACHE, r.value.league);
  return { ok: true, value: r.value.league };
}

async function forget(): Promise<void> {
  await setSetting(MINE, null);
  await setSetting(CACHE, null);
  await setSetting(REPORTED, []);
}

/** Leave quietly: the server deletes you at once and tells nobody. */
export async function leaveLeague(send: typeof fetch = fetch): Promise<void> {
  const mine = await myDetox();
  if (mine) await post<object>('leave', { code: mine.code }, send);
  await forget();
}

/**
 * Once, on the first start: did this phone install ScreenLimit from a league
 * link? Then the app opens in "Join <name>'s league".
 */
export async function pendingLeagueCode(): Promise<string | null> {
  if (!DETOX_TOGETHER_ENABLED) return null;
  if (Platform.OS === 'android' && !(await getSetting<boolean>(REFERRER, false))) {
    try {
      const code = leagueFromReferrer(await Application.getInstallReferrerAsync());
      if (code) await setSetting(PENDING, code);
      await setSetting(REFERRER, true);
    } catch {
      // Google Play could not be asked now; try again next start.
    }
  }
  return getSetting<string | null>(PENDING, null);
}

/** The member that is this phone, in a league view. */
export function meIn(league: LeagueView): DetoxMember | undefined {
  return league.members.find((m) => m.id === league.you);
}

/** Yesterday's day key, for the morning line. */
export function yesterdayKey(now = new Date()): string {
  return shiftDay(dayKey(now), -1);
}
