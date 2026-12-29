import { addDays, atHour, dayKey, inTimeWindow } from './day';
import { doneUntil } from './doneForToday';
import type { Quiet } from './plan';

/**
 * One agreement for all your apps together (Geoff, 2026-12-28: "1 totaal voor de
 * apps met de mogelijkheid voor aparte limieten"; docs/TURTLE.md): "I use my
 * 3 apps 60 minutes a day together, at most 10 in one go." Those two lines are
 * for everyone. Behind a + are rules to add, each with its own question:
 *
 *   which app?   "TikTok at most 20 of those"      own
 *   when?        "closed from 22:30 to 07:00"      night
 *   how often?   "opened at most 8 times"          times
 *   how strict?  "used up is used up"              lock
 *
 * Only time in an app counts, so stopping early costs nothing. The shield asks
 * with every opening, and again after the minutes in one go. Away for less than
 * a minute is the same visit: looking something up elsewhere brings up nothing.
 * Set times (./plan) go before the sentence. Pure, so it is tested; the watcher
 * does what comes out of it.
 */
export type Deal = {
  /** Minutes a day, all apps together. null: no maximum, the shield still asks every time. */
  day: number | null;
  /** Minutes in one go in an app. Then the shield is back. */
  stretch: number;
  /** The hour they close for the night (22.5 is 22:30; 0 is midnight), until `till`. null: without this rule. */
  from: number | null;
  /** The hour they open again. */
  till: number;
  /** All apps together opened at most this often a day. */
  times: number | null;
  /** Used up is used up. Without it there are five more minutes, after a wait that grows. */
  lock: boolean;
  /** An app's own maximum, within the total. 0: it stays closed. */
  own: Record<string, number>;
};

/** The rules behind the +, in the order of the sentence. */
export type Rule = 'own' | 'night' | 'times' | 'lock';
export const RULES: Rule[] = ['own', 'night', 'times', 'lock'];
export const NIGHT = { from: 22.5, till: 7 } as const;
export const FIRST_TIMES = 8;

/** What the − and + of the minutes a day go through; past the last one there is no maximum. */
export const DAY_STEPS = [5, 10, 15, 20, 25, 30, 40, 50, 60, 75, 90, 120, 150, 180, 240] as const;
export const OWN_STEPS = [0, 5, 10, 15, 20, 25, 30, 40, 50, 60, 75, 90, 120, 150, 180] as const;
export const STRETCHES = [5, 10, 15, 20, 30] as const;
export const LATE_FROM = [20, 21, 21.5, 22, 22.5, 23, 23.5, 0] as const;
export const OPEN_FROM = [6, 6.5, 7, 7.5, 8, 9, 10, 12] as const;
export const TIMES = [3, 4, 5, 6, 8, 10, 12, 15, 20] as const;
export const FIRST_DEAL: Deal = { day: 60, stretch: 10, ...NIGHT, times: null, lock: false, own: {} };

/** This app's own maximum, or null. One that is as much as the total says nothing. */
export function ownMax(deal: Deal, pkg: string): number | null {
  const own = deal.own[pkg];
  return own === undefined || (deal.day !== null && own >= deal.day) ? null : own;
}

/** Whether anything of it can be used up: without a maximum "used up is used up" says nothing. */
export const runsOut = (deal: Deal, apps: readonly string[] = []): boolean => deal.day !== null || deal.times !== null || apps.some((p) => ownMax(deal, p) !== null);

export function hasRule(deal: Deal, rule: Rule, apps: readonly string[] = []): boolean {
  switch (rule) {
    case 'own':
      return apps.some((p) => ownMax(deal, p) !== null);
    case 'night':
      return deal.from !== null;
    case 'times':
      return deal.times !== null;
    case 'lock':
      return deal.lock && runsOut(deal, apps);
  }
}

/** The rule put in, with what it starts with, or taken out. An own maximum has its app: withOwn. */
export function withRule(deal: Deal, rule: Exclude<Rule, 'own'>, on: boolean): Deal {
  switch (rule) {
    case 'night':
      return { ...deal, ...NIGHT, from: on ? NIGHT.from : null };
    case 'times':
      return { ...deal, times: on ? FIRST_TIMES : null };
    case 'lock':
      return { ...deal, lock: on };
  }
}

/** `max` null: this app has no maximum of its own any more. */
export function withOwn(deal: Deal, pkg: string, max: number | null): Deal {
  const { [pkg]: _gone, ...own } = deal.own;
  return { ...deal, own: max === null ? own : { ...own, [pkg]: max } };
}

