import { addDays, dayKey, startOfDay, startOfWeek } from './day';

/**
 * Detox Together (docs/DECISIONS.md, 2026-10-12): a league of 2–6 friends who
 * each cut down towards their OWN goal. The rules, as pure functions over day
 * keys ("YYYY-MM-DD", local time). Everything the group sees is worked out
 * from one thing per person per day: kept or bent. Minutes, apps and times
 * never leave the phone, so nothing here ever takes them from a friend.
 *
 * Not part of v1: behind DETOX_TOGETHER_ENABLED (src/config/features.ts).
 * Separate from the 7-day challenge, the trial and Premium.
 */

/* ------------------------------------------------------------------ model */

/** A finished day, as the person's own phone judged it against their own goal. */
export type DayResult = 'kept' | 'bent';

/** What the group sees for a person on a day. Never "failed": over the goal is "bent". */
export type Dot = DayResult | 'running' | 'resting';

/** Badges are few, and only ever earned, never lost. */
export type BadgeId = 'first-kept' | 'seven-of-seven' | 'group-day' | 'group-three' | 'night-owl' | 'comeback';

/**
 * One person in a league. `team` is unused for now; it is there so "team
 * against team" can come later without changing what is stored.
 */
export type DetoxMember = {
  id: string;
  name: string;
  /** The day they joined this league. Their first detox day is the day after. */
  joinedDay: string;
  /** Day 1 of each detox round they started, oldest first. */
  rounds: string[];
  /** Finished days, judged on their own phone. A day without an entry has no data. */
  results: Record<string, DayResult>;
  /** Badges only their own phone can know (night owl), sent as earned. */
  deviceBadges?: BadgeId[];
  why?: string;
  team?: string;
};

/**
 * A league. `kind` is "detox" today; "pause-together" can be added later
 * as its own kind without touching this one.
 */
export type DetoxLeague = {
  kind: 'detox';
  code: string;
  name: string;
  members: DetoxMember[];
  /** This week's wager, if the group made one. Text only: never money. */
  wager?: Wager | null;
};

export const LEAGUE_MIN = 2;
export const LEAGUE_MAX = 6;
export const DETOX_DAYS = 7;
export const MIN_AGE = 16;
/** No data on this many finished days in a row, and a person is "resting". */
export const RESTING_AFTER_DAYS = 2;
/** Gone after this many days without any sign of life (also enforced on the server). */
export const STALE_AFTER_DAYS = 30;

/* ------------------------------------------------------------------ day keys */

function fromKey(key: string): Date {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(y!, m! - 1, d!, 12, 0, 0, 0);
}

/** The day key `n` calendar days after `key` (negative for before). */
export function shiftDay(key: string, n: number): string {
  return dayKey(addDays(fromKey(key), n));
}

/** Calendar days from `from` to `to` (positive when `to` is later). */
export function daysBetween(from: string, to: string): number {
  return Math.round((startOfDay(fromKey(to)).getTime() - startOfDay(fromKey(from)).getTime()) / 86_400_000);
}

/* ------------------------------------------------------------------ 2. the goal */

/**
 * Cut down, don't stop: the usual day (average of the 7 complete days before
 * joining, from Android's log) minus an hour, or minus half an hour when the
 * usual day is under two hours.
 */
export function detoxGoal(usualDaily: number): number {
  const cut = usualDaily < 120 ? 30 : 60;
  return Math.max(0, Math.round(usualDaily - cut));
}

/** A goal the person sets themselves: anything from 0 up to, never above, their usual day. */
export function clampGoal(wanted: number, usualDaily: number): number {
  return Math.min(Math.max(0, Math.round(usualDaily)), Math.max(0, Math.round(wanted)));
}

/** Kept when the day stayed at or under the goal; otherwise bent. */
export function judgeDay(minutes: number, goal: number): DayResult {
  return minutes <= goal ? 'kept' : 'bent';
}

/* ------------------------------------------------------------------ 1. the days */

/** Day 1 of a detox started on `day`: the first full day after it. */
export function firstDetoxDay(day: string): string {
  return shiftDay(day, 1);
}

export type DetoxPhase = { kind: 'waiting' } | { kind: 'day'; n: number } | { kind: 'keeping' };

