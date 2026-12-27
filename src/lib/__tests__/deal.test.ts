import {
  FIRST_DEAL,
  LOOK_MS,
  NO_TURNS,
  changeDeal,
  choseInstead,
  closesAt,
  dealDay,
  dealForGoal,
  dealFromLimits,
  dealMinutes,
  dealNow,
  dealOn,
  fromTomorrow,
  isHeld,
  isLooser,
  leaveTurn,
  nearestLateFrom,
  newTurnsAt,
  resumeTurn,
  suggestDeal,
  takeTurn,
  turnsLeft,
  turnsToday,
  turnsOver,
  weeklyGain,
  withRecord,
  type Deal,
  type DealInput,
  type SavedDeal,
} from '../deal';

const at = (h: number, m = 0, day = 14) => new Date(2027, 0, day, h, m);
const deal: Deal = { times: 3, minutes: 10, from: 22.5, lock: true };
const ask = (p: Partial<DealInput> = {}) =>
  dealNow({ deal, record: NO_TURNS, quiet: null, closesNext: null, doneUntil: null, unlockedUntil: null, now: at(14), ...p });
const used = (n: number, extra = false, until = 0) => ({ used: n, extra, until, times: 3 });

describe('opening an app with an agreement', () => {
  it('asks for a turn, and says how many are left after it', () => {
    expect(ask()).toEqual({ kind: 'ask', turn: 1, left: 2 });
    expect(ask({ record: used(2) })).toEqual({ kind: 'ask', turn: 3, left: 0 });
  });

  it('stays out of the way for as long as the turn lasts', () => {
    const record = takeTurn(NO_TURNS, deal, at(14));
    expect(record).toMatchObject({ used: 1, extra: false });
    expect(ask({ record, now: at(14, 9) })).toEqual({ kind: 'open', until: at(14, 10).getTime(), why: 'turn' });
    expect(ask({ record, now: at(14, 10) })).toEqual({ kind: 'ask', turn: 2, left: 1 });
  });

  it('is closed until the morning when used up is used up', () => {
    expect(ask({ record: used(3) })).toEqual({ kind: 'closed', why: 'used', until: at(6, 0, 15).getTime() });
  });

  it('gives one more when it is not, and only one', () => {
    const soft = { ...deal, lock: false };
    expect(ask({ deal: soft, record: used(3) })).toEqual({ kind: 'extra' });
    const extra = takeTurn(used(3), soft, at(14), true);
    expect(ask({ deal: soft, record: extra, now: at(14, 5) })).toMatchObject({ kind: 'open' });
    expect(ask({ deal: soft, record: extra, now: at(14, 11) })).toMatchObject({ kind: 'closed', why: 'used' });
    expect(turnsLeft(soft, extra)).toBe(0);
  });

  it('never runs out without a maximum, but still asks', () => {
    const often = { ...deal, times: null };
    expect(ask({ deal: often, record: used(17) })).toEqual({ kind: 'ask', turn: 18, left: null });
    expect(turnsLeft(often, used(17))).toBeNull();
    expect(dealMinutes(often)).toBeNull();
  });

  it('is always closed with "not at all", and the emergency open still works', () => {
    const never = { ...deal, times: 0 };
    expect(ask({ deal: never })).toEqual({ kind: 'closed', why: 'never', until: null });
    expect(ask({ deal: never, unlockedUntil: at(14, 8).getTime() })).toEqual({ kind: 'open', until: at(14, 8).getTime(), why: 'emergency' });
  });
});

describe('the night', () => {
  it('closes at the hour of the sentence, until 07:00', () => {
    expect(ask({ now: at(22, 29) })).toMatchObject({ kind: 'ask' });
    expect(ask({ now: at(22, 30) })).toEqual({ kind: 'closed', why: 'late', until: at(7, 0, 15).getTime() });
    expect(ask({ now: at(2, 0, 15) })).toEqual({ kind: 'closed', why: 'late', until: at(7, 0, 15).getTime() });
    expect(ask({ now: at(7, 0, 15) })).toMatchObject({ kind: 'ask', turn: 1 });
  });

  it('ends a turn that is still running', () => {
    const record = takeTurn(NO_TURNS, deal, at(22, 25));
    expect(ask({ record, now: at(22, 26) })).toEqual({ kind: 'open', until: at(22, 30).getTime(), why: 'turn' });
    expect(ask({ record, now: at(22, 31) })).toMatchObject({ kind: 'closed', why: 'late' });
  });

  it('knows midnight and "open late too"', () => {
    expect(ask({ deal: { ...deal, from: 0 }, now: at(23, 59) })).toMatchObject({ kind: 'ask' });
    expect(ask({ deal: { ...deal, from: 0 }, now: at(0, 0, 15) })).toMatchObject({ kind: 'closed', why: 'late' });
    expect(ask({ deal: { ...deal, from: null }, now: at(3) })).toMatchObject({ kind: 'ask' });
    expect(closesAt({ ...deal, from: 0 }, at(14))).toEqual(at(0, 0, 15));
    expect(closesAt({ ...deal, from: null }, at(14))).toBeNull();
  });

  it('counts the small hours with the evening before: no new turns in bed', () => {
    expect(dealDay(at(23, 0))).toBe('2027-01-14');
    expect(dealDay(at(5, 59, 15))).toBe('2027-01-14');
    expect(dealDay(at(6, 0, 15))).toBe('2027-01-15');
    expect(newTurnsAt(at(1, 0, 15))).toEqual(at(6, 0, 15));
  });
});