/** What an own maximum starts with: a third of the total. */
export const firstOwn = (deal: Deal): number => (deal.day === null ? 20 : Math.max(5, [...OWN_STEPS].reverse().find((s) => s <= deal.day! / 3) ?? 5));

const MIN_MS = 60_000;
/** Away from the app for less than this is the same visit. */
export const AWAY_MS = 60_000;
/** With less than this left, opening it is not worth it: it is used up. */
const LITTLE_MS = 30_000;
/** The timer may go off a moment early. */
const NEARLY_MS = 1000;
/** Five more minutes when it is used up, and the wait before them: longer every time that day. */
export const EXTRA_MIN = 5;
export const EXTRA_WAITS_S = [30, 60, 120, 240] as const;
/** One breath in and out: long enough to notice what your thumb was doing. */
export const BREATH_S = 8;

/** A day of the agreement starts here, or midnight would hand out new minutes in bed. */
const DAY_START = 6;
/** A change can be undone this long: a slip of the thumb must not cost a day. */
export const SLIP_MS = 5 * MIN_MS;

// ------------------------------------------------------------------ the day and the night

/** The day that time in an app counts for. */
export function dealDay(now: Date): string {
  return dayKey(now.getTime() < atHour(now, DAY_START).getTime() ? addDays(now, -1) : now);
}

/** When that day began. */
export function dealDayStart(now: Date): Date {
  const today = atHour(now, DAY_START);
  return now.getTime() < today.getTime() ? atHour(now, DAY_START, -1) : today;
}

/** When the minutes are full again. */
export function newDayAt(now: Date): Date {
  return doneUntil(now);
}

export function nextDealDay(now: Date): string {
  return dealDay(new Date(newDayAt(now).getTime() + MIN_MS));
}

/** The next time the clock shows this hour. */
function nextAt(now: Date, hour: number): Date {
  const today = atHour(now, hour);
  return today.getTime() > now.getTime() ? today : atHour(now, hour, 1);
}

/** 23:00 comes before midnight, and midnight before "open late too". */
function eveningOrder(from: number | null): number {
  return from === null ? Infinity : from < 12 ? from + 24 : from;
}

export function isNight(deal: Deal, now: Date): boolean {
  return deal.from !== null && inTimeWindow(now, deal.from, deal.till);
}

/** When they open again, for the night. */
export function opensAt(deal: Deal, now: Date): Date {
  return nextAt(now, deal.till);
}

/** The first moment from now on that the sentence closes them for the night. */
export function closesAt(deal: Deal, now: Date): Date | null {
  return deal.from === null ? null : nextAt(now, deal.from);
}

// ------------------------------------------------------------------ what holds right now

/** One app on one day. The visit that is going on is not in it yet: that is `since` in DealInput. Times in ms. */
export type DealRecord = {
  /** In the app. */
  spent: number;
  /** Of which since they last passed the shield: what counts for "in one go". */
  run: number;
  /** When they left it last, or passed the shield; 0 before that. */
  left: number;
  /** Opened this often. */
  opens: number;
  /** Passed the shield this often: also to go on after the minutes in one go. */
  passed: number;
  /** How often they took more than agreed, and the time that came with it: for the total, and for the app's own maximum. */
  extras: number;
  extra: number;
  extraOwn?: number;
  /** The minutes a day the sentence said that day, all apps together, for looking back. */
  day: number | null;
  /** The emergency open was used for this app. */
  emergency?: boolean;
  /** How often they chose something of their own list instead (./instead), by what that was. */
  did?: Record<string, number>;
  /** How often they stopped at a shield that came while they were in it. That is no opening, so nothing else writes it down. */
  stops?: number;
};
export const NOTHING_YET: DealRecord = { spent: 0, run: 0, left: 0, opens: 0, passed: 0, extras: 0, extra: 0, day: null };

/** The days as they were kept, with nothing missing: one number that is not there would make "NaN" of every other. */
export function wholeLog(kept: DealLog): DealLog {
  const whole = (r: DealRecord): DealRecord => {
    const w = { ...NOTHING_YET, ...r };
    for (const k of ['spent', 'run', 'left', 'opens', 'passed', 'extras', 'extra'] as const) if (!Number.isFinite(w[k])) w[k] = 0;
    return w;
  };
  return Object.fromEntries(Object.entries(kept).map(([day, apps]) => [day, Object.fromEntries(Object.entries(apps).map(([pkg, r]) => [pkg, whole(r)]))]));
}

