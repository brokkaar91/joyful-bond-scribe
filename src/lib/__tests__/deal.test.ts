import {
  FIRST_DEAL, NOTHING_YET, breathSeconds, changeDeal, choseInstead, closesAt, dealDay, dealDayStart, dealForGoal, dealFromLimits, dealNow, dealOn, fromTomorrow, isHeld, isLooser, leaveApp, leftMs, leftToday,
  minutesOver, nearestLateFrom, opensAt, passShield, stepDay, suggestDeal, weeklyGain, withRecord, withRule, type Deal, type DealInput, type DealNow, type DealRecord, type SavedDeal,
} from '../deal';
import { baseInMinutes, dealsInMinutes, logInMinutes } from '../dealOld';

const MIN = 60_000;
const deal: Deal = { ...FIRST_DEAL };
/** Thursday 14 January 2027. */
const at = (h: number, m = 0, s = 0, day = 14) => new Date(2027, 0, day, h, m, s);
const now = (over: Partial<DealInput> & { now: Date }): DealNow => dealNow({ deal, record: NOTHING_YET, since: null, quiet: null, closesNext: null, doneUntil: null, unlockedUntil: null, ...over });
const rec = (over: Partial<DealRecord>): DealRecord => ({ ...NOTHING_YET, ...over });

describe('the day of an agreement', () => {
  it('starts at 06:00, so midnight hands out nothing new', () => {
    expect(dealDay(at(1, 0, 0, 15))).toBe('2027-01-14');
    expect(dealDay(at(6, 0, 0, 15))).toBe('2027-01-15');
    expect(dealDayStart(at(1, 0, 0, 15))).toEqual(at(6));
    expect(dealDayStart(at(6))).toEqual(at(6));
  });
});

describe('opening an app', () => {
  it('asks, and says what is left', () => {
    expect(now({ now: at(14) })).toEqual({ kind: 'ask', left: 30 * MIN, more: false });
    expect(now({ now: at(14), record: rec({ spent: 12 * MIN, left: at(13).getTime() }) })).toEqual({ kind: 'ask', left: 18 * MIN, more: false });
    expect(now({ now: at(14), deal: { ...deal, day: null }, record: rec({ spent: 300 * MIN }) })).toEqual({ kind: 'ask', left: null, more: false });
  });

  it('asks nothing within a minute of leaving, and again after it', () => {
    const record = rec({ spent: 3 * MIN, run: 3 * MIN, left: at(14).getTime(), opens: 1 });
    // What is left of the ten minutes, but no longer than that one minute.
    expect(now({ now: at(14, 0, 40), record })).toEqual({ kind: 'open', until: at(14, 1).getTime(), why: 'visit' });
    expect(now({ now: at(14, 1), record })).toMatchObject({ kind: 'ask', left: 27 * MIN, more: false });
  });

  it('is used up with only seconds left', () => {
    expect(now({ now: at(14), record: rec({ spent: 29.6 * MIN, left: at(13).getTime() }) }).kind).toBe('extra');
    expect(now({ now: at(14), record: rec({ spent: 29 * MIN, left: at(13).getTime() }) }).kind).toBe('ask');
  });
});

describe('being in it', () => {
  const inside = (record: DealRecord, d = deal, closesNext: number | null = null, since = at(14)) => (h: number, m: number, s = 0) => now({ now: at(h, m, s), deal: d, record, since: since.getTime(), closesNext });

  it('lasts for the minutes in one go, and then the shield asks whether to go on', () => {
    const state = inside(rec({ left: at(14).getTime(), opens: 1 }));
    expect(state(14, 3)).toEqual({ kind: 'open', until: at(14, 10).getTime(), why: 'visit' });
    expect(state(14, 10)).toEqual({ kind: 'ask', left: 20 * MIN, more: true });
    // Back after half a minute: they were in it, so those minutes go on.
    expect(inside(rec({ run: 4 * MIN, spent: 4 * MIN, opens: 1 }))(14, 1)).toMatchObject({ kind: 'open', until: at(14, 6).getTime() });
  });

  it('ends sooner when the day, the evening or a set time does', () => {
    expect(inside(rec({ spent: 26 * MIN }))(14, 1)).toMatchObject({ until: at(14, 4).getTime() });
    expect(inside(rec({ spent: 26 * MIN }))(14, 4)).toEqual({ kind: 'extra', of: 'day', wait: 30, more: true });
    expect(inside(NOTHING_YET, deal, at(14, 5).getTime())(14, 1)).toMatchObject({ until: at(14, 5).getTime() });
    expect(inside(NOTHING_YET, deal, null, at(22, 25))(22, 26)).toMatchObject({ until: at(22, 30).getTime() });
    expect(inside(NOTHING_YET, deal, null, at(22, 25))(22, 30)).toMatchObject({ kind: 'closed', why: 'late', until: at(7, 0, 0, 15).getTime() });
  });

  it('counts only that time: leaving early keeps the rest', () => {
    const left = leaveApp(rec({ opens: 1 }), deal, at(14).getTime(), at(14, 2).getTime());
    expect(left).toMatchObject({ spent: 2 * MIN, run: 2 * MIN, left: at(14, 2).getTime(), day: 30 });
    expect(leftMs({ deal, record: left }, at(18).getTime())).toBe(28 * MIN);
    // A clock set back is no time.
    expect(leaveApp(NOTHING_YET, deal, at(14).getTime(), at(13).getTime()).spent).toBe(0);
  });
});