describe('"Quiet time", set times and "Done for today"', () => {
  const quiet = (until: Date, strict = false) => ({ until: until.getTime(), strict, plan: null });
  it('close the app, also halfway through a turn', () => {
    const record = takeTurn(NO_TURNS, deal, at(14));
    const half = quiet(at(14, 30));
    expect(ask({ record, now: at(14, 2), quiet: half })).toEqual({ kind: 'closed', why: 'quiet', until: at(14, 30).getTime(), quiet: half });
    expect(ask({ record, now: at(14, 2), doneUntil: at(6, 0, 15).getTime() })).toMatchObject({ kind: 'closed', why: 'done' });
  });
  it('are over when they are over', () => {
    expect(ask({ quiet: quiet(at(13), true), doneUntil: at(6).getTime() })).toMatchObject({ kind: 'ask' });
  });
  it('end a turn at the minute the next one begins', () => {
    const record = takeTurn(NO_TURNS, deal, at(14, 55));
    expect(ask({ record, now: at(14, 56), closesNext: at(15).getTime() })).toMatchObject({ kind: 'open', until: at(15).getTime() });
    expect(ask({ record, now: at(14, 56), closesNext: at(18).getTime() })).toMatchObject({ kind: 'open', until: at(15, 5).getTime() });
  });
});

describe('a look', () => {
  const start = at(14).getTime();
  const record = takeTurn(used(1), deal, at(14));
  it('is leaving within a minute of the start: the turn is back, its clock goes on', () => {
    const look = leaveTurn(record, start + LOOK_MS - 1)!;
    expect(look).toMatchObject({ used: 1, look: 'turn', until: at(14, 10).getTime() });
    expect(ask({ record: look, now: at(14, 3) })).toEqual({ kind: 'open', until: at(14, 10).getTime(), why: 'look' });
    expect(ask({ record: look, now: at(14, 10) })).toEqual({ kind: 'ask', turn: 2, left: 1 });
    expect(turnsLeft(deal, look)).toBe(2);
    expect(leaveTurn(record, start + LOOK_MS)).toBeNull();
  });
  it('is a turn after all when they come back while that clock runs', () => {
    const look = leaveTurn(record, start + 20_000)!;
    expect(resumeTurn(look, at(14, 9).getTime())).toEqual({ ...record, look: undefined });
    expect(resumeTurn(look, at(14, 10).getTime())).toBeNull();
    // Nothing to give back or to count twice.
    expect(leaveTurn(look, start + 30_000)).toBeNull();
    expect(resumeTurn(record, start + 30_000)).toBeNull();
    expect(leaveTurn(NO_TURNS, start)).toBeNull();
  });
  it('gives back the one extra as the one extra', () => {
    const extra = takeTurn(used(3), { ...deal, lock: false }, at(14), true);
    const look = leaveTurn(extra, start + 5000)!;
    expect(look).toMatchObject({ used: 3, extra: false, look: 'extra' });
    expect(resumeTurn(look, start + 60_000)).toMatchObject({ used: 4, extra: true });
  });
  it('leaves room for a change of mind: more turns hold at once after only a look', () => {
    const saved: SavedDeal = { deal, started: '2027-01-01', changedAt: 0 };
    const look = leaveTurn(takeTurn(NO_TURNS, deal, at(14)), start + 5000)!;
    expect(changeDeal(saved, { ...deal, times: 5 }, look, at(14, 1)).waits).toBe(false);
  });
});

