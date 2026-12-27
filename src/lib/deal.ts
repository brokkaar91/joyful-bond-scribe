import { addDays, atHour, dayKey, inTimeWindow } from './day';
import { doneUntil } from './doneForToday';
import type { Quiet } from './plan';

/**
 * One agreement per app (Geoff, 2026-12-25; docs/AFSPRAAK.md), in minutes since
 * 2026-12-27: "I use Instagram 30 minutes a day, at most 10 in one go." Those two
 * lines are for everyone. Behind a + are rules to add: "not after 22:30", "at
 * most 5 times", "used up is used up". The shield always says which one applies.
 *
 * Only time in the app counts, so stopping early costs nothing. The shield asks
 * with every opening, and again after the minutes in one go. Away for less than
 * a minute is the same visit: looking something up elsewhere brings up nothing.
 * Set times (./plan) go before the sentence. Pure, so it is tested; the watcher
 * does what comes out of it.
 */
export type Deal = {
  /** Minutes a day. 0: not at all. null: no maximum, the shield still asks every time. */
  day: number | null;
  /** Minutes in one go. Then the shield is back. */
  stretch: number;
  /** The hour it closes for the night (22.5 is 22:30; 0 is midnight), until the morning. null: without this rule. */
  from: number | null;
  /** Closed in the morning until this hour. */
  early: number | null;
  /** Opened at most this often a day. */
  times: number | null;
  /** The shield takes longer every time. */
  longer: boolean;
  /** Used up is used up. Without it there are five more minutes, after a wait that grows. */
  lock: boolean;
};

/** The rules behind the +, and what each starts with. */
export type Rule = 'from' | 'early' | 'times' | 'longer' | 'lock';
export const RULES: Rule[] = ['from', 'early', 'times', 'longer', 'lock'];
export const RULE_ON: Pick<Deal, Rule> = { from: 22.5, early: 9, times: 5, longer: true, lock: true };
const RULE_OFF: Pick<Deal, Rule> = { from: null, early: null, times: null, longer: false, lock: false };
/** Whether anything of it can be used up: without a maximum "used up is used up" says nothing. */
export const runsOut = (deal: Deal): boolean => deal.day !== null || deal.times !== null;
export const hasRule = (deal: Deal, rule: Rule): boolean => deal[rule] !== RULE_OFF[rule] && (rule !== 'lock' || runsOut(deal));
export const withRule = (deal: Deal, rule: Rule, on: boolean): Deal => ({ ...deal, [rule]: (on ? RULE_ON : RULE_OFF)[rule] });

/** What the − and + of the minutes a day go through; past the last one there is no maximum. */
export const DAY_STEPS = [0, 5, 10, 15, 20, 25, 30, 40, 50, 60, 75, 90, 120, 150, 180] as const;
export const STRETCHES = [5, 10, 15, 20, 30] as const;
export const LATE_FROM = [21, 22, 22.5, 23, 0] as const;
export const EARLY_UNTIL = [8, 9, 10, 12] as const;
export const MAX_TIMES = 12;
export const FIRST_DEAL: Deal = { day: 30, stretch: 10, ...RULE_OFF, from: 22.5 };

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
const BREATH_S = 8;

/** The night ends here for every app. */
const MORNING = 7;
/** A day of the agreement starts here, or midnight would hand out new minutes in bed. */
const DAY_START = 6;
/** An app set to "not at all" can be put right this long: a slip of the thumb must not cost a day. */
const SLIP_MS = 5 * MIN_MS;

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