describe('passing the shield', () => {
  const pass = (record: DealRecord, state: DealNow, d = deal, when = at(14)) => passShield(record, d, state as DealNow & { kind: 'ask' | 'extra' }, when);

  it('begins a visit, or goes on with the same one', () => {
    const one = pass(rec({ run: 9 * MIN, spent: 9 * MIN }), { kind: 'ask', left: 21 * MIN, more: false });
    expect(one).toMatchObject({ run: 0, opens: 1, passed: 1, spent: 9 * MIN, day: 30 });
    expect(now({ now: at(14), record: one })).toMatchObject({ kind: 'open' });
    expect(pass(one, { kind: 'ask', left: 11 * MIN, more: true })).toMatchObject({ opens: 1, passed: 2 });
  });

  it('gives five whole minutes extra after a wait that grows', () => {
    const up = rec({ spent: 30 * MIN + 4000, opens: 3, passed: 3 });
    expect([0, 1, 2, 3, 4].map((extras) => now({ now: at(14), record: { ...up, extras, extra: 0 } }))).toEqual([30, 60, 120, 240, 240].map((wait) => ({ kind: 'extra', of: 'day', wait, more: false })));
    const more = pass(up, { kind: 'extra', of: 'day', wait: 30, more: false });
    expect(leftMs({ deal, record: more }, at(14).getTime())).toBe(5 * MIN);
    expect(more).toMatchObject({ extras: 1, opens: 4 });
  });

  it('breathes longer every time with that rule', () => {
    const ask: DealNow = { kind: 'ask', left: MIN, more: false };
    const longer = { ...deal, longer: true };
    expect([0, 1, 2, 5].map((passed) => breathSeconds({ deal: longer, record: rec({ passed }), state: ask }))).toEqual([8, 16, 24, 24]);
    expect(breathSeconds({ deal, record: rec({ passed: 5 }), state: ask })).toBe(8);
    expect(breathSeconds({ deal, record: NOTHING_YET, state: { kind: 'extra', of: 'day', wait: 60, more: false } })).toBe(60);
  });
});

describe('the rules behind the +', () => {
  it('used up is used up', () => {
    const lock = withRule(deal, 'lock', true);
    expect(now({ now: at(14), deal: lock, record: rec({ spent: 30 * MIN }) })).toEqual({ kind: 'closed', why: 'day', until: at(6, 0, 0, 15).getTime() });
    expect(now({ now: at(1, 0, 0, 15), deal: { ...lock, from: null }, record: rec({ spent: 30 * MIN }) })).toMatchObject({ until: at(6, 0, 0, 15).getTime() });
  });

  it('at most so many times: a visit that goes on is not a new one', () => {
    const d = withRule(deal, 'times', true);
    const five = rec({ opens: 5, spent: 10 * MIN, run: 10 * MIN, left: at(14).getTime() });
    expect(now({ now: at(14, 0, 30), deal: d, record: five })).toEqual({ kind: 'ask', left: 20 * MIN, more: true });
    expect(now({ now: at(14, 5), deal: d, record: five })).toEqual({ kind: 'extra', of: 'times', wait: 30, more: false });
    expect(now({ now: at(14, 5), deal: { ...d, lock: true }, record: five })).toMatchObject({ kind: 'closed', why: 'times' });
    // One more, and no extra minutes with it.
    expect(passShield(five, d, { kind: 'extra', of: 'times', wait: 30, more: false }, at(14, 5))).toMatchObject({ opens: 6, extras: 1, extra: 0 });
  });

  it('not before nine, also after a night it was open', () => {
    const d = withRule(deal, 'early', true);
    expect(now({ now: at(8), deal: d })).toEqual({ kind: 'closed', why: 'early', until: at(9).getTime() });
    expect(now({ now: at(9), deal: d }).kind).toBe('ask');
    // The night goes on until then.
    expect(now({ now: at(23), deal: d })).toMatchObject({ why: 'late', until: at(9, 0, 0, 15).getTime() });
    const open = { ...d, from: null };
    expect(now({ now: at(5, 50), deal: open, since: at(5, 45).getTime() })).toMatchObject({ kind: 'open', until: at(5, 55).getTime() });
    expect(now({ now: at(5, 58), deal: open, since: at(5, 57).getTime() })).toMatchObject({ until: at(6).getTime() });
    expect(closesAt(open, at(12))).toEqual(at(6, 0, 0, 15));
    expect(closesAt({ ...deal, from: null }, at(12))).toBeNull();
  });

  it('can be put in and taken out', () => {
    expect(withRule(withRule(deal, 'times', true), 'times', false)).toEqual(deal);
    expect(withRule(deal, 'from', false).from).toBeNull();
  });
});

