import {
  FIRST_DEAL, NOTHING_YET, NO_OTHERS, allToday, breathSeconds, changeDeal, choseInstead, closesAt, dealDay, dealDayStart, dealForGoal, dealFromLimits, dealNow, dealOn, firstOwn, fromTomorrow, hasRule, isHeld, isLooser,
  leaveApp, leftMs, leftToday, minutesOver, nearestLateFrom, opensAt, ownMax, passShield, stepDay, stepThrough, suggestDeal, together, weeklyGain, wholeLog, withOwn, withRecord, withRule,
  type AppToday, type Deal, type DealInput, type DealNow, type DealRecord, type Others, type SavedDeal,
} from '../deal';
import { oneDeal, oneLog, type OldDeals } from '../dealOld';

const MIN = 60_000;
/** 30 minutes together, to keep the sums short. */
const deal: Deal = { ...FIRST_DEAL, day: 30 };
/** Thursday 14 January 2027. */
const at = (h: number, m = 0, s = 0, day = 14) => new Date(2027, 0, day, h, m, s);
const APP: Omit<AppToday, 'deal'> = { pkg: 'ig', record: NOTHING_YET, others: NO_OTHERS, since: null };
const now = (over: Partial<DealInput> & { now: Date }): DealNow => dealNow({ ...APP, deal, quiet: null, closesNext: null, doneUntil: null, unlockedUntil: null, ...over });
const rec = (over: Partial<DealRecord>): DealRecord => ({ ...NOTHING_YET, ...over });
const others = (over: Partial<Others>): Others => ({ ...NO_OTHERS, ...over });

describe('the day of an agreement', () => {
  it('starts at 06:00, so midnight hands out nothing new', () => {
    expect(dealDay(at(1, 0, 0, 15))).toBe('2027-01-14');
    expect(dealDay(at(6, 0, 0, 15))).toBe('2027-01-15');
    expect(dealDayStart(at(1, 0, 0, 15))).toEqual(at(6));
    expect(dealDayStart(at(6))).toEqual(at(6));
  });
});

describe('opening an app', () => {
  it('asks, and says what is left of the minutes of all apps together', () => {
    expect(now({ now: at(14) })).toEqual({ kind: 'ask', left: 30 * MIN, more: false });
    expect(now({ now: at(14), record: rec({ spent: 5 * MIN, left: at(13).getTime() }), others: others({ spent: 7 * MIN }) })).toEqual({ kind: 'ask', left: 18 * MIN, more: false });
    expect(now({ now: at(14), deal: { ...deal, day: null }, record: rec({ spent: 300 * MIN }) })).toEqual({ kind: 'ask', left: null, more: false });
  });

  it('asks nothing within a minute of leaving, and again after it', () => {
    const record = rec({ spent: 3 * MIN, run: 3 * MIN, left: at(14).getTime(), opens: 1 });
    // What is left of the ten minutes, but no longer than that one minute.
    expect(now({ now: at(14, 0, 40), record })).toEqual({ kind: 'open', until: at(14, 1).getTime(), why: 'visit' });
    expect(now({ now: at(14, 1), record })).toMatchObject({ kind: 'ask', left: 27 * MIN, more: false });
  });

  it('is used up with only seconds left, whichever app they were in', () => {
    expect(now({ now: at(14), others: others({ spent: 29.6 * MIN }) })).toMatchObject({ kind: 'extra', of: 'day' });
    expect(now({ now: at(14), others: others({ spent: 29 * MIN }) }).kind).toBe('ask');
  });
});