/** "starts tomorrow", "day 3 of 7", or "keeping it" after day 7. */
export function detoxPhase(member: Pick<DetoxMember, 'rounds'>, today: string): DetoxPhase {
  const start = member.rounds[member.rounds.length - 1];
  if (!start) return { kind: 'waiting' };
  const n = daysBetween(start, today) + 1;
  if (n < 1) return { kind: 'waiting' };
  if (n > DETOX_DAYS) return { kind: 'keeping' };
  return { kind: 'day', n };
}

/** A new detox round: always possible, from tomorrow. */
export function startRound(member: DetoxMember, today: string): DetoxMember {
  const next = firstDetoxDay(today);
  const current = member.rounds[member.rounds.length - 1];
  // Asking twice on the same day changes nothing.
  if (current && daysBetween(today, current) >= 1) return member;
  return { ...member, rounds: [...member.rounds, next] };
}

/** The first day that counts for this person in the league. */
function firstDay(member: DetoxMember): string {
  return firstDetoxDay(member.joinedDay);
}

/* ------------------------------------------------------------------ 3. dots */

/** Resting: no data on the last two finished days that already counted for them. */
export function isResting(member: DetoxMember, today: string): boolean {
  for (let i = 1; i <= RESTING_AFTER_DAYS; i++) {
    const day = shiftDay(today, -i);
    if (daysBetween(firstDay(member), day) < 0) return false;
    if (member.results[day]) return false;
  }
  return true;
}

/** The dot for a person on a day, or null for a day that is not theirs yet (or still to come). */
export function dotFor(member: DetoxMember, day: string, today: string): Dot | null {
  if (daysBetween(firstDay(member), day) < 0) return null;
  const ahead = daysBetween(today, day);
  if (ahead > 0) return null;
  if (ahead === 0) return isResting(member, today) ? 'resting' : 'running';
  return member.results[day] ?? 'resting';
}

/* ------------------------------------------------------------------ 4. the game */

/** Monday of the week `day` falls in. The league's week runs Monday to Sunday. */
export function weekStartOf(day: string): string {
  return dayKey(startOfWeek(fromKey(day)));
}

/** The seven days of the week that starts on `monday`. */
export function weekDays(monday: string): string[] {
  return Array.from({ length: 7 }, (_, i) => shiftDay(monday, i));
}

/**
 * A group day: everyone with data that day kept it, and at least two did.
 * Whoever was resting (no data) neither spoils nor shares it.
 */
export function isGroupDay(members: DetoxMember[], day: string): boolean {
  const there = members.filter((m) => daysBetween(firstDay(m), day) >= 0 && m.results[day]);
  return there.length >= LEAGUE_MIN && there.every((m) => m.results[day] === 'kept');
}

export type Score = { id: string; name: string; points: number; kept: number; groupBonus: number };

/**
 * Points for one week, counting only finished days before `today`: 1 per day
 * kept, and +1 for everyone who kept it on a group day.
 */
export function weekScores(members: DetoxMember[], monday: string, today: string): Score[] {
  const days = weekDays(monday).filter((d) => daysBetween(d, today) > 0);
  const groupDays = new Set(days.filter((d) => isGroupDay(members, d)));
  return members.map((m) => {
    let kept = 0;
    let groupBonus = 0;
    for (const d of days) {
      if (m.results[d] !== 'kept' || daysBetween(firstDay(m), d) < 0) continue;
      kept += 1;
      if (groupDays.has(d)) groupBonus += 1;
    }
    return { id: m.id, name: m.name, points: kept + groupBonus, kept, groupBonus };
  });
}

/** Most points first; equal points share a place, listed by name. */
export function ranking(scores: Score[]): (Score & { place: number })[] {
  const sorted = [...scores].sort((a, b) => b.points - a.points || a.name.localeCompare(b.name));
  return sorted.map((s) => ({ ...s, place: 1 + sorted.filter((o) => o.points > s.points).length }));
}

/** The week's winners: everyone on the most points. Nobody wins a week without a point. */
export function weekWinners(scores: Score[]): string[] {
  const top = Math.max(0, ...scores.map((s) => s.points));
  return top === 0 ? [] : scores.filter((s) => s.points === top).map((s) => s.id);
}

/**
 * The week whose finale is shown: on a Monday, the week that just ended
 * (Sunday evening is the finale, Monday morning the overview and a fresh
 * start); null on other days.
 */
export function finaleWeek(today: string): string | null {
  return weekStartOf(today) === today ? shiftDay(today, -7) : null;
}

