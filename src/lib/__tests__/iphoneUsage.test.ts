import { mayShareMinutes, usageByDay } from '../iphoneUsage';

const at = (day: number, hour: number) => new Date(2026, 11, day, hour).getTime();
const day = (d: number) => ({ key: `2026-12-${d}`, start: new Date(2026, 11, d), end: new Date(2026, 11, d + 1) });
const min = 60_000;

describe('minutes on an iPhone', () => {
  it('puts every hour of use in its own day', () => {
    const [first, second] = usageByDay(
      [
        { id: 'com.burbn.instagram', start: at(21, 9), ms: 12 * min },
        { id: 'com.burbn.instagram', start: at(21, 23), ms: 8 * min },
        { id: 'com.zhiliaoapp.musically', start: at(21, 23), ms: 5 * min },
        { id: 'com.burbn.instagram', start: at(22, 0), ms: 30 * min },
        { id: 'com.burbn.instagram', start: at(23, 0), ms: 30 * min },
      ],
      [day(21), day(22)],
    );
    expect(first).toEqual({ key: '2026-12-21', total: 25, perPackage: { 'com.burbn.instagram': 20, 'com.zhiliaoapp.musically': 5 } });
    expect(second).toEqual({ key: '2026-12-22', total: 30, perPackage: { 'com.burbn.instagram': 30 } });
  });

  it('leaves ScreenLimit itself out, and rounds only at the end', () => {
    const [only] = usageByDay(
      [
        { id: 'com.getscreenlimit.app', start: at(21, 9), ms: 40 * min },
        { id: 'a', start: at(21, 9), ms: 0.4 * min },
        { id: 'a', start: at(21, 10), ms: 0.4 * min },
        { id: 'a', start: at(21, 11), ms: 0.4 * min },
      ],
      [day(21)],
    );
    expect(only).toEqual({ key: '2026-12-21', total: 1, perPackage: { a: 1 } });
  });

  it('has a day without use, and no count of openings it does not know', () => {
    expect(usageByDay([], [day(21)])).toEqual([{ key: '2026-12-21', total: 0, perPackage: {} }]);
  });

  it('promises them only where Apple shares them', () => {
    expect(['NL', 'BE', 'DE', 'FR', 'AT', 'nl'].every(mayShareMinutes)).toBe(true);
    expect(['GB', 'CH', 'US', 'CA', 'NO'].some(mayShareMinutes)).toBe(false);
    // Unknown: say what can happen, the phone answers for itself.
    expect(mayShareMinutes(null)).toBe(true);
  });
});
