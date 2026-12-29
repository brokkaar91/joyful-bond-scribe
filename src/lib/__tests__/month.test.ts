import { FIRST_DEAL, NOTHING_YET, type Covered, type Deal, type DealLog, type DealRecord, type SavedDeal } from '../deal';
import { markOfDay, monthOf, type Pact } from '../month';
import type { DayUsage } from '../usage';

const deal: Deal = FIRST_DEAL;
const since = (started: string, d: Deal = deal, apps: Covered = { ig: started, tt: started }): Pact => ({ saved: { deal: d, started, changedAt: 0 } satisfies SavedDeal, apps });
const day = (key: string, perPackage: Record<string, number> = {}, total = 180): DayUsage => ({ key, perPackage, total });
/** So many minutes that day, of the sixty that were agreed together. */
const spent = (minutes: number, more: Partial<DealRecord> = {}): DealRecord => ({ ...NOTHING_YET, spent: minutes * 60_000, day: 60, ...more });
const D = '2027-01-10';

describe('how one day went, all apps together', () => {
  const pact = since('2027-01-01');
  const mark = (records: Record<string, DealRecord>, measured: Record<string, number> | null, p = pact) => markOfDay(p, Object.keys(records).length > 0 ? { [D]: records } : {}, measured ? day(D, measured) : undefined, D);

  it('is kept within the sentence, half with something extra, and empty when the shield was plainly off', () => {
    expect(mark({ ig: spent(40), tt: spent(20) }, { ig: 40, tt: 20 })).toBe('kept');
    expect(mark({ ig: spent(40, { emergency: true }), tt: spent(20) }, { ig: 50, tt: 20 })).toBe('half');
    expect(mark({ ig: spent(45, { extras: 1, extra: 5 * 60_000 }), tt: spent(20) }, { ig: 45, tt: 20 })).toBe('half');
    expect(mark({}, { ig: 0, tt: 0 })).toBe('kept');
    expect(mark({}, { ig: 90, tt: 60 })).toBe('empty');
    // A few minutes over is how Android counts, not a broken word.
    expect(mark({ ig: spent(40), tt: spent(20) }, { ig: 46, tt: 22 })).toBe('kept');
  });

  it('goes by what was agreed that day, not by the sentence of today', () => {
    expect(mark({ ig: spent(60) }, { ig: 60 }, since('2027-01-01', { ...deal, day: 10 }))).toBe('kept');
  });

  it('promises nothing without a maximum, and leaves room for a night that runs into the next day', () => {
    expect(mark({}, { ig: 300 }, since('2027-01-01', { ...deal, day: null }))).toBe('kept');
    expect(mark({ ig: spent(60) }, { ig: 110 }, since('2027-01-01', { ...deal, from: null }))).toBe('kept');
  });

  it('says nothing about a day before it, or one nobody knows anything of', () => {
    expect(markOfDay(since('2027-01-11'), {}, day(D, { ig: 20 }), D)).toBeNull();
    expect(mark({}, null)).toBeNull();
    // An app that came in later does not count for a day it was not in it yet.
    expect(mark({}, { ig: 20, tt: 200 }, since('2027-01-01', deal, { ig: '2027-01-01', tt: '2027-01-10' }))).toBe('kept');
  });
});

describe('the month', () => {
  const now = new Date(2027, 0, 14, 15);
  const pact = since('2027-01-04');
  const usage = Array.from({ length: 13 }, (_, i) => day(`2027-01-${String(i + 1).padStart(2, '0')}`, { ig: 20, tt: 10 }));
  const log: DealLog = {
    '2027-01-06': { ig: spent(20, { emergency: true }) },
    '2027-01-07': { ig: spent(20, { did: { read: 2 } }) },
    '2027-01-09': { ig: spent(20, { did: { read: 1, walk: 1 } }), tt: spent(10) },
    '2027-01-14': { ig: spent(10, { did: { read: 1 } }) },
  };

  it('has a shield for every day since the day after the agreement', () => {
    const m = monthOf({ pact, log, usage, now });
    expect(m.days).toHaveLength(31);
    // The first of January 2027 is a Friday: four empty places.
    expect(m.lead).toBe(4);
    const mark = (d: number) => m.days[d - 1]!.mark;
    expect([mark(3), mark(4), mark(5), mark(6), mark(7), mark(13), mark(14), mark(15)]).toEqual([null, null, 'kept', 'half', 'kept', 'kept', 'today', 'ahead']);
    expect([m.kept, m.counted]).toEqual([8, 9]);
    expect(m.did).toEqual([{ id: 'read', times: 4 }, { id: 'walk', times: 1 }]);
  });

  it('keeps what the game wrote down when a day was over', () => {
    const settled = { '2027-01-05': 'empty' as const, '2027-01-08': null };
    const m = monthOf({ pact, log, usage, settled, now });
    expect([m.days[4]!.mark, m.days[7]!.mark, m.days[8]!.mark]).toEqual(['empty', null, 'kept']);
  });

  it('says nothing about a day Android knows nothing of, unless we do', () => {
    const m = monthOf({ pact, log, usage: [], now });
    expect(m.days.filter((d) => d.mark === 'kept' || d.mark === 'half').map((d) => d.day)).toEqual([6, 7, 9]);
    expect(monthOf({ pact: null, log: {}, usage, now }).counted).toBe(0);
  });

  it('goes back a month, also from January, and is up late with you', () => {
    const before = monthOf({ pact: since('2026-12-20'), log: {}, usage: [day('2026-12-30', { ig: 5 })], now, back: 1 });
    expect(before.first.getMonth()).toBe(11);
    expect([before.kept, before.counted]).toEqual([1, 1]);
    // Half past two at night on the first of February is still the last day of January.
    const late = monthOf({ pact, log, usage, now: new Date(2027, 1, 1, 2, 30) });
    expect(late.first.getMonth()).toBe(0);
    expect(late.days[30]!.mark).toBe('today');
  });
});
