import { FIRST_DEAL, NOTHING_YET, type Deal, type DealLog, type DealRecord, type SavedDeal } from '../deal';
import { dayMark, monthOf, type AgreedApp } from '../month';
import type { DayUsage } from '../usage';

const deal: Deal = FIRST_DEAL;
const since = (started: string, d: Deal = deal): SavedDeal => ({ deal: d, started, changedAt: 0 });
const day = (key: string, perPackage: Record<string, number> = {}, total = 180): DayUsage => ({ key, perPackage, total });
/** So many minutes that day, of the thirty that were agreed. */
const spent = (minutes: number, more: Partial<DealRecord> = {}): DealRecord => ({ ...NOTHING_YET, spent: minutes * 60_000, day: 30, ...more });

describe('how one app went on one day', () => {
  it('is kept within the sentence, half with something extra, and empty when the shield was plainly off', () => {
    const saved = since('2027-01-01');
    expect(dayMark(saved, spent(30), 30, '2027-01-10')).toBe('kept');
    expect(dayMark(saved, spent(30, { emergency: true }), 40, '2027-01-10')).toBe('half');
    expect(dayMark(saved, spent(35, { extras: 1, extra: 5 * 60_000 }), 35, '2027-01-10')).toBe('half');
    expect(dayMark(saved, undefined, 0, '2027-01-10')).toBe('kept');
    expect(dayMark(saved, undefined, 95, '2027-01-10')).toBe('empty');
    // A few minutes over is how Android counts, not a broken word.
    expect(dayMark(saved, spent(30), 36, '2027-01-10')).toBe('kept');
  });

  it('goes by what was agreed that day, not by the sentence of today', () => {
    const stricter = since('2027-01-01', { ...deal, day: 5 });
    expect(dayMark(stricter, spent(30), 30, '2027-01-10')).toBe('kept');
  });

  it('promises nothing for an app without a maximum, and leaves room for a night that runs into the next day', () => {
    expect(dayMark(since('2027-01-01', { ...deal, day: null }), undefined, 300, '2027-01-10')).toBe('kept');
    expect(dayMark(since('2027-01-01', { ...deal, from: null }), spent(30), 55, '2027-01-10')).toBe('kept');
  });
});

describe('the month', () => {
  const now = new Date(2027, 0, 14, 15);
  const apps: AgreedApp[] = [{ pkg: 'ig', saved: since('2027-01-04') }, { pkg: 'tt', saved: since('2027-01-08') }];
  const usage = Array.from({ length: 13 }, (_, i) => day(`2027-01-${String(i + 1).padStart(2, '0')}`, { ig: 20, tt: 10 }));
  const log: DealLog = {
    '2027-01-06': { ig: spent(20, { emergency: true }) },
    '2027-01-07': { ig: spent(20, { did: { read: 2 } }) },
    '2027-01-09': { ig: spent(20, { did: { read: 1, walk: 1 } }), tt: spent(10) },
    '2027-01-14': { ig: spent(10, { did: { read: 1 } }) },
  };

  it('has a shield for every day since the day after the first agreement', () => {
    const m = monthOf({ apps, log, usage, now });
    expect(m.days).toHaveLength(31);
    // The first of January 2027 is a Friday: four empty places.
    expect(m.lead).toBe(4);
    const mark = (d: number) => m.days[d - 1]!.mark;
    expect([mark(3), mark(4), mark(5), mark(6), mark(7), mark(13), mark(14), mark(15)]).toEqual([null, null, 'kept', 'half', 'kept', 'kept', 'today', 'ahead']);
    expect([m.kept, m.counted]).toEqual([8, 9]);
    expect(m.did).toEqual([{ id: 'read', times: 4 }, { id: 'walk', times: 1 }]);
  });

  it('lets the hardest app of a day decide', () => {
    const over = usage.map((d) => (d.key === '2027-01-10' ? day(d.key, { ig: 20, tt: 200 }) : d));
    expect(monthOf({ apps, log, usage: over, now }).days[9]!.mark).toBe('empty');
  });

  it('says nothing about a day Android knows nothing of, unless we do', () => {
    const m = monthOf({ apps, log, usage: [], now });
    expect(m.days.filter((d) => d.mark === 'kept' || d.mark === 'half').map((d) => d.day)).toEqual([6, 7, 9]);
  });

  it('goes back a month, also from January, and is up late with you', () => {
    const before = monthOf({ apps: [{ pkg: 'ig', saved: since('2026-12-20') }], log: {}, usage: [day('2026-12-30', { ig: 5 })], now, back: 1 });
    expect(before.first.getMonth()).toBe(11);
    expect([before.kept, before.counted]).toEqual([1, 1]);
    // Half past two at night on the first of February is still the last day of January.
    const late = monthOf({ apps, log, usage, now: new Date(2027, 1, 1, 2, 30) });
    expect(late.first.getMonth()).toBe(0);
    expect(late.days[30]!.mark).toBe('today');
  });
});