/** The crown stays with the last week's winners until a later week has winners of its own. */
export function crownHolders(members: DetoxMember[], today: string, weeksBack = 12): string[] {
  let monday = shiftDay(weekStartOf(today), -7);
  for (let i = 0; i < weeksBack; i++) {
    const winners = weekWinners(weekScores(members, monday, shiftDay(monday, 7)));
    if (winners.length > 0) return winners;
    monday = shiftDay(monday, -7);
  }
  return [];
}

/**
 * Days kept in a row, up to yesterday. One joker a week (Monday–Sunday)
 * protects the streak on a bent day: it doesn't add a day, it doesn't break
 * it. A day with no data at all ends the streak.
 */
export function streak(member: DetoxMember, today: string): { days: number; jokerDays: string[] } {
  let days = 0;
  const jokerDays: string[] = [];
  const used = new Set<string>();
  for (let d = firstDay(member); daysBetween(d, today) > 0; d = shiftDay(d, 1)) {
    const r = member.results[d];
    if (r === 'kept') days += 1;
    else if (r === 'bent' && !used.has(weekStartOf(d))) {
      used.add(weekStartOf(d));
      jokerDays.push(d);
    } else days = 0;
  }
  return { days, jokerDays };
}

/** Group days in a row, up to yesterday. */
export function groupStreak(members: DetoxMember[], today: string): number {
  let n = 0;
  for (let d = shiftDay(today, -1); isGroupDay(members, d); d = shiftDay(d, -1)) n += 1;
  return n;
}

/** Seven nights in a row with nothing opened after the evening block (worked out on the phone). */
export function nightOwlTamed(nights: Record<string, boolean>, today: string): boolean {
  for (let i = 1; i <= 7; i++) if (nights[shiftDay(today, -i)] !== true) return false;
  return true;
}

/** The badges a person has earned, in the order they are shown. */
export function badges(member: DetoxMember, members: DetoxMember[], today: string): BadgeId[] {
  const past: string[] = [];
  for (let d = firstDay(member); daysBetween(d, today) > 0; d = shiftDay(d, 1)) past.push(d);
  const kept = (d: string) => member.results[d] === 'kept';
  const groupKept = past.filter((d) => kept(d) && isGroupDay(members, d));
  const out: BadgeId[] = [];
  if (past.some(kept)) out.push('first-kept');
  if (member.rounds.some((start) => Array.from({ length: DETOX_DAYS }, (_, i) => shiftDay(start, i)).every((d) => daysBetween(d, today) > 0 && kept(d)))) {
    out.push('seven-of-seven');
  }
  if (groupKept.length > 0) out.push('group-day');
  if (groupKept.some((d) => groupKept.includes(shiftDay(d, 1)) && groupKept.includes(shiftDay(d, 2)))) out.push('group-three');
  if (member.deviceBadges?.includes('night-owl')) out.push('night-owl');
  if (past.some((d, i) => i > 0 && kept(d) && member.results[past[i - 1]!] === 'bent')) out.push('comeback');
  return out;
}

/** A detox round's result: days kept out of the seven (finished ones only). */
export function roundResult(member: DetoxMember, roundStart: string, today: string): { kept: number; finished: number } {
  const days = Array.from({ length: DETOX_DAYS }, (_, i) => shiftDay(roundStart, i)).filter((d) => daysBetween(d, today) > 0);
  return { kept: days.filter((d) => member.results[d] === 'kept').length, finished: days.length };
}

/**
 * "Keep going at this level": each chosen app's timer becomes what it took
 * on average during the detox, rounded to 5 minutes (at least 5), and never
 * higher than the timer it already had. Worked out on the phone.
 */
export function timersAtLevel(chosen: string[], perDay: Record<string, number>[], existing: Record<string, number>): Record<string, number> {
  const out: Record<string, number> = { ...existing };
  if (perDay.length === 0) return out;
  for (const pkg of chosen) {
    const avg = perDay.reduce((sum, d) => sum + (d[pkg] ?? 0), 0) / perDay.length;
    const level = Math.max(5, Math.round(avg / 5) * 5);
    out[pkg] = existing[pkg] !== undefined ? Math.min(existing[pkg]!, level) : level;
  }
  return out;
}

/* ------------------------------------------------------------------ the wager */

/**
 * What the group agreed, in words: who it is for, and what they do
 * ("Last place" + "buys the coffee"). Never money, never a payment.
 */
