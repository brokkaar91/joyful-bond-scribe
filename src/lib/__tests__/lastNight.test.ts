import { lastNightWindow, lateNight } from '../lastNight';

const at = (d: number, h: number, m = 0) => new Date(2026, 9, d, h, m).getTime();
const pull = (pkg: string) => pkg !== 'podcasts';

describe('lastNightWindow', () => {
  it('is last night after 05:00, and the night before while it is still night', () => {
    expect(lastNightWindow(new Date(2026, 9, 6, 14))).toEqual({ start: at(5, 21), late: at(5, 23), end: at(6, 5) });
    expect(lastNightWindow(new Date(2026, 9, 6, 2))).toEqual({ start: at(4, 21), late: at(4, 23), end: at(5, 5) });
  });
});

describe('lateNight', () => {
  const now = new Date(2026, 9, 6, 14);

  it('finds the pull app open latest after 23:00', () => {
    const intervals = [
      { pkg: 'instagram', start: at(5, 22), end: at(5, 23, 30) },
      { pkg: 'tiktok', start: at(6, 0, 10), end: at(6, 0, 48) },
      { pkg: 'podcasts', start: at(6, 1), end: at(6, 2) },
    ];
    expect(lateNight(intervals, pull, now)).toEqual({ pkg: 'tiktok', end: at(6, 0, 48) });
  });

  it('says nothing when the last use was before 23:00, or in the daytime', () => {
    expect(lateNight([{ pkg: 'instagram', start: at(5, 21, 30), end: at(5, 22, 50) }], pull, now)).toBeNull();
    expect(lateNight([{ pkg: 'instagram', start: at(6, 9), end: at(6, 10) }], pull, now)).toBeNull();
  });

  it('cuts a session that ran past 05:00 at the end of the night', () => {
    expect(lateNight([{ pkg: 'tiktok', start: at(6, 4), end: at(6, 6) }], pull, now)).toEqual({ pkg: 'tiktok', end: at(6, 5) });
  });
});