describe('changing the sentence', () => {
  const saved: SavedDeal = { deal, started: '2027-01-01', changedAt: at(9, 0, 1).getTime() };
  const more = { ...deal, times: 5 };

  it('knows looser from stricter, word by word', () => {
    expect(isLooser(more, deal)).toBe(true);
    expect(isLooser({ ...deal, times: null }, deal)).toBe(true);
    expect(isLooser({ ...deal, from: 0 }, deal)).toBe(true);
    expect(isLooser({ ...deal, from: null }, { ...deal, from: 0 })).toBe(true);
    expect(isLooser({ ...deal, lock: false }, deal)).toBe(true);
    expect(isLooser({ ...deal, times: 1, minutes: 5, from: 21 }, deal)).toBe(false);
    expect(isLooser({ ...deal, times: 0, minutes: 30 }, deal)).toBe(false);
  });

  it('holds at once before the first turn of the day', () => {
    expect(changeDeal(saved, more, NO_TURNS, at(9))).toEqual({ saved: { deal: more, started: '2027-01-01', changedAt: at(9).getTime() }, waits: false });
  });

  it('waits until tomorrow for more room once a turn was used', () => {
    const { saved: next, waits } = changeDeal(saved, more, used(1), at(16));
    expect(waits).toBe(true);
    expect(dealOn(next, '2027-01-14')).toEqual(deal);
    expect(dealOn(next, '2027-01-15')).toEqual(more);
  });

  it('takes the strict half of a mixed change today', () => {
    const { saved: next } = changeDeal(saved, { ...deal, times: 1, minutes: 30 }, used(1), at(16));
    expect(dealOn(next, '2027-01-14')).toMatchObject({ times: 1, minutes: 10 });
    expect(dealOn(next, '2027-01-15')).toMatchObject({ times: 1, minutes: 30 });
  });

  it('does not open the night at night, and "tomorrow" is after this night', () => {
    const { saved: next, waits } = changeDeal(saved, { ...deal, from: null }, NO_TURNS, at(1, 0, 15));
    expect(waits).toBe(true);
    expect(next.next?.day).toBe('2027-01-15');
    expect(isHeld(saved, NO_TURNS, at(23))).toBe(true);
  });

  it('is free at any moment when one more may be taken anyway', () => {
    const soft = { ...saved, deal: { ...deal, lock: false } };
    expect(changeDeal(soft, { ...more, lock: false }, used(3), at(23)).waits).toBe(false);
  });

  it('forgives a slip of the thumb with "not at all", and nothing after that', () => {
    const never = changeDeal(saved, { ...deal, times: 0 }, used(1), at(16)).saved;
    expect(changeDeal(never, deal, used(1), at(16, 2)).waits).toBe(false);
    const later = changeDeal(never, deal, NO_TURNS, at(17));
    expect(later.waits).toBe(true);
    expect(dealOn(later.saved, '2027-01-14').times).toBe(0);
  });

  it('drops a change that was waiting when a stricter one comes', () => {
    const waiting = changeDeal(saved, more, used(1), at(16)).saved;
    const next = changeDeal(waiting, { ...deal, times: 2 }, used(1), at(17));
    expect(next.saved.next).toBeUndefined();
    expect(dealOn(next.saved, '2027-02-01').times).toBe(2);
  });
});

describe('a first sentence', () => {
  it('comes to about half of now', () => {
    expect(suggestDeal(72)).toMatchObject({ times: 3, minutes: 10 });
    expect(suggestDeal(120)).toMatchObject({ times: 4, minutes: 15 });
    expect(suggestDeal(260)).toMatchObject({ times: 6, minutes: 20 });
    expect(suggestDeal(30)).toMatchObject({ times: 3, minutes: 5 });
    for (let now = 10; now < 400; now += 7) expect(dealMinutes(suggestDeal(now))!).toBeLessThanOrEqual(Math.max(5, now / 2));
  });
  it('is the standard one without a measurement', () => {
    expect(suggestDeal(null)).toEqual(FIRST_DEAL);
    expect(suggestDeal(0, 23)).toEqual({ ...FIRST_DEAL, from: 23 });
  });
  it('follows the App limit, the Scroll limit and the evening that were there already', () => {
    expect(dealForGoal(45, 23)).toEqual({ times: 4, minutes: 10, from: 23, lock: true });
    expect(dealFromLimits({ limitMin: 45, turnMin: 15, from: 23 })).toEqual(dealForGoal(45, 23));
    expect(dealFromLimits({ limitMin: 0, turnMin: 15, from: null })).toEqual({ times: null, minutes: 15, from: null, lock: true });
    expect(dealFromLimits({ limitMin: 0, turnMin: 25, from: null }).minutes).toBe(20);
    expect(dealFromLimits({ limitMin: 0, turnMin: 60, from: null }).minutes).toBe(30);
    expect(nearestLateFrom(22.5)).toBe(22.5);
    expect(nearestLateFrom(23.5)).toBe(23);
    expect(nearestLateFrom(0.5)).toBe(0);
    expect(nearestLateFrom(20)).toBe(21);
  });
});

