import { inTimeWindow } from '../day';
import { isSessionActive, nextWindow, startSession, type DeepPauseSchedule } from '../deepPause';

const NOW = new Date(2026, 8, 21, 10, 0); // Monday

describe('"Quiet time"', () => {
  it('lasts as long as was picked', () => {
    const s = startSession({ label: 'Quiet time', minutes: 50, packages: ['com.instagram.android'], unbreakable: false, now: NOW });
    expect(s.endsAt - s.startedAt).toBe(50 * 60_000);
    expect(isSessionActive(s, NOW)).toBe(true);
    expect(isSessionActive(s, new Date(NOW.getTime() + 51 * 60_000))).toBe(false);
    expect(isSessionActive(null, NOW)).toBe(false);
  });
});

/**
 * Audit probes: which window runs or comes next must be right around midnight,
 * on every weekday and across a daylight-saving change.
 */
function schedule(over: Partial<DeepPauseSchedule> = {}): DeepPauseSchedule {
  return { id: 's', label: 'Study', days: [1, 2, 3, 4, 5], fromHour: 9, toHour: 17, packages: ['*'], unbreakable: false, enabled: true, ...over };
}

const SHAPES: DeepPauseSchedule[] = [
  schedule(),
  schedule({ days: [0, 1, 2, 3, 4, 5, 6], fromHour: 22, toHour: 7 }),
  schedule({ days: [5, 6], fromHour: 23, toHour: 2.5 }),
  schedule({ days: [0], fromHour: 20, toHour: 0 }),
  schedule({ days: [6], fromHour: 0, toHour: 6 }),
  schedule({ days: [3], fromHour: 13, toHour: 12 }),
];

/** The same question, answered the long way: by the clock on the wall and the day it started on. */
function isOnByTheClock(s: DeepPauseSchedule, now: Date): boolean {
  const wraps = s.fromHour > s.toHour;
  const h = now.getHours() + now.getMinutes() / 60;
  const day = wraps && h < s.toHour ? (now.getDay() + 6) % 7 : now.getDay();
  return s.enabled && s.days.includes(day) && inTimeWindow(now, s.fromHour, s.toHour);
}

describe.each([
  ['an ordinary week', new Date(2026, 8, 21)],
  ['the week clocks go back (25 Oct 2026)', new Date(2026, 9, 22)],
  ['the week clocks go forward (29 Mar 2026)', new Date(2026, 2, 26)],
])('set times in %s', (_name, start) => {
  it.each(SHAPES.map((s) => [`${s.days.join('')} ${s.fromHour}-${s.toHour}`, s] as const))('%s: runs exactly when the clock says so', (_label, s) => {
    for (let i = 0; i < 8 * 48; i++) {
      const now = new Date(start.getFullYear(), start.getMonth(), start.getDate(), 0, i * 30);
      expect({ at: now.toString(), on: nextWindow(s, now)?.active ?? false }).toEqual({ at: now.toString(), on: isOnByTheClock(s, now) });
    }
  });
});

describe('nextWindow', () => {
  it('finds a night that started yesterday and is still running', () => {
    const win = nextWindow(schedule({ days: [0, 1, 2, 3, 4, 5, 6], fromHour: 22, toHour: 7 }), new Date(2026, 8, 23, 6, 30))!;
    expect(win).toMatchObject({ active: true, end: new Date(2026, 8, 23, 7) });
  });
  it('a Friday-only night still holds early Saturday, not early Friday', () => {
    const fri = schedule({ days: [5], fromHour: 22, toHour: 7 });
    expect(nextWindow(fri, new Date(2026, 8, 26, 3))?.active).toBe(true);
    expect(nextWindow(fri, new Date(2026, 8, 25, 3))?.active).toBe(false);
  });
  it('finds the next one after the weekend, and none when it is off or has no days', () => {
    expect(nextWindow(schedule(), new Date(2026, 8, 25, 20))?.start).toEqual(new Date(2026, 8, 28, 9));
    expect(nextWindow(schedule({ enabled: false }), NOW)).toBeNull();
    expect(nextWindow(schedule({ days: [] }), NOW)).toBeNull();
  });
});
