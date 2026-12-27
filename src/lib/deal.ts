import { addDays, atHour, dayKey, inTimeWindow } from './day';
import { doneUntil } from './doneForToday';
import type { Quiet } from './plan';

/**
 * One agreement per app (Geoff, 2026-12-25; docs/AFSPRAAK.md): "I open
 * Instagram 3 times a day, 10 minutes at a time, not after 22:30. After that
 * it stays closed." One sentence takes the place of the pause style, the App
 * limit, the Scroll limit, the blocks and Strict mode, and the shield always
 * says which word of it applies.
 *
 * A turn ("keer") starts when the user says so on the shield, and then the
 * clock runs: inside those minutes they go in and out freely, after them the
 * shield is back. Out again within a minute was only a look, and costs nothing.
 * Set times (./plan) go before the sentence. Pure, so it is tested; the watcher
 * does what comes out of it.
 */
export type Deal = {
  /** Turns a day. 0: not at all. null: as often as you like, the shield still asks every time. */
  times: number | null;
  /** How long one turn lasts. */
  minutes: number;
  /** The hour it closes for the night (22.5 is 22:30; 0 is midnight), until 07:00. null: open late too. */
  from: number | null;
  /** Used up is used up. Without it one more may be taken, after a wait. */
  lock: boolean;
  /** "Then I'll read": what they do instead (./instead), also the first button on the shield. None: "something else". */
  instead?: string;
};

export const MAX_TIMES = 9;
export const TURN_MINUTES = [5, 10, 15, 20, 30] as const;
export const LATE_FROM = [21, 22, 22.5, 23, 0] as const;
/** The wait before the one extra turn, when "used up" is not final. */
export const EXTRA_WAIT_S = 30;
export const FIRST_DEAL: Deal = { times: 3, minutes: 10, from: 22.5, lock: true };

/** Out again this soon after a turn started: a look, not a turn (Geoff, 2026-12-25). */
export const LOOK_MS = 60_000;

/** The night ends here for every app. */
const MORNING = 7;
/** An app set to "not at all" can be put right this long: a slip of the thumb must not cost a day. */
const SLIP_MS = 5 * 60_000;

// ------------------------------------------------------------------ the day and the night

/** The day a turn counts for. It starts at 06:00, or midnight would hand out new turns in bed. */
export function dealDay(now: Date): string {
  return dayKey(now.getTime() < atHour(now, 6).getTime() ? addDays(now, -1) : now);
}

/** When the turns are full again. */
export function newTurnsAt(now: Date): Date {
  return doneUntil(now);
}

function nextDealDay(now: Date): string {
  return dealDay(new Date(newTurnsAt(now).getTime() + 60_000));
}

/** 23:00 comes before midnight, and midnight before "open late too". */
function eveningOrder(from: number | null): number {
  return from === null ? Infinity : from < 12 ? from + 24 : from;
}

export function isLate(deal: Deal, now: Date): boolean {
  return deal.from !== null && inTimeWindow(now, deal.from, MORNING);
}

/** The first moment from now on that it closes for the night. */
export function closesAt(deal: Deal, now: Date): Date | null {
  if (deal.from === null) return null;
  const today = atHour(now, deal.from);
  return today.getTime() > now.getTime() ? today : atHour(now, deal.from, 1);
}

export function morningAfter(now: Date): Date {
  const today = atHour(now, MORNING);
  return today.getTime() > now.getTime() ? today : atHour(now, MORNING, 1);
}

// ------------------------------------------------------------------ what holds right now

/** One app on one day. `times` is what the sentence said that day, for looking back. */
export type DealRecord = {
  used: number;
  extra: boolean;
  /** The running turn ends here, and began at `started`. */
  until: number;
  started?: number;
  times: number | null;
  /** How long a turn was that day. */
  minutes?: number;
  /** The emergency open was used for this app. */
  emergency?: boolean;
  /** How often they chose what they do instead, by what that was. */
  did?: Record<string, number>;
  /** Its turn was only a look so far, so it is not in `used`: whether it was a turn of the day or the one extra. */
  look?: 'turn' | 'extra';
};
export const NO_TURNS: DealRecord = { used: 0, extra: false, until: 0, times: null };

export type DealInput = {
  deal: Deal;
  record: DealRecord;
  /** "Quiet time" or a set time that runs: closed until then. */
  quiet: Quiet | null;
  /** When a set time closes it next; a turn that runs ends there. */
  closesNext: number | null;
  /** "Done for today", from the shield. */
  doneUntil: number | null;
  /** The emergency open. */
  unlockedUntil: number | null;
  now: Date;
};