describe('what goes before the sentence', () => {
  it('the emergency open, never, a set time, done for today, and the night', () => {
    const quiet = { until: at(16).getTime(), strict: false, plan: null };
    const all = { quiet, doneUntil: at(6, 0, 0, 15).getTime() };
    expect(now({ now: at(14), ...all, unlockedUntil: at(14, 10).getTime() })).toEqual({ kind: 'open', until: at(14, 10).getTime(), why: 'emergency' });
    expect(now({ now: at(14), ...all, deal: { ...deal, day: 0 } })).toEqual({ kind: 'closed', why: 'never', until: null });
    expect(now({ now: at(14), ...all })).toMatchObject({ why: 'quiet' });
    expect(now({ now: at(14), doneUntil: all.doneUntil })).toMatchObject({ why: 'done' });
    expect(opensAt(deal, at(23))).toEqual(at(7, 0, 0, 15));
  });

  it('leaves nothing for today in an app that is closed until tomorrow, but does in one that opens again', () => {
    const moment = (state: DealNow) => ({ deal, record: rec({ spent: 10 * MIN }), since: null, state });
    expect(leftToday(moment({ kind: 'closed', why: 'late', until: 0 }), at(23).getTime())).toBe(0);
    expect(leftToday(moment({ kind: 'closed', why: 'early', until: 0 }), at(8).getTime())).toBe(20 * MIN);
    expect(leftToday(moment({ kind: 'closed', why: 'quiet', until: 0, quiet: { until: 0, strict: false, plan: null } }), at(14).getTime())).toBe(20 * MIN);
  });
});

describe('changing the sentence', () => {
  const saved: SavedDeal = { deal, started: '2027-01-01', changedAt: at(8).getTime() };
  const opened = rec({ opens: 1 });

  it('knows what gives more room', () => {
    const looser: Partial<Deal>[] = [{ day: 40 }, { day: null }, { stretch: 15 }, { from: 23 }, { from: null }];
    for (const patch of looser) expect(isLooser({ ...deal, ...patch }, deal)).toBe(true);
    const stricter: Partial<Deal>[] = [{ day: 20 }, { day: 0 }, { stretch: 5 }, { from: 21 }, { early: 9 }, { times: 5 }, { longer: true }, { lock: true }];
    for (const patch of stricter) {
      expect(isLooser({ ...deal, ...patch }, deal)).toBe(false);
      // Taking it out again is looser, except for an app that was closed: that one is asked in minutes.
      if (patch.day !== 0) expect(isLooser(deal, { ...deal, ...patch })).toBe(true);
    }
  });

  it('holds stricter at once, and looser from tomorrow once it was opened today', () => {
    expect(changeDeal(saved, { ...deal, day: 20 }, opened, at(14))).toEqual({ saved: { ...saved, deal: { ...deal, day: 20 }, changedAt: at(14).getTime() }, waits: false });
    expect(changeDeal(saved, { ...deal, day: 60 }, NOTHING_YET, at(14)).waits).toBe(false);
    const { saved: next, waits } = changeDeal(saved, { ...deal, day: 60, lock: true }, opened, at(14));
    expect(waits).toBe(true);
    // What is stricter in the same change counts today.
    expect(dealOn(next, '2027-01-14')).toEqual({ ...deal, lock: true });
    expect(dealOn(next, '2027-01-15')).toEqual({ ...deal, day: 60, lock: true });
  });

  it('waits at night too, and gives a slip of the thumb five minutes', () => {
    expect(isHeld(saved, NOTHING_YET, at(23))).toBe(true);
    expect(isHeld({ ...saved, deal: { ...deal, early: 9 } }, NOTHING_YET, at(8))).toBe(true);
    const never = { ...saved, deal: { ...deal, day: 0 } };
    expect([at(8, 4), at(8, 6)].map((t) => isHeld(never, opened, t))).toEqual([false, true]);
    expect(changeDeal(never, deal, opened, at(9)).saved.deal.day).toBe(0);
  });

  it('can be agreed on for tomorrow', () => {
    const next = fromTomorrow(saved, { ...deal, day: 20 }, at(23));
    expect([dealOn(next, '2027-01-14').day, dealOn(next, '2027-01-15').day]).toEqual([30, 20]);
  });

  it('goes through round numbers, up to no maximum', () => {
    expect([stepDay(30, true), stepDay(30, false), stepDay(180, true), stepDay(null, true), stepDay(null, false), stepDay(5, false), stepDay(0, false), stepDay(45, true)]).toEqual([40, 25, null, null, 180, 0, 0, 50]);
  });
});