function nextDealDay(now: Date): string {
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

export function isLate(deal: Deal, now: Date): boolean {
  return deal.from !== null && inTimeWindow(now, deal.from, MORNING);
}

export function isEarly(deal: Deal, now: Date): boolean {
  return deal.early !== null && inTimeWindow(now, DAY_START, deal.early);
}

/** The morning it opens again, for an app that is closed for the night or not open yet. */
export function opensAt(deal: Deal, now: Date): Date {
  return nextAt(now, Math.max(deal.from === null ? 0 : MORNING, deal.early ?? 0));
}

/** The first moment from now on that the sentence closes it: the night, or the start of a morning it stays closed. */
export function closesAt(deal: Deal, now: Date): Date | null {
  const next = [...(deal.from === null ? [] : [nextAt(now, deal.from)]), ...(deal.early === null ? [] : [nextAt(now, DAY_START)])];
  return next.length === 0 ? null : next.reduce((a, b) => (b.getTime() < a.getTime() ? b : a));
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
  /** How often they took more than agreed, and the time that came with it. */
  extras: number;
  extra: number;
  /** The minutes a day the sentence said that day, for looking back. */
  day: number | null;
  /** The emergency open was used for this app. */
  emergency?: boolean;
  /** How often they chose something of their own list instead (./instead), by what that was. */
  did?: Record<string, number>;
};
export const NOTHING_YET: DealRecord = { spent: 0, run: 0, left: 0, opens: 0, passed: 0, extras: 0, extra: 0, day: null };

export type DealInput = {
  deal: Deal;
  record: DealRecord;
  /** They are in the app, without a shield over it, since then. */
  since: number | null;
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

export type DealNow =
  /** No shield before `until`: they are in it, or away for less than a minute. */
  | { kind: 'open'; until: number; why: 'visit' | 'emergency' }
  /** The shield asks. `left`: ms for today, null without a maximum. `more`: they were in it as long as agreed in one go. */
  | { kind: 'ask'; left: number | null; more: boolean }
  /** Used up (`of`), and a little more can be had after this many seconds. */
  | { kind: 'extra'; of: 'day' | 'times'; wait: number; more: boolean }
  | { kind: 'closed'; why: 'quiet'; until: number; quiet: Quiet }
  | { kind: 'closed'; why: 'never' | 'done' | 'late' | 'early' | 'day' | 'times'; until: number | null };

/** Used up for today, and it stays closed. */
export const isUsedUp = (state: DealNow): boolean => state.kind === 'closed' && (state.why === 'day' || state.why === 'times');

/**
 * How long the visit that is going on has lasted. The shield is due after the
 * minutes in one go, so it can never be more: a phone that fell asleep without a
 * word, or whose clock was changed, must not use up the day.
 */
function visitMs(deal: Deal, record: DealRecord, since: number | null, now: number): number {
  return since === null ? 0 : Math.min(Math.max(0, now - since), Math.max(0, deal.stretch * MIN_MS - record.run));
}

/** What is left of today's minutes, null without a maximum. */
export function leftMs({ deal, record, since = null }: { deal: Deal; record: DealRecord; since?: number | null }, now: number): number | null {
  return deal.day === null ? null : Math.max(0, deal.day * MIN_MS + record.extra - record.spent - visitMs(deal, record, since, now));
}

/**
 * What the sentence says about opening this app now, or about being in it. A
 * closed hour goes before a visit: "not after 22:30" means closed at 22:30,
 * also halfway through one.
 */
export function dealNow({ deal, record, since, quiet, closesNext, doneUntil: done, unlockedUntil, now }: DealInput): DealNow {
  const at = now.getTime();
  if (unlockedUntil !== null && unlockedUntil > at) return { kind: 'open', until: unlockedUntil, why: 'emergency' };
  if (deal.day === 0) return { kind: 'closed', why: 'never', until: null };
  if (quiet && quiet.until > at) return { kind: 'closed', why: 'quiet', until: quiet.until, quiet };
  if (done !== null && done > at) return { kind: 'closed', why: 'done', until: done };
  if (isLate(deal, now)) return { kind: 'closed', why: 'late', until: opensAt(deal, now).getTime() };
  if (isEarly(deal, now)) return { kind: 'closed', why: 'early', until: opensAt(deal, now).getTime() };

  const left = leftMs({ deal, record, since }, at);
  // The same visit: they are in it, or were a moment ago.
  const visit = since !== null || (record.left > 0 && at - record.left < AWAY_MS);
  const go = deal.stretch * MIN_MS - record.run - visitMs(deal, record, since, at);
  const used = left !== null && left <= (visit ? NEARLY_MS : LITTLE_MS);
  if (visit && !used && go > NEARLY_MS) {
    const ends = [at + go, left === null ? Infinity : at + left, closesAt(deal, now)?.getTime() ?? Infinity, closesNext ?? Infinity, since === null ? record.left + AWAY_MS : Infinity];
    return { kind: 'open', until: Math.min(...ends), why: 'visit' };
  }
  // Going on after the minutes in one go is no new opening.
  const of = used ? 'day' : deal.times !== null && record.opens >= deal.times && !visit ? 'times' : null;
  if (of === null) return { kind: 'ask', left, more: visit };
  if (deal.lock) return { kind: 'closed', why: of, until: newDayAt(now).getTime() };
  return { kind: 'extra', of, wait: EXTRA_WAITS_S[Math.min(record.extras, EXTRA_WAITS_S.length - 1)]!, more: visit };
}

export type DealMoment = { deal: Deal; record: DealRecord; since: number | null; state: DealNow };

/** What can still be used today: nothing in an app that is closed until tomorrow. A set time ends, so that time stays. */
export function leftToday(moment: DealMoment, now: number): number | null {
  const { deal, state } = moment;
  const over = state.kind === 'closed' && (state.why === 'late' || state.why === 'done' || state.why === 'never');
  return deal.day !== null && over ? 0 : leftMs(moment, now);
}

/** How long the shield breathes before there is a choice. */
export function breathSeconds({ deal, record, state }: Pick<DealMoment, 'deal' | 'record' | 'state'>): number {
  if (state.kind === 'extra') return state.wait;
  return BREATH_S * (deal.longer ? Math.min(3, record.passed + 1) : 1);
}

/** They choose the app on its shield. A visit begins, or goes on. */
export function passShield(record: DealRecord, deal: Deal, state: DealNow & { kind: 'ask' | 'extra' }, now: Date): DealRecord {
  const over = deal.day === null ? 0 : Math.max(0, record.spent - deal.day * MIN_MS - record.extra);
  return {
    ...record,
    run: 0,
    left: now.getTime(),
    opens: record.opens + (state.more ? 0 : 1),
    passed: record.passed + 1,
    extras: record.extras + (state.kind === 'extra' ? 1 : 0),
    // Five whole minutes, also when the shield came a little late.
    extra: record.extra + (state.kind === 'extra' && state.of === 'day' ? over + EXTRA_MIN * MIN_MS : 0),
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

// ------------------------------------------------------------------ changing the sentence

export type SavedDeal = {
  deal: Deal;
  /** The app's first day with an agreement. */
  started: string;
  /** When the sentence was last changed. */
  changedAt: number;
  /** A looser sentence, from this day on. */
  next?: { deal: Deal; day: string };
};

/** The sentence that holds on this day. */
export function dealOn(saved: SavedDeal, day: string): Deal {
  return saved.next && day >= saved.next.day ? saved.next.deal : saved.deal;
}

/** One step up or down from here in the minutes a day. */
export function stepDay(day: number | null, up: boolean): number | null {
  const steps: readonly number[] = DAY_STEPS;
  if (day === null) return up ? null : steps[steps.length - 1]!;
  return up ? (steps.find((s) => s > day) ?? null) : ([...steps].reverse().find((s) => s < day) ?? 0);
}

const most = (n: number | null): number => n ?? Infinity;

/** Whether `wanted` gives more room than `current` in any of its lines. */
export function isLooser(wanted: Deal, current: Deal): boolean {
  if (wanted.day === 0) return false;
  return (
    most(wanted.day) > most(current.day) ||
    wanted.stretch > current.stretch ||
    eveningOrder(wanted.from) > eveningOrder(current.from) ||
    (wanted.early ?? 0) < (current.early ?? 0) ||
    most(wanted.times) > most(current.times) ||
    (current.longer && !wanted.longer) ||
    (current.lock && !wanted.lock)
  );
}

function strictest(a: Deal, b: Deal): Deal {
  const least = (x: number | null, y: number | null) => (most(x) <= most(y) ? x : y);
  return {
    day: least(a.day, b.day),
    stretch: Math.min(a.stretch, b.stretch),
    from: eveningOrder(a.from) <= eveningOrder(b.from) ? a.from : b.from,
    early: Math.max(a.early ?? 0, b.early ?? 0) || null,
    times: least(a.times, b.times),
    longer: a.longer || b.longer,
    lock: a.lock || b.lock,
  };
}

/** Whether loosening the sentence has to wait: at the weak moment itself it would be no agreement at all. */
export function isHeld(saved: SavedDeal, record: DealRecord, now: Date): boolean {
  const deal = dealOn(saved, dealDay(now));
  if (deal.day === 0) return now.getTime() - saved.changedAt > SLIP_MS;
  return record.opens > 0 || isLate(deal, now) || isEarly(deal, now);
}

/** The same sentence for the rest of today, and `wanted` from tomorrow: what the question on Sunday agrees on (./checkIn). */
export function fromTomorrow(saved: SavedDeal, wanted: Deal, now: Date): SavedDeal {
  return { deal: dealOn(saved, dealDay(now)), started: saved.started, changedAt: saved.changedAt, next: { deal: wanted, day: nextDealDay(now) } };
}

/**
 * Stricter holds at once. Looser waits until tomorrow once the app was opened
 * today, or when it is closed for the night or the morning; what is stricter in
 * the same change still counts today.
 */
export function changeDeal(saved: SavedDeal, wanted: Deal, record: DealRecord, now: Date): { saved: SavedDeal; waits: boolean } {
  const current = dealOn(saved, dealDay(now));
  const at = now.getTime();
  if (!isLooser(wanted, current) || !isHeld(saved, record, now)) return { saved: { deal: wanted, started: saved.started, changedAt: at }, waits: false };
  return {
    saved: { deal: current.day === 0 ? current : strictest(current, wanted), started: saved.started, changedAt: saved.changedAt, next: { deal: wanted, day: nextDealDay(now) } },
    waits: true,
  };
}

// ------------------------------------------------------------------ a first sentence

const nearest = (steps: readonly number[], n: number): number => steps.reduce((best, s) => (Math.abs(s - n) < Math.abs(best - n) ? s : best), steps[0]!);

/** The sentence for this many minutes a day, with a time in one go that fits it. */
export function dealForGoal(goalMin: number, from: number | null = FIRST_DEAL.from): Deal {
  const day = Math.max(10, [...DAY_STEPS].reverse().find((s) => s <= goalMin) ?? 0);
  return { ...FIRST_DEAL, from, day, stretch: day < 20 ? 5 : day <= 50 ? 10 : day <= 90 ? 15 : 20 };
}

/** Half of what they do now: less, and still doable. */
export function suggestDeal(minutesADay: number | null | undefined, from?: number | null): Deal {
  return minutesADay && minutesADay > 0 ? dealForGoal(minutesADay / 2, from) : { ...FIRST_DEAL, ...(from === undefined ? {} : { from }) };
}

/** The sentence closest to what someone had with separate limits: the App limit is the day, the Scroll limit is the time in one go. */
export function dealFromLimits({ limitMin, turnMin, from }: { limitMin: number; /** The Scroll limit. */ turnMin: number; from: number | null }): Deal {
  return { ...FIRST_DEAL, from, day: limitMin > 0 ? Math.max(5, nearest(DAY_STEPS, limitMin)) : null, stretch: nearest(STRETCHES, turnMin) };
}

/** The evening choice closest to an hour set elsewhere (a Bedtime block). */
export function nearestLateFrom(hour: number): number {
  const target = eveningOrder(hour);
  return LATE_FROM.reduce<number>((best, h) => (Math.abs(eveningOrder(h) - target) < Math.abs(eveningOrder(best) - target) ? h : best), LATE_FROM[0]);
}

/** Minutes a week the agreements give back against before ScreenLimit: the goal in Insights. Apps without a maximum promise nothing. */
export function weeklyGain(apps: { usual: number; deal: Deal | null }[]): number {
  return Math.round(7 * apps.reduce((sum, { usual, deal }) => sum + Math.max(0, usual - (deal?.day ?? usual)), 0));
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

/** Minutes used against minutes agreed over these days, for the days the app had an agreement. */
export function minutesOver(log: DealLog, pkg: string, saved: SavedDeal, days: string[]): { used: number; agreed: number | null; days: number } {
  let used = 0;
  let agreed: number | null = 0;
  let counted = 0;
  for (const day of days) {
    if (day < saved.started) continue;
    counted += 1;
    const record = log[day]?.[pkg];
    const max = record ? record.day : dealOn(saved, day).day;
    used += (record?.spent ?? 0) / MIN_MS;
    agreed = agreed === null || max === null ? null : agreed + max;
  }
  return { used: Math.round(used), agreed, days: counted };
}