export type DealNow =
  /** No shield before `until`. A look: they were out again so soon that it does not count, unless they come back before then. */
  | { kind: 'open'; until: number; why: 'turn' | 'look' | 'emergency' }
  /** The shield asks whether this is worth a turn. `left`: how many remain after it, null without a maximum. */
  | { kind: 'ask'; turn: number; left: number | null }
  /** Used up, and one more may be taken. */
  | { kind: 'extra' }
  | { kind: 'closed'; why: 'quiet'; until: number; quiet: Quiet }
  | { kind: 'closed'; why: 'never' | 'done' | 'late' | 'used'; until: number | null };

/**
 * What the sentence says about opening this app now. A closed hour goes before
 * a running turn: "not after 22:30" means closed at 22:30, also halfway
 * through one.
 */
export function dealNow({ deal, record, quiet, closesNext, doneUntil: done, unlockedUntil, now }: DealInput): DealNow {
  const at = now.getTime();
  if (unlockedUntil !== null && unlockedUntil > at) return { kind: 'open', until: unlockedUntil, why: 'emergency' };
  if (deal.times === 0) return { kind: 'closed', why: 'never', until: null };
  if (quiet && quiet.until > at) return { kind: 'closed', why: 'quiet', until: quiet.until, quiet };
  if (done !== null && done > at) return { kind: 'closed', why: 'done', until: done };
  if (isLate(deal, now)) return { kind: 'closed', why: 'late', until: morningAfter(now).getTime() };
  if (record.until > at) {
    return { kind: 'open', until: Math.min(record.until, closesAt(deal, now)?.getTime() ?? Infinity, closesNext ?? Infinity), why: record.look ? 'look' : 'turn' };
  }
  if (deal.times === null) return { kind: 'ask', turn: record.used + 1, left: null };
  if (record.used < deal.times) return { kind: 'ask', turn: record.used + 1, left: deal.times - record.used - 1 };
  if (!deal.lock && !record.extra) return { kind: 'extra' };
  return { kind: 'closed', why: 'used', until: newTurnsAt(now).getTime() };
}

export type DealMoment = { deal: Deal; record: DealRecord; state: DealNow };

/** Turns not used yet today, null without a maximum. The one extra does not make it negative. */
export function turnsLeft(deal: Deal, record: DealRecord): number | null {
  return deal.times === null ? null : Math.max(0, deal.times - record.used);
}

/** The ones that can still be used today: none in an app that is closed until tomorrow. A set time ends, so those stay. */
export function turnsToday({ deal, record, state }: DealMoment): number | null {
  const over = state.kind === 'closed' && (state.why === 'late' || state.why === 'done' || state.why === 'never');
  return deal.times !== null && over ? 0 : turnsLeft(deal, record);
}

/** The most this app can take in a day, null without a maximum. */
export function dealMinutes(deal: Deal): number | null {
  return deal.times === null ? null : deal.times * deal.minutes;
}

export function takeTurn(record: DealRecord, deal: Deal, now: Date, extra = false): DealRecord {
  const at = now.getTime();
  const { look: _over, ...today } = record;
  return { ...today, used: record.used + 1, extra: record.extra || extra, until: at + deal.minutes * 60_000, started: at, times: deal.times, minutes: deal.minutes };
}

/** They chose what they do instead ("Go for a walk") over the app. */
export function choseInstead(record: DealRecord, instead: string): DealRecord {
  return { ...record, did: { ...record.did, [instead]: (record.did?.[instead] ?? 0) + 1 } };
}

/**
 * They leave the app. Within a minute of the start it was a look: the turn is
 * theirs again. Its clock goes on, or every minute of scrolling would be a
 * look of its own. Null: nothing changes.
 */
export function leaveTurn(record: DealRecord, now: number): DealRecord | null {
  if (record.look || record.until <= now || record.started === undefined || now - record.started >= LOOK_MS) return null;
  return { ...record, used: record.used - 1, extra: false, look: record.extra ? 'extra' : 'turn' };
}