/** The other apps of the agreement together, that same day. */
export type Others = { spent: number; extra: number; opens: number; extras: number };
export const NO_OTHERS: Others = { spent: 0, extra: 0, opens: 0, extras: 0 };

export function together(records: readonly DealRecord[]): Others {
  return records.reduce<Others>((sum, r) => ({ spent: sum.spent + r.spent, extra: sum.extra + r.extra, opens: sum.opens + r.opens, extras: sum.extras + r.extras }), NO_OTHERS);
}

/** One app, today: everything its shield needs to know. */
export type AppToday = {
  pkg: string;
  deal: Deal;
  record: DealRecord;
  others: Others;
  /** They are in the app, without a shield over it, since then. */
  since: number | null;
};

export type DealInput = AppToday & {
  /** "Shield up" or a set time that runs: closed until then. */
  quiet: Quiet | null;
  /** When a set time closes it next. */
  closesNext: number | null;
  /** "Done for today", from the shield. */
  doneUntil: number | null;
  /** The emergency open. */
  unlockedUntil: number | null;
  now: Date;
};

/** What was used up: the minutes of all apps, this app's own, or how often they may open. */
export type UsedUp = 'day' | 'own' | 'times';

export type DealNow =
  /** No shield before `until`: they are in it, or away for less than a minute. */
  | { kind: 'open'; until: number; why: 'visit' | 'emergency' }
  /** The shield asks. `left`: ms for today, null without a maximum. `more`: they were in it as long as agreed in one go. */
  | { kind: 'ask'; left: number | null; more: boolean }
  /** Used up (`of`), and a little more can be had after this many seconds. */
  | { kind: 'extra'; of: UsedUp; wait: number; more: boolean }
  | { kind: 'closed'; why: 'quiet'; until: number; quiet: Quiet }
  | { kind: 'closed'; why: 'never' | 'done' | 'night' | UsedUp; until: number | null };

/** Used up for today, and it stays closed. */
export const isUsedUp = (state: DealNow): boolean => state.kind === 'closed' && (state.why === 'day' || state.why === 'own' || state.why === 'times');

/**
 * How long the visit that is going on has lasted. The shield is due after the
 * minutes in one go, so it can never be more: a phone that fell asleep without a
 * word, or whose clock was changed, must not use up the day.
 */
function visitMs(deal: Deal, record: DealRecord, since: number | null, now: number): number {
  return since === null ? 0 : Math.min(Math.max(0, now - since), Math.max(0, deal.stretch * MIN_MS - record.run));
}

/** What is left, below zero when the shield came a little late: of the total, and of the app's own maximum. */
function room({ pkg, deal, record, others, since }: AppToday, now: number): { total: number | null; own: number | null } {
  const visit = visitMs(deal, record, since, now);
  const own = ownMax(deal, pkg);
  return {
    total: deal.day === null ? null : deal.day * MIN_MS + record.extra + others.extra - record.spent - others.spent - visit,
    own: own === null ? null : own * MIN_MS + (record.extraOwn ?? 0) - record.spent - visit,
  };
}

/** What can still be used in this app today, null without a maximum. */
export function leftMs(app: AppToday, now: number): number | null {
  const { total, own } = room(app, now);
  const least = Math.min(total ?? Infinity, own ?? Infinity);
  return least === Infinity ? null : Math.max(0, least);
}

/**
 * What the sentence says about opening this app now, or about being in it. The
 * night goes before a visit: closed at 22:30 means closed at 22:30, also halfway
 * through one.
 */