describe('a first sentence', () => {
  it('is half of what they do now, in a time in one go that fits', () => {
    expect(suggestDeal(84)).toMatchObject({ day: 40, stretch: 10, from: 22.5, lock: false });
    expect(suggestDeal(12)).toMatchObject({ day: 10, stretch: 5 });
    expect(suggestDeal(400)).toMatchObject({ day: 180, stretch: 20 });
    expect(suggestDeal(null)).toEqual(FIRST_DEAL);
    expect(dealForGoal(75, null)).toMatchObject({ day: 75, stretch: 15, from: null });
  });

  it('comes close to separate limits', () => {
    expect(dealFromLimits({ limitMin: 45, turnMin: 15, from: 23 })).toMatchObject({ day: 40, stretch: 15, from: 23 });
    expect(dealFromLimits({ limitMin: 0, turnMin: 12, from: null })).toMatchObject({ day: null, stretch: 10, from: null });
    expect([21.5, 22.4, 0.5, 23.5].map(nearestLateFrom)).toEqual([21, 22.5, 0, 23]);
  });

  it('says what it gives back in a week', () => {
    expect(weeklyGain([{ usual: 84, deal }, { usual: 20, deal }, { usual: 60, deal: { ...deal, day: null } }, { usual: 30, deal: null }])).toBe(378);
  });
});

describe('looking back', () => {
  it('adds up minutes, and drops what is long ago', () => {
    const saved: SavedDeal = { deal, started: '2027-01-12', changedAt: 0 };
    let log = withRecord({ '2026-10-01': {} }, '2027-01-13', 'ig', rec({ spent: 22 * MIN, day: 40 }));
    expect(Object.keys(log)).toEqual(['2027-01-13']);
    log = withRecord(log, '2027-01-14', 'ig', choseInstead(choseInstead(rec({ spent: 8 * MIN, day: 30 }), 'read'), 'read'));
    expect(log['2027-01-14']!.ig!.did).toEqual({ read: 2 });
    expect(minutesOver(log, 'ig', saved, ['2027-01-11', '2027-01-12', '2027-01-13', '2027-01-14'])).toEqual({ used: 30, agreed: 100, days: 3 });
    expect(minutesOver({}, 'ig', { ...saved, deal: { ...deal, day: null } }, ['2027-01-13'])).toEqual({ used: 0, agreed: null, days: 1 });
  });
});

describe('an agreement from the test apps that counted turns', () => {
  const old = { times: 3, minutes: 10, from: 22.5, lock: true } as unknown as Deal;
  it('becomes minutes, without the rule nobody chose', () => {
    expect(baseInMinutes(old)).toEqual(deal);
    expect(baseInMinutes(null)).toBeNull();
    expect(baseInMinutes({ ...old, times: null } as unknown as Deal)).toMatchObject({ day: null, stretch: 10 });
    const kept = dealsInMinutes({ ig: { deal: old, started: '2026-12-26', changedAt: 5, next: { deal: { ...old, times: 4 } as unknown as Deal, day: '2026-12-28' } } });
    expect(kept.ig).toMatchObject({ deal: { day: 30 }, started: '2026-12-26', next: { deal: { day: 40 }, day: '2026-12-28' } });
    // Once is enough: what is in minutes stays as it is.
    expect(dealsInMinutes(kept)).toEqual(kept);
  });

  it('keeps the days that went by', () => {
    const log = logInMinutes({ '2026-12-26': { ig: { used: 2, extra: true, until: 9, times: 3, minutes: 10, emergency: true, did: { read: 1 } } as unknown as DealRecord } });
    expect(log['2026-12-26']!.ig).toEqual({ spent: 20 * MIN, run: 0, left: 0, opens: 2, passed: 2, extras: 1, extra: 10 * MIN, day: 30, emergency: true, did: { read: 1 } });
    expect(logInMinutes(log)).toEqual(log);
  });
});