/** Back while that clock still runs: it is a turn after all. Null: nothing changes. */
export function resumeTurn(record: DealRecord, now: number): DealRecord | null {
  if (!record.look || record.until <= now) return null;
  const { look, ...rest } = record;
  return { ...rest, used: record.used + 1, extra: look === 'extra' };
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

const most = (times: number | null): number => times ?? Infinity;

/** Whether `wanted` gives more room than `current` in any of its four words. */
export function isLooser(wanted: Deal, current: Deal): boolean {
  if (wanted.times === 0) return false;
  return (
    most(wanted.times) > most(current.times) ||
    wanted.minutes > current.minutes ||
    eveningOrder(wanted.from) > eveningOrder(current.from) ||
    (current.lock && !wanted.lock)
  );
}

function strictest(a: Deal, b: Deal): Deal {
  return {
    times: most(a.times) <= most(b.times) ? a.times : b.times,
    minutes: Math.min(a.minutes, b.minutes),
    from: eveningOrder(a.from) <= eveningOrder(b.from) ? a.from : b.from,
    lock: a.lock || b.lock,
    // Not a matter of more or less room: what they want now holds now.
    ...(b.instead ? { instead: b.instead } : {}),
  };
}

/** Whether loosening the sentence has to wait: at the weak moment itself it would be no agreement at all. */
export function isHeld(saved: SavedDeal, record: DealRecord, now: Date): boolean {
  const deal = dealOn(saved, dealDay(now));
  if (deal.times === 0) return now.getTime() - saved.changedAt > SLIP_MS;
  return deal.lock && (record.used > 0 || isLate(deal, now));
}

/** The same sentence for the rest of today, and `wanted` from tomorrow: what the question on Sunday agrees on (./checkIn). */
export function fromTomorrow(saved: SavedDeal, wanted: Deal, now: Date): SavedDeal {
  return { deal: dealOn(saved, dealDay(now)), started: saved.started, changedAt: saved.changedAt, next: { deal: wanted, day: nextDealDay(now) } };
}

/**
 * Stricter holds at once. Looser waits until tomorrow when used up is used up
 * and today's first turn was taken, or it is night already; what is stricter in
 * the same change still counts today.
 */
export function changeDeal(saved: SavedDeal, wanted: Deal, record: DealRecord, now: Date): { saved: SavedDeal; waits: boolean } {
  const current = dealOn(saved, dealDay(now));
  const at = now.getTime();
  if (!isLooser(wanted, current) || !isHeld(saved, record, now)) return { saved: { deal: wanted, started: saved.started, changedAt: at }, waits: false };
  return {
    saved: { deal: current.times === 0 ? current : strictest(current, wanted), started: saved.started, changedAt: saved.changedAt, next: { deal: wanted, day: nextDealDay(now) } },
    waits: true,
  };
}

// ------------------------------------------------------------------ a first sentence

/** The sentence that comes to about this many minutes a day, in turns that fit it. */
export function dealForGoal(goalMin: number, from: number | null = FIRST_DEAL.from): Deal {
  const minutes = goalMin < 20 ? 5 : goalMin <= 45 ? 10 : goalMin <= 90 ? 15 : 20;
  return { ...FIRST_DEAL, from, minutes, times: Math.min(6, Math.max(1, Math.floor(goalMin / minutes))) };
}

/** Half of what they do now: less, and still doable. */
export function suggestDeal(minutesADay: number | null | undefined, from?: number | null): Deal {
  return minutesADay && minutesADay > 0 ? dealForGoal(minutesADay / 2, from) : { ...FIRST_DEAL, ...(from === undefined ? {} : { from }) };
}

/**
 * The sentence closest to what someone had with separate limits. Without an
 * App limit there is no maximum: the shield asked every time, and still does.
 */
export function dealFromLimits({ limitMin, turnMin, from }: { limitMin: number; /** The Scroll limit. */ turnMin: number; from: number | null }): Deal {
  if (limitMin > 0) return dealForGoal(limitMin, from);
  const minutes = TURN_MINUTES.reduce<number>((best, m) => (Math.abs(m - turnMin) < Math.abs(best - turnMin) ? m : best), TURN_MINUTES[0]);
  return { times: null, minutes, from, lock: true };
}

/** The evening choice closest to an hour set elsewhere (a Bedtime block). */
export function nearestLateFrom(hour: number): number {
  const target = eveningOrder(hour);
  return LATE_FROM.reduce<number>((best, h) => (Math.abs(eveningOrder(h) - target) < Math.abs(eveningOrder(best) - target) ? h : best), LATE_FROM[0]);
}

/** Minutes a week the agreements give back against before ScreenLimit: the goal in Insights. Apps without a maximum promise nothing. */
export function weeklyGain(apps: { usual: number; deal: Deal | null }[]): number {
  return Math.round(7 * apps.reduce((sum, { usual, deal }) => sum + Math.max(0, usual - ((deal && dealMinutes(deal)) ?? usual)), 0));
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

/** Turns used against turns agreed over these days, for the days the app had an agreement. */
export function turnsOver(log: DealLog, pkg: string, saved: SavedDeal, days: string[]): { used: number; agreed: number | null; days: number } {
  let used = 0;
  let agreed: number | null = 0;
  let counted = 0;
  for (const day of days) {
    if (day < saved.started) continue;
    counted += 1;
    const record = log[day]?.[pkg];
    const times = record ? record.times : dealOn(saved, day).times;
    used += record?.used ?? 0;
    agreed = agreed === null || times === null ? null : agreed + times;
  }
  return { used, agreed, days: counted };
}