export type Wager = { place: 'first' | 'last'; does: string };

export const WAGER_MAX_LENGTH = 60;

/** Who the wager falls on at the finale (everyone tied for that place), or nobody without points. */
export function wagerOutcome(wager: Wager, scores: Score[]): { ids: string[]; does: string } | null {
  if (scores.length < LEAGUE_MIN || scores.every((s) => s.points === 0)) return null;
  const pick = wager.place === 'first' ? Math.max(...scores.map((s) => s.points)) : Math.min(...scores.map((s) => s.points));
  return { ids: scores.filter((s) => s.points === pick).map((s) => s.id), does: wager.does.trim().slice(0, WAGER_MAX_LENGTH) };
}

/* ------------------------------------------------------------------ friendly lines */

/** The friends (not you) who are keeping it up: not resting, and their last finished day kept. */
export function keepingItUp(members: DetoxMember[], meId: string, today: string): string[] {
  const yesterday = shiftDay(today, -1);
  return members
    .filter((m) => m.id !== meId && !isResting(m, today) && m.results[yesterday] === 'kept')
    .map((m) => m.name);
}

/**
 * The morning line about yesterday: how many of those with data kept it, and
 * the longest streak of at least 3 days, if anyone has one.
 */
export function yesterdaySummary(
  members: DetoxMember[],
  today: string,
): { kept: number; of: number; best: { name: string; days: number } | null } {
  const yesterday = shiftDay(today, -1);
  const there = members.filter((m) => m.results[yesterday]);
  const kept = there.filter((m) => m.results[yesterday] === 'kept').length;
  const best = members
    .map((m) => ({ name: m.name, days: streak(m, today).days }))
    .filter((s) => s.days >= 3)
    .sort((a, b) => b.days - a.days || a.name.localeCompare(b.name))[0];
  return { kept, of: there.length, best: best ?? null };
}

/** The morning note goes out between these hours, never later: no league news in the evening. */
export const MORNING_FROM_HOUR = 6;
export const MORNING_UNTIL_HOUR = 12;
/** From this hour the note goes out even if not every friend's phone has reported yesterday yet. */
export const MORNING_WAIT_UNTIL_HOUR = 10;

/**
 * Whether the morning note about yesterday should go out now: once a day,
 * only in the morning, and only with something to say. It waits until every
 * active friend's yesterday is in, or until 10:00 at the latest.
 */
export function morningNoteDue(now: Date, lastSent: string | null, members: DetoxMember[]): boolean {
  const hour = now.getHours();
  if (hour < MORNING_FROM_HOUR || hour >= MORNING_UNTIL_HOUR) return false;
  const today = dayKey(now);
  if (lastSent === today) return false;
  const yesterday = shiftDay(today, -1);
  const expected = members.filter((m) => dotFor(m, yesterday, today) !== null && !isResting(m, today));
  if (!expected.some((m) => m.results[yesterday])) return false;
  return hour >= MORNING_WAIT_UNTIL_HOUR || expected.every((m) => m.results[yesterday]);
}

/* ------------------------------------------------------------------ joining */

const LEAGUE_CODE = /^[A-HJKMNP-Z2-9]{8}$/;

/** A league code as the server makes it (8 characters, nothing that reads like 0/O or 1/I/L). */
export function isLeagueCode(code: unknown): code is string {
  return typeof code === 'string' && LEAGUE_CODE.test(code);
}

/** The league code in Google Play's install referrer ("league=<code>"), or null. */
export function leagueFromReferrer(referrer: string | null | undefined): string | null {
  if (!referrer) return null;
  for (const part of referrer.split('&')) {
    const [key, value] = part.split('=');
    if (key === 'league' && value && isLeagueCode(decodeURIComponent(value))) return decodeURIComponent(value);
  }
  return null;
}

/** Detox Together is for 16 and over. */
export function oldEnough(age: number): boolean {
  return Number.isFinite(age) && age >= MIN_AGE;
}

/** Room for one more? */
export function hasRoom(league: Pick<DetoxLeague, 'members'>): boolean {
  return league.members.length < LEAGUE_MAX;
}

/** The day after which a person with no sign of life is removed (as is an empty league). */
export function isStale(lastSeenDay: string, today: string): boolean {
  return daysBetween(lastSeenDay, today) >= STALE_AFTER_DAYS;
}