describe('looking back', () => {
  const saved: SavedDeal = { deal, started: '2027-01-12', changedAt: 0 };
  it('counts only the days with an agreement', () => {
    let log = withRecord({}, '2027-01-12', 'ig', used(2));
    log = withRecord(log, '2027-01-14', 'ig', { ...used(4, true), times: 4 });
    expect(turnsOver(log, 'ig', saved, ['2027-01-10', '2027-01-11', '2027-01-12', '2027-01-13', '2027-01-14'])).toEqual({ used: 6, agreed: 3 + 3 + 4, days: 3 });
  });
  it('has nothing to compare with when a day had no maximum', () => {
    const log = withRecord({}, '2027-01-13', 'ig', { used: 9, extra: false, until: 0, times: null });
    expect(turnsOver(log, 'ig', saved, ['2027-01-12', '2027-01-13'])).toEqual({ used: 9, agreed: null, days: 2 });
  });
  it('knows what the agreements come to in a week, against before', () => {
    expect(weeklyGain([{ usual: 70, deal }, { usual: 20, deal }])).toBe(40 * 7); // 30 a day each; the second one gives nothing back
    expect(weeklyGain([{ usual: 70, deal: { ...deal, times: null } }, { usual: 70, deal: null }])).toBe(0);
    expect(weeklyGain([{ usual: 70, deal: { ...deal, times: 0 } }])).toBe(490);
  });
  it('forgets what is older than two months', () => {
    const log = withRecord({ '2026-10-01': { ig: used(1) }, '2026-12-20': { ig: used(1) } }, '2027-01-14', 'ig', used(1));
    expect(Object.keys(log).sort()).toEqual(['2026-12-20', '2027-01-14']);
  });
});

describe('what can still be used today', () => {
  const left = (state: ReturnType<typeof ask>, d: Deal = deal) => turnsToday({ deal: d, record: used(1), state });
  it('is what was not used, also while a set time closes the app for now', () => {
    expect(left(ask({ record: used(1) }))).toBe(2);
    expect(left({ kind: 'closed', why: 'quiet', until: 0, quiet: { until: 0, strict: false, plan: null } })).toBe(2);
  });
  it('is nothing once it is closed until tomorrow', () => {
    expect(left(ask({ record: used(1), now: at(23) }))).toBe(0);
    expect(left(ask({ record: used(1), doneUntil: at(6, 0, 15).getTime() }))).toBe(0);
    expect(left(ask({ record: used(1) }), { ...deal, times: null })).toBeNull();
  });
});

describe('what they do instead', () => {
  const saved: SavedDeal = { deal: { ...deal, instead: 'read' }, started: '2027-01-10', changedAt: 0 };
  it('is no matter of more or less room: it holds at once, also while more room waits', () => {
    const only = { ...deal, instead: 'walk' };
    expect(isLooser(only, saved.deal)).toBe(false);
    expect(changeDeal(saved, only, used(2), at(14))).toEqual({ saved: { deal: only, started: '2027-01-10', changedAt: at(14).getTime() }, waits: false });
    const more = changeDeal(saved, { ...deal, times: 5, instead: 'walk' }, used(2), at(14));
    expect(more.waits).toBe(true);
    expect(more.saved.deal).toEqual({ ...deal, instead: 'walk' });
  });

  it('is counted by what it was, next to the turns of that day', () => {
    const once = choseInstead(used(1), 'read');
    expect(choseInstead(choseInstead(once, 'read'), 'own:gitaar spelen').did).toEqual({ read: 2, 'own:gitaar spelen': 1 });
    // A turn after that keeps it.
    expect(takeTurn(once, deal, at(14))).toMatchObject({ used: 2, did: { read: 1 }, minutes: 10 });
  });
});

describe('a sentence that starts tomorrow, stricter too', () => {
  it('leaves today as it is', () => {
    const saved: SavedDeal = { deal, started: '2027-01-10', changedAt: 0 };
    const next = fromTomorrow(saved, { ...deal, times: 2 }, at(20));
    expect(dealOn(next, dealDay(at(20))).times).toBe(3);
    // Up late: still today.
    expect(dealOn(next, dealDay(at(2, 0, 15))).times).toBe(3);
    expect(dealOn(next, dealDay(at(8, 0, 15))).times).toBe(2);
  });
});