export function dealNow({ quiet, closesNext, doneUntil: done, unlockedUntil, now, ...app }: DealInput): DealNow {
  const { pkg, deal, record, others, since } = app;
  const at = now.getTime();
  if (unlockedUntil !== null && unlockedUntil > at) return { kind: 'open', until: unlockedUntil, why: 'emergency' };
  if (ownMax(deal, pkg) === 0) return { kind: 'closed', why: 'never', until: null };
  if (quiet && quiet.until > at) return { kind: 'closed', why: 'quiet', until: quiet.until, quiet };
  if (done !== null && done > at) return { kind: 'closed', why: 'done', until: done };
  if (isNight(deal, now)) return { kind: 'closed', why: 'night', until: opensAt(deal, now).getTime() };

  const { total, own } = room(app, at);
  const left = leftMs(app, at);
  // The same visit: they are in it, or were a moment ago.
  const visit = since !== null || (record.left > 0 && at - record.left < AWAY_MS);
  const go = deal.stretch * MIN_MS - record.run - visitMs(deal, record, since, at);
  const enough = visit ? NEARLY_MS : LITTLE_MS;
  const used = left !== null && left <= enough;
  if (visit && !used && go > NEARLY_MS) {
    const ends = [at + go, left === null ? Infinity : at + left, closesAt(deal, now)?.getTime() ?? Infinity, closesNext ?? Infinity, since === null ? record.left + AWAY_MS : Infinity];
    return { kind: 'open', until: Math.min(...ends), why: 'visit' };
  }
  // The total before the app's own: then every app is closed. Going on after the minutes in one go is no new opening.
  const of: UsedUp | null = total !== null && total <= enough ? 'day' : own !== null && own <= enough ? 'own' : deal.times !== null && record.opens + others.opens >= deal.times && !visit ? 'times' : null;
  if (of === null) return { kind: 'ask', left, more: visit };
  if (deal.lock) return { kind: 'closed', why: of, until: newDayAt(now).getTime() };
  return { kind: 'extra', of, wait: EXTRA_WAITS_S[Math.min(record.extras + others.extras, EXTRA_WAITS_S.length - 1)]!, more: visit };
}

export type DealMoment = AppToday & { state: DealNow };

/** What can still be used of this app today: nothing when it is closed until tomorrow. A set time ends, so that time stays. */
export function leftToday(moment: DealMoment, now: number): number | null {
  const { state } = moment;
  const over = state.kind === 'closed' && (state.why === 'done' || state.why === 'never' || (state.why === 'night' && state.until !== null && state.until > newDayAt(new Date(now)).getTime()));
  return over ? 0 : leftMs(moment, now);
}

/** All apps together, today. `left` null: without a maximum. In ms. */
export type Together = { spent: number; left: number | null; opens: number; extras: number };

/** What the big number on Today says: the minutes of the agreement, whatever happens to be closed right now. */
export function allToday(deal: Deal, records: readonly DealRecord[], visiting: { record: DealRecord; since: number } | null, now: number): Together {
  const sum = together(records);
  const spent = sum.spent + (visiting ? visitMs(deal, visiting.record, visiting.since, now) : 0);
  return { spent, left: deal.day === null ? null : Math.max(0, deal.day * MIN_MS + sum.extra - spent), opens: sum.opens, extras: sum.extras };
}

/** How long the shield breathes before there is a choice. */
export const breathSeconds = (state: DealNow): number => (state.kind === 'extra' ? state.wait : BREATH_S);

/** They choose the app on its shield. A visit begins, or goes on. */
export function passShield(app: AppToday, state: DealNow & { kind: 'ask' | 'extra' }, now: Date): DealRecord {
  const { deal, record } = app;
  const { total, own } = room({ ...app, since: null }, now.getTime());
  /** Five whole minutes, also when the shield came a little late, and whichever of the two had run out. */
  const topUp = (left: number | null) => (state.kind !== 'extra' || state.of === 'times' || left === null ? 0 : Math.max(0, EXTRA_MIN * MIN_MS - left));
  return {
    ...record,
    run: 0,
    left: now.getTime(),
    opens: record.opens + (state.more ? 0 : 1),
    passed: record.passed + 1,
    extras: record.extras + (state.kind === 'extra' ? 1 : 0),
    extra: record.extra + topUp(total),
    ...(own === null ? {} : { extraOwn: (record.extraOwn ?? 0) + topUp(own) }),
    day: deal.day,
  };
}

/** They leave the app after being in it since then. `ms`: how long, when Android's own log says so. */
export function leaveApp(record: DealRecord, deal: Deal, since: number, at: number, ms = visitMs(deal, record, since, at)): DealRecord {
  return { ...record, spent: record.spent + ms, run: record.run + ms, left: at, day: deal.day };
}

/** They chose what they do instead ("Go for a walk") over the app. */
export function choseInstead(record: DealRecord, instead: string): DealRecord {
  return { ...record, did: { ...record.did, [instead]: (record.did?.[instead] ?? 0) + 1 } };
}

/** The shield came while they were in it, and they stopped. */
export function stopped(record: DealRecord): DealRecord {
  return { ...record, stops: (record.stops ?? 0) + 1 };
}