describe('an own maximum within the total', () => {
  const own = withOwn(deal, 'ig', 10);

  it('closes that app, and leaves the others their minutes', () => {
    const record = rec({ spent: 10 * MIN });
    expect(now({ now: at(14), deal: own, record: rec({ spent: 4 * MIN }) })).toMatchObject({ kind: 'ask', left: 6 * MIN });
    expect(now({ now: at(14), deal: own, record })).toEqual({ kind: 'extra', of: 'own', wait: 30, more: false });
    expect(now({ now: at(14), deal: own, pkg: 'tt', others: others({ spent: 10 * MIN }) })).toMatchObject({ kind: 'ask', left: 20 * MIN });
  });

  it('never gives more than the total still has', () => {
    expect(now({ now: at(14), deal: own, others: others({ spent: 27 * MIN }) })).toMatchObject({ kind: 'ask', left: 3 * MIN });
    // Both are gone: then it is about the total, because every app is closed.
    expect(now({ now: at(14), deal: own, record: rec({ spent: 10 * MIN }), others: others({ spent: 20 * MIN }) })).toMatchObject({ of: 'day' });
  });

  it('of nothing keeps it closed, and one as large as the total says nothing', () => {
    expect(now({ now: at(14), deal: withOwn(deal, 'ig', 0) })).toEqual({ kind: 'closed', why: 'never', until: null });
    expect([ownMax(withOwn(deal, 'ig', 30), 'ig'), ownMax(own, 'ig'), ownMax(own, 'tt')]).toEqual([null, 10, null]);
    expect(withOwn(own, 'ig', null)).toEqual(deal);
    expect([firstOwn(deal), firstOwn({ ...deal, day: 60 }), firstOwn({ ...deal, day: null })]).toEqual([10, 20, 20]);
  });

  it('works without a total too', () => {
    const only = { ...own, day: null };
    expect(leftMs({ ...APP, deal: only, record: rec({ spent: 4 * MIN }) }, at(14).getTime())).toBe(6 * MIN);
    expect(hasRule({ ...only, lock: true }, 'lock', ['ig'])).toBe(true);
    expect(hasRule({ ...deal, day: null, lock: true }, 'lock', ['ig'])).toBe(false);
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

  it('ends sooner when the day, its own maximum, the night or a set time does', () => {
    expect(inside(rec({ spent: 26 * MIN }))(14, 1)).toMatchObject({ until: at(14, 4).getTime() });
    expect(inside(rec({ spent: 26 * MIN }))(14, 4)).toEqual({ kind: 'extra', of: 'day', wait: 30, more: true });
    expect(inside(rec({ spent: 7 * MIN }), withOwn(deal, 'ig', 10))(14, 1)).toMatchObject({ until: at(14, 3).getTime() });
    expect(inside(NOTHING_YET, deal, at(14, 5).getTime())(14, 1)).toMatchObject({ until: at(14, 5).getTime() });
    expect(inside(NOTHING_YET, deal, null, at(22, 25))(22, 26)).toMatchObject({ until: at(22, 30).getTime() });
    expect(inside(NOTHING_YET, deal, null, at(22, 25))(22, 30)).toMatchObject({ kind: 'closed', why: 'night', until: at(7, 0, 0, 15).getTime() });
  });

  it('counts only that time: leaving early keeps the rest', () => {
    const left = leaveApp(rec({ opens: 1 }), deal, at(14).getTime(), at(14, 2).getTime());
    expect(left).toMatchObject({ spent: 2 * MIN, run: 2 * MIN, left: at(14, 2).getTime(), day: 30 });
    expect(leftMs({ ...APP, deal, record: left }, at(18).getTime())).toBe(28 * MIN);
    // A clock set back is no time.
    expect(leaveApp(NOTHING_YET, deal, at(14).getTime(), at(13).getTime()).spent).toBe(0);
  });

  it('adds up for the big number, with the visit that goes on', () => {
    const records = [rec({ spent: 8 * MIN, opens: 2 }), rec({ spent: 4 * MIN, opens: 1, extras: 1, extra: 5 * MIN })];
    expect(allToday(deal, records, null, at(14).getTime())).toEqual({ spent: 12 * MIN, left: 23 * MIN, opens: 3, extras: 1 });
    expect(allToday(deal, records, { record: records[0]!, since: at(13, 57).getTime() }, at(14).getTime())).toMatchObject({ spent: 15 * MIN, left: 20 * MIN });
    expect(allToday({ ...deal, day: null }, records, null, at(14).getTime()).left).toBeNull();
  });
});

describe('passing the shield', () => {
  type Pass = DealNow & { kind: 'ask' | 'extra' };
  const pass = (app: Partial<AppToday>, state: DealNow, when = at(14)) => passShield({ ...APP, deal, ...app }, state as Pass, when);

  it('begins a visit, or goes on with the same one', () => {
    const one = pass({ record: rec({ run: 9 * MIN, spent: 9 * MIN }) }, { kind: 'ask', left: 21 * MIN, more: false });
    expect(one).toMatchObject({ run: 0, opens: 1, passed: 1, spent: 9 * MIN, day: 30 });
    expect(now({ now: at(14), record: one })).toMatchObject({ kind: 'open' });
    expect(pass({ record: one }, { kind: 'ask', left: 11 * MIN, more: true })).toMatchObject({ opens: 1, passed: 2 });
  });

  it('gives five whole minutes extra after a wait that grows, whichever app took them before', () => {
    const up = rec({ spent: 30 * MIN + 4000, opens: 3, passed: 3 });
    const waits = [0, 1, 2, 3, 4].map((extras) => now({ now: at(14), record: up, others: others({ extras }) }));
    expect(waits).toEqual([30, 60, 120, 240, 240].map((wait) => ({ kind: 'extra', of: 'day', wait, more: false })));
    const more = pass({ record: up }, { kind: 'extra', of: 'day', wait: 30, more: false });
    expect(leftMs({ ...APP, deal, record: more }, at(14).getTime())).toBe(5 * MIN);
    expect(more).toMatchObject({ extras: 1, opens: 4 });
  });

  it('five minutes are five minutes, when its own maximum and the total are both (nearly) gone', () => {
    const own = withOwn(deal, 'ig', 10);
    const record = rec({ spent: 10 * MIN });
    const o = others({ spent: 18 * MIN });
    const after = pass({ deal: own, record, others: o }, { kind: 'extra', of: 'own', wait: 30, more: false });
    expect(after).toMatchObject({ extras: 1, extraOwn: 5 * MIN, extra: 3 * MIN });
    expect(leftMs({ ...APP, deal: own, record: after, others: o }, at(14).getTime())).toBe(5 * MIN);
    // With enough left in the total only its own is stretched.
    expect(pass({ deal: own, record }, { kind: 'extra', of: 'own', wait: 30, more: false })).toMatchObject({ extra: 0, extraOwn: 5 * MIN });
  });

  it('breathes for a moment, or for as long as the wait', () => {
    expect(breathSeconds({ kind: 'ask', left: MIN, more: false })).toBe(8);
    expect(breathSeconds({ kind: 'extra', of: 'day', wait: 60, more: false })).toBe(60);
  });
});

describe('the rules behind the +', () => {
  it('used up is used up', () => {
    const lock = withRule(deal, 'lock', true);
    expect(now({ now: at(14), deal: lock, record: rec({ spent: 30 * MIN }) })).toEqual({ kind: 'closed', why: 'day', until: at(6, 0, 0, 15).getTime() });
    expect(now({ now: at(1, 0, 0, 15), deal: { ...lock, from: null }, record: rec({ spent: 30 * MIN }) })).toMatchObject({ until: at(6, 0, 0, 15).getTime() });
    expect(now({ now: at(14), deal: withOwn(lock, 'ig', 10), record: rec({ spent: 10 * MIN }) })).toMatchObject({ kind: 'closed', why: 'own' });
  });

  it('at most so many times, all apps together: a visit that goes on is not a new one', () => {
    const d = { ...deal, times: 5 };
    const three = rec({ opens: 3, spent: 10 * MIN, run: 10 * MIN, left: at(14).getTime() });
    const two = others({ opens: 2 });
    expect(now({ now: at(14, 0, 30), deal: d, record: three, others: two })).toEqual({ kind: 'ask', left: 20 * MIN, more: true });
    expect(now({ now: at(14, 5), deal: d, record: three, others: two })).toEqual({ kind: 'extra', of: 'times', wait: 30, more: false });
    expect(now({ now: at(14, 5), deal: { ...d, lock: true }, record: three, others: two })).toMatchObject({ kind: 'closed', why: 'times' });
    // One more, and no extra minutes with it.
    expect(passShield({ ...APP, deal: d, record: three, others: two }, { kind: 'extra', of: 'times', wait: 30, more: false }, at(14, 5))).toMatchObject({ opens: 4, extras: 1, extra: 0 });
  });

  it('closed for the night until the hour they chose', () => {
    const d = { ...deal, till: 9 };
    expect(now({ now: at(8), deal: d })).toEqual({ kind: 'closed', why: 'night', until: at(9).getTime() });
    expect(now({ now: at(9), deal: d }).kind).toBe('ask');
    expect(now({ now: at(23), deal: d })).toMatchObject({ why: 'night', until: at(9, 0, 0, 15).getTime() });
    expect([closesAt(d, at(12)), opensAt(d, at(23)), closesAt({ ...d, from: null }, at(12))]).toEqual([at(22, 30), at(9, 0, 0, 15), null]);
    // From midnight, too.
    expect(now({ now: at(0, 30, 0, 15), deal: { ...d, from: 0 } })).toMatchObject({ why: 'night' });
    expect(now({ now: at(23, 30), deal: { ...d, from: 0 } }).kind).toBe('ask');
  });

  it('can be put in and taken out', () => {
    expect(withRule(withRule(deal, 'times', true), 'times', false)).toEqual(deal);
    expect(withRule(deal, 'night', false).from).toBeNull();
    expect(withRule({ ...deal, from: null, till: 9 }, 'night', true)).toMatchObject({ from: 22.5, till: 7 });
  });
});

describe('what goes before the sentence', () => {
  it('the emergency open, never, a set time, done for today, and the night', () => {
    const quiet = { until: at(16).getTime(), strict: false, plan: null };
    const all = { quiet, doneUntil: at(6, 0, 0, 15).getTime() };
    expect(now({ now: at(14), ...all, unlockedUntil: at(14, 10).getTime() })).toEqual({ kind: 'open', until: at(14, 10).getTime(), why: 'emergency' });
    expect(now({ now: at(14), ...all, deal: withOwn(deal, 'ig', 0) })).toEqual({ kind: 'closed', why: 'never', until: null });
    expect(now({ now: at(14), ...all })).toMatchObject({ why: 'quiet' });
    expect(now({ now: at(14), doneUntil: all.doneUntil })).toMatchObject({ why: 'done' });
  });

  it('leaves nothing for today in an app that is closed until tomorrow, but does in one that opens again', () => {
    const moment = (state: DealNow) => ({ ...APP, deal, record: rec({ spent: 10 * MIN }), state });
    expect(leftToday(moment({ kind: 'closed', why: 'night', until: at(7, 0, 0, 15).getTime() }), at(23).getTime())).toBe(0);
    // In the morning of a day that has begun, it opens again.
    expect(leftToday(moment({ kind: 'closed', why: 'night', until: at(7).getTime() }), at(6, 30).getTime())).toBe(20 * MIN);
    expect(leftToday(moment({ kind: 'closed', why: 'quiet', until: 0, quiet: { until: 0, strict: false, plan: null } }), at(14).getTime())).toBe(20 * MIN);
  });
});

describe('changing the sentence', () => {
  const saved: SavedDeal = { deal, started: '2027-01-01', changedAt: at(8).getTime() };

  it('knows what gives more room', () => {
    const own = withOwn(deal, 'ig', 10);
    const looser: [Deal, Deal][] = [
      ...([{ day: 40 }, { day: null }, { stretch: 15 }, { from: 23 }, { from: null }, { till: 6 }] as Partial<Deal>[]).map((p): [Deal, Deal] => [{ ...deal, ...p }, deal]),
      [withOwn(own, 'ig', 15), own],
      [deal, own],
    ];
    for (const [wanted, current] of looser) expect(isLooser(wanted, current)).toBe(true);
    const stricter: Partial<Deal>[] = [{ day: 20 }, { stretch: 5 }, { from: 21 }, { till: 9 }, { times: 5 }, { lock: true }, { own: { ig: 0 } }];
    for (const patch of stricter) {
      expect(isLooser({ ...deal, ...patch }, deal)).toBe(false);
      expect(isLooser(deal, { ...deal, ...patch })).toBe(true);
    }
  });

  it('holds stricter at once, and looser from tomorrow once an app was opened today', () => {
    expect(changeDeal(saved, { ...deal, day: 20 }, true, at(14))).toEqual({ saved: { ...saved, deal: { ...deal, day: 20 }, changedAt: at(14).getTime(), before: deal }, waits: false });
    expect(changeDeal(saved, { ...deal, day: 60 }, false, at(14)).waits).toBe(false);
    const { saved: next, waits } = changeDeal(saved, { ...deal, day: 60, lock: true, own: { ig: 10 } }, true, at(14));
    expect(waits).toBe(true);
    // What is stricter in the same change counts today.
    expect(dealOn(next, '2027-01-14')).toEqual({ ...deal, lock: true, own: { ig: 10 } });
    expect(dealOn(next, '2027-01-15')).toEqual({ ...deal, day: 60, lock: true, own: { ig: 10 } });
    expect(changeDeal({ ...saved, deal: { ...deal, from: null } }, { ...deal, day: 60, from: 23 }, true, at(14)).saved.deal).toMatchObject({ day: 30, from: 23, till: 7 });
  });

  it('waits at night too', () => {
    expect(isHeld(saved, false, at(23))).toBe(true);
    expect(isHeld({ ...saved, deal: { ...deal, till: 9 } }, false, at(8))).toBe(true);
    expect(isHeld(saved, false, at(14))).toBe(false);
  });

  it('can be put back for five minutes, but not looser than it was', () => {
    const slip = changeDeal(saved, { ...deal, day: 5 }, true, at(14)).saved;
    expect(changeDeal(slip, deal, true, at(14, 4))).toMatchObject({ saved: { deal }, waits: false });
    expect(changeDeal(slip, { ...deal, day: 60 }, true, at(14, 4)).waits).toBe(true);
    expect(changeDeal(slip, deal, true, at(14, 6)).waits).toBe(true);
    // Putting it back does not start those five minutes again.
    const back = changeDeal(slip, deal, true, at(14, 4)).saved;
    expect(back.changedAt).toBe(at(14).getTime());
  });

  it('can be agreed on for tomorrow', () => {
    const next = fromTomorrow(saved, { ...deal, day: 20 }, at(23));
    expect([dealOn(next, '2027-01-14').day, dealOn(next, '2027-01-15').day]).toEqual([30, 20]);
  });

  it('goes through round numbers, up to no maximum', () => {
    expect([stepDay(30, true), stepDay(30, false), stepDay(240, true), stepDay(null, true), stepDay(null, false), stepDay(5, false), stepDay(45, true)]).toEqual([40, 25, null, null, 240, 5, 50]);
    expect([stepThrough([3, 4, 6], 4, true), stepThrough([3, 4, 6], 6, true), stepThrough([3, 4, 6], 3, false), stepThrough([3, 4, 6], 5, false)]).toEqual([6, 6, 3, 4]);
  });
});

describe('a first sentence', () => {
  it('is half of what they do now, in a time in one go that fits', () => {
    expect(suggestDeal(164)).toMatchObject({ day: 75, stretch: 10, from: 22.5, till: 7, lock: false, own: {} });
    expect(suggestDeal(12)).toMatchObject({ day: 10, stretch: 5 });
    expect(suggestDeal(600)).toMatchObject({ day: 240, stretch: 20 });
    expect(suggestDeal(null)).toEqual(FIRST_DEAL);
    expect(dealForGoal(120, null)).toMatchObject({ day: 120, stretch: 15, from: null });
  });

  it('comes close to separate limits', () => {
    expect(dealFromLimits({ limitMin: 95, turnMin: 15, from: 23 })).toMatchObject({ day: 90, stretch: 15, from: 23 });
    expect(dealFromLimits({ limitMin: 0, turnMin: 12, from: null })).toMatchObject({ day: null, stretch: 10, from: null });
    expect([21.6, 22.4, 0.5, 23.6].map(nearestLateFrom)).toEqual([21.5, 22.5, 0, 23.5]);
  });

  it('says what it gives back in a week', () => {
    expect([weeklyGain(84, deal), weeklyGain(20, deal), weeklyGain(60, { ...deal, day: null }), weeklyGain(60, null)]).toEqual([378, 0, 0, 0]);
  });
});

describe('looking back', () => {
  const apps = { ig: '2027-01-12', tt: '2027-01-12' };
  it('adds up the minutes of all apps, and drops what is long ago', () => {
    const saved: SavedDeal = { deal, started: '2027-01-12', changedAt: 0 };
    let log = withRecord({ '2026-10-01': {} }, '2027-01-13', 'ig', rec({ spent: 22 * MIN, day: 40 }));
    expect(Object.keys(log)).toEqual(['2027-01-13']);
    log = withRecord(log, '2027-01-14', 'ig', choseInstead(choseInstead(rec({ spent: 8 * MIN, day: 30 }), 'read'), 'read'));
    log = withRecord(log, '2027-01-14', 'tt', rec({ spent: 5 * MIN, day: 30 }));
    expect(log['2027-01-14']!.ig!.did).toEqual({ read: 2 });
    expect(together(Object.values(log['2027-01-14']!)).spent).toBe(13 * MIN);
    expect(minutesOver(log, saved, apps, ['2027-01-11', '2027-01-12', '2027-01-13', '2027-01-14'])).toEqual({ used: 35, agreed: 100, days: 3 });
    expect(minutesOver({}, { ...saved, deal: { ...deal, day: null } }, apps, ['2027-01-13'])).toEqual({ used: 0, agreed: null, days: 1 });
  });
});

describe('coming from an agreement for each app', () => {
  const minutes = { day: 30, stretch: 10, from: 22.5, early: null, times: null, longer: false, lock: false };
  const old = (deals: Record<string, object>): OldDeals => ({ base: null, deals: Object.fromEntries(Object.entries(deals).map(([p, d]) => [p, { deal: { ...minutes, ...d }, started: '2026-12-26', changedAt: 5 }])) }) as OldDeals;

  it('makes one of them, with their minutes together', () => {
    const one = oneDeal(old({ ig: {}, tt: { day: 20, stretch: 5, from: 0, early: 9 }, yt: {} }), ['ig', 'tt'], at(14))!;
    expect(one).toMatchObject({ started: '2026-12-26', changedAt: 5, deal: { day: 50, stretch: 5, from: 22.5, till: 9, times: null, lock: false, own: {} } });
    expect(oneDeal(old({ ig: { day: null }, tt: {} }), ['ig', 'tt'], at(14))!.deal.day).toBeNull();
    expect(oneDeal(old({ ig: {} }), ['yt'], at(14))).toBeNull();
  });

  it('keeps an app closed that was, and used up as strict as all of them were', () => {
    expect(oneDeal(old({ ig: { lock: true }, tt: { day: 0, lock: true } }), ['ig', 'tt'], at(14))!.deal).toMatchObject({ day: 30, lock: true, own: { tt: 0 } });
    expect(oneDeal(old({ ig: { lock: true }, tt: {} }), ['ig', 'tt'], at(14))!.deal.lock).toBe(false);
  });

  it('fills in what a kept day does not say, so no number becomes NaN', () => {
    const { extra, passed, ...half } = { ...NOTHING_YET, spent: 60_000, opens: 2, day: 30 };
    void extra;
    void passed;
    const log = wholeLog({ '2026-12-28': { ig: half as DealRecord, tt: { ...NOTHING_YET, spent: Number.NaN, run: null as unknown as number } } });
    expect(log['2026-12-28']!.ig).toEqual({ ...NOTHING_YET, spent: 60_000, opens: 2, day: 30 });
    expect(log['2026-12-28']!.tt).toEqual(NOTHING_YET);
    expect(together(Object.values(log['2026-12-28']!))).toEqual({ spent: 60_000, extra: 0, opens: 2, extras: 0 });
  });

  it('knows the ones that counted turns, too', () => {
    const turns = { base: null, deals: { ig: { deal: { times: 3, minutes: 10, from: 22.5 }, started: '2026-12-26', changedAt: 5 } } } as unknown as OldDeals;
    expect(oneDeal(turns, ['ig'], at(14))!.deal).toEqual(deal);
    const log = oneLog({ '2026-12-26': { ig: { used: 2, extra: true, times: 3, minutes: 10, emergency: true, did: { read: 1 } }, tt: { used: 0, times: 2, minutes: 10 } } });
    expect(log['2026-12-26']!.ig).toEqual({ spent: 20 * MIN, run: 0, left: 0, opens: 2, passed: 2, extras: 1, extra: 10 * MIN, day: 50, emergency: true, did: { read: 1 } });
  });
});
