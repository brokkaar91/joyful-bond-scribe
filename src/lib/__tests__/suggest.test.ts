import type { DeepPauseSchedule } from '../deepPause';
import { answered, coversLate, easierSuggestion, kindAllowed, maySuggest, nightSuggestion, pastNights, stillOpen, type SuggestionState } from '../suggest';
import type { Interval } from '../usage';

const NOW = new Date(2026, 11, 22, 9, 0);
const DAY = 86_400_000;
const at = (daysAgo: number, h: number, m = 0) => new Date(2026, 11, 22 - daysAgo, h, m).getTime();
const use = (pkg: string, start: number, min: number): Interval => ({ pkg, start, end: start + min * 60_000 });
const moment = (fromHour: number, toHour: number, enabled = true): DeepPauseSchedule => ({
  id: 'm', label: 'Night', days: [0, 1, 2, 3, 4, 5, 6], fromHour, toHour, packages: ['tt'], unbreakable: false, enabled,
});

describe('night', () => {
  const late = [use('tt', at(1, 23, 50), 50), use('tt', at(3, 23, 10), 10), use('tt', at(4, 23, 30), 12)];

  it('counts the night that just ended first', () => {
    expect(pastNights(NOW)[0]).toEqual({ from: at(1, 23), to: at(0, 6) });
    expect(pastNights(new Date(2026, 11, 22, 1, 0))[0]).toEqual({ from: at(2, 23), to: at(1, 6) });
  });
  it('comes after three late nights, with last night’s end', () => {
    expect(nightSuggestion(late, ['ig', 'tt'], [], NOW)).toEqual({ kind: 'night', packageName: 'tt', until: at(0, 0, 40), nights: 3 });
  });
  it('knows when last night was not one of them', () => {
    const s = nightSuggestion([...late.slice(1), use('tt', at(5, 23, 30), 12)], ['tt'], [], NOW);
    expect(s).toMatchObject({ kind: 'night', until: null });
  });
  it('stays away after two nights, for short looks, other apps and time before 23:00', () => {
    expect(nightSuggestion(late.slice(0, 2), ['tt'], [], NOW)).toBeNull();
    expect(nightSuggestion(late, ['ig'], [], NOW)).toBeNull();
    expect(nightSuggestion([1, 2, 3].map((d) => use('tt', at(d, 22, 30), 35)), ['tt'], [], NOW)).toBeNull();
  });
  it('stays away when a moment covers 23:00', () => {
    expect(nightSuggestion(late, ['tt'], [moment(22.5, 7)], NOW)).toBeNull();
    expect(coversLate([moment(0, 24)])).toBe(true);
    expect(coversLate([moment(9, 12), moment(23.5, 7), moment(22, 7, false)])).toBe(false);
  });
});

describe('easier', () => {
  const days = (...m: number[]) => m.map((min, i) => ({ key: `2026-12-1${i}`, perPackage: { ig: min }, total: min + 60 }));

  it('comes after five days under 70% of the limit', () => {
    expect(easierSuggestion(days(20, 20, 38, 22, 25, 40, 10), ['ig'], { ig: 40 })).toEqual({ kind: 'easier', packageName: 'ig', from: 40, to: 30 });
    expect(easierSuggestion(days(20, 20, 38, 22, 35, 40, 10), ['ig'], { ig: 40 })).toBeNull();
  });
  it('never makes a limit someone would have gone over', () => {
    expect(easierSuggestion(days(9, 9, 9, 9, 9, 9, 9), ['ig'], { ig: 15 })).toBeNull();
    expect(easierSuggestion(days(4, 4, 4, 4, 4, 4, 4), ['ig'], { ig: 15 })).toMatchObject({ to: 5 });
  });
  it('leaves free apps, small limits and apps nobody opens alone', () => {
    expect(easierSuggestion(days(1, 1, 1, 1, 1, 1, 1), ['ig'], {})).toBeNull();
    expect(easierSuggestion(days(1, 1, 1, 1, 1, 1, 1), ['ig'], { ig: 10 })).toBeNull();
    expect(easierSuggestion(days(0, 0, 0, 0, 0, 0, 0), ['ig'], { ig: 40 })).toBeNull();
  });
});

describe('how often', () => {
  const open: SuggestionState = { shownAt: NOW.getTime(), open: { kind: 'easier', packageName: 'ig', from: 40, to: 30 }, quiet: {} };

  it('at most one a week; after no, that kind four weeks not', () => {
    expect(maySuggest(open, NOW.getTime() + 6 * DAY)).toBe(false);
    expect(maySuggest(open, NOW.getTime() + 7 * DAY)).toBe(true);
    const no = answered(open, false, NOW.getTime());
    expect(no.open).toBeNull();
    expect(kindAllowed(no, 'easier', NOW.getTime() + 27 * DAY)).toBe(false);
    expect(kindAllowed(no, 'easier', NOW.getTime() + 28 * DAY)).toBe(true);
    expect(kindAllowed(no, 'night', NOW.getTime())).toBe(true);
    expect(answered(open, true, NOW.getTime()).quiet).toEqual({});
  });
  it('is gone the next day, or when it no longer fits', () => {
    expect(stillOpen(open, NOW, { ig: 40 }, [], ['ig'])).not.toBeNull();
    expect(stillOpen(open, new Date(NOW.getTime() + DAY), { ig: 40 }, [], ['ig'])).toBeNull();
    expect(stillOpen(open, NOW, { ig: 20 }, [], ['ig'])).toBeNull();
    expect(stillOpen(open, NOW, { ig: 40 }, [], [])).toBeNull();
  });
});