/** How often they stopped on these days, all apps together. */
export function stopsOn(log: DealLog, days: readonly string[]): number {
  return days.reduce((sum, d) => sum + Object.values(log[d] ?? {}).reduce((s, r) => s + (r.stops ?? 0), 0), 0);
}

// ------------------------------------------------------------------ changing the sentence

export type SavedDeal = {
  deal: Deal;
  /** The first day of the agreement. */
  started: string;
  /** When the sentence was last changed. */
  changedAt: number;
  /** What it said until then: for a few minutes that can be put back. */
  before?: Deal;
  /** A looser sentence, from this day on. */
  next?: { deal: Deal; day: string };
};

/** The sentence that holds on this day. */
export function dealOn(saved: SavedDeal, day: string): Deal {
  return saved.next && day >= saved.next.day ? saved.next.deal : saved.deal;
}

/** One step up or down from here in the minutes a day. Past the last step there is no maximum. */
export function stepDay(day: number | null, up: boolean): number | null {
  const steps: readonly number[] = DAY_STEPS;
  if (day === null) return up ? null : steps[steps.length - 1]!;
  return up ? (steps.find((s) => s > day) ?? null) : ([...steps].reverse().find((s) => s < day) ?? steps[0]!);
}

/** The same through any list, without falling off either end. */
export function stepThrough(steps: readonly number[], at: number, up: boolean): number {
  return up ? (steps.find((s) => s > at) ?? steps[steps.length - 1]!) : ([...steps].reverse().find((s) => s < at) ?? steps[0]!);
}

const most = (n: number | null | undefined): number => n ?? Infinity;

/** Whether `wanted` gives more room than `current` in any of its lines. */
export function isLooser(wanted: Deal, current: Deal): boolean {
  return (
    most(wanted.day) > most(current.day) ||
    wanted.stretch > current.stretch ||
    (current.from !== null && (eveningOrder(wanted.from) > eveningOrder(current.from) || wanted.till < current.till)) ||
    most(wanted.times) > most(current.times) ||
    (current.lock && !wanted.lock) ||
    Object.keys(current.own).some((p) => most(wanted.own[p]) > current.own[p]!)
  );
}

function strictest(a: Deal, b: Deal): Deal {
  const least = (x: number | null, y: number | null) => (most(x) <= most(y) ? x : y);
  const night = a.from === null ? b : b.from === null ? a : { from: eveningOrder(a.from) <= eveningOrder(b.from) ? a.from : b.from, till: Math.max(a.till, b.till) };
  return {
    day: least(a.day, b.day),
    stretch: Math.min(a.stretch, b.stretch),
    from: night.from,
    till: night.till,
    times: least(a.times, b.times),
    lock: a.lock || b.lock,
    own: Object.fromEntries([...new Set([...Object.keys(a.own), ...Object.keys(b.own)])].map((p) => [p, Math.min(most(a.own[p]), most(b.own[p]))])),
  };
}

/** Whether loosening the sentence has to wait: at the weak moment itself it would be no agreement at all. */
export function isHeld(saved: SavedDeal, opened: boolean, now: Date): boolean {
  return opened || isNight(dealOn(saved, dealDay(now)), now);
}

/** The same sentence for the rest of today, and `wanted` from tomorrow: what the question on Sunday agrees on (./checkIn). */
export function fromTomorrow(saved: SavedDeal, wanted: Deal, now: Date): SavedDeal {
  return { deal: dealOn(saved, dealDay(now)), started: saved.started, changedAt: saved.changedAt, next: { deal: wanted, day: nextDealDay(now) } };
}

/**
 * Stricter holds at once. Looser waits until tomorrow once an app was opened
 * today (`opened`), or when they are closed for the night; what is stricter in
 * the same change still counts today. For five minutes a change can be put back.
 */
export function changeDeal(saved: SavedDeal, wanted: Deal, opened: boolean, now: Date): { saved: SavedDeal; waits: boolean } {
  const current = dealOn(saved, dealDay(now));
  const at = now.getTime();
  const { started } = saved;
  if (!isLooser(wanted, current)) return { saved: { deal: wanted, started, changedAt: at, before: current }, waits: false };
  const slip = saved.before && at - saved.changedAt <= SLIP_MS && !isLooser(wanted, saved.before);
  if (slip) return { saved: { deal: wanted, started, changedAt: saved.changedAt, before: saved.before! }, waits: false };
  if (!isHeld(saved, opened, now)) return { saved: { deal: wanted, started, changedAt: at }, waits: false };
  return {
    saved: { deal: strictest(current, wanted), started, changedAt: saved.changedAt, ...(saved.before ? { before: saved.before } : {}), next: { deal: wanted, day: nextDealDay(now) } },
    waits: true,
  };
}

// ------------------------------------------------------------------ a first sentence

const nearest = (steps: readonly number[], n: number): number => steps.reduce((best, s) => (Math.abs(s - n) < Math.abs(best - n) ? s : best), steps[0]!);

/** A time in one go that fits the minutes a day. */
export const stretchFor = (day: number | null): number => (day === null ? 15 : day < 20 ? 5 : day <= 90 ? 10 : day <= 150 ? 15 : 20);

/** The sentence for this many minutes a day. */
export function dealForGoal(goalMin: number, from: number | null = FIRST_DEAL.from): Deal {
  const day = Math.max(10, [...DAY_STEPS].reverse().find((s) => s <= goalMin) ?? 0);
  return { ...FIRST_DEAL, from, day, stretch: stretchFor(day) };
}

/** Half of what they do now in these apps together: less, and still doable. */
export function suggestDeal(minutesADay: number | null | undefined, from?: number | null): Deal {
  return minutesADay && minutesADay > 0 ? dealForGoal(minutesADay / 2, from) : { ...FIRST_DEAL, ...(from === undefined ? {} : { from }) };
}

/** The sentence closest to what someone had with separate limits: the App limits together are the day, the Scroll limit is the time in one go. */
export function dealFromLimits({ limitMin, turnMin, from }: { /** 0: none. */ limitMin: number; /** The Scroll limit. */ turnMin: number; from: number | null }): Deal {
  return { ...FIRST_DEAL, from, day: limitMin > 0 ? nearest(DAY_STEPS, limitMin) : null, stretch: nearest(STRETCHES, turnMin) };
}

/** The evening choice closest to an hour set elsewhere (a Bedtime block). */
export function nearestLateFrom(hour: number): number {
  const target = eveningOrder(hour);
  return LATE_FROM.reduce<number>((best, h) => (Math.abs(eveningOrder(h) - target) < Math.abs(eveningOrder(best) - target) ? h : best), LATE_FROM[0]);
}

/** Minutes a week the agreement gives back against what these apps took before: the goal of the week. Without a maximum it promises nothing. */
export function weeklyGain(usualTogether: number, deal: Deal | null): number {
  return deal === null || deal.day === null ? 0 : Math.round(7 * Math.max(0, usualTogether - deal.day));
}

// ------------------------------------------------------------------ looking back

/** Per day, per app. */
export type DealLog = Record<string, Record<string, DealRecord>>;

/** Days before this many ago are dropped. */
const KEEP_DAYS = 60;

export function withRecord(log: DealLog, day: string, pkg: string, record: DealRecord): DealLog {
  const first = dayKey(addDays(new Date(`${day}T12:00:00`), -KEEP_DAYS));
  const kept = Object.fromEntries(Object.entries(log).filter(([d]) => d >= first));
  return { ...kept, [day]: { ...kept[day], [pkg]: record } };
}

/** The apps of the agreement, with the first day of each in it. */
export type Covered = Record<string, string>;

/** What was used and agreed on one day, in minutes, all apps together. Null on a day before the agreement. */
export function usedOn(log: DealLog, saved: SavedDeal, apps: Covered, day: string): { used: number; agreed: number | null } | null {
  if (day < saved.started) return null;
  const records = Object.keys(apps).flatMap((p) => log[day]?.[p] ?? []);
  const noted = records.find((r) => r.day !== null || r.passed > 0);
  return { used: together(records).spent / MIN_MS, agreed: noted ? noted.day : dealOn(saved, day).day };
}

/** Minutes used against minutes agreed over these days, for the days there was an agreement. */
export function minutesOver(log: DealLog, saved: SavedDeal, apps: Covered, days: string[]): { used: number; agreed: number | null; days: number } {
  let used = 0;
  let agreed: number | null = 0;
  let counted = 0;
  for (const day of days) {
    const on = usedOn(log, saved, apps, day);
    if (!on) continue;
    counted += 1;
    used += on.used;
    agreed = agreed === null || on.agreed === null ? null : agreed + on.agreed;
  }
  return { used: Math.round(used), agreed, days: counted };
}
