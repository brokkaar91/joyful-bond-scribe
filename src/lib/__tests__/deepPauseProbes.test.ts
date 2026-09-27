import {
  activePackages,
  daySegments,
  isScheduleActive,
  isScheduleLocked,
  nextWindow,
  type DeepPauseSchedule,
} from '../deepPause';

/**
 * Audit probes: the three views of a schedule (is it on now, which window is
 * running or next, which part of today it colours) must always agree, around
 * midnight, on every weekday and across a daylight-saving change.
 */
function schedule(over: Partial<DeepPauseSchedule> = {}): DeepPauseSchedule {
  return {
    id: 's',
    label: 'Block',
    days: [1, 2, 3, 4, 5],
    fromHour: 9,
    toHour: 17,
    packages: ['com.instagram.android'],
    unbreakable: false,
    enabled: true,
    ...over,
  };
}

const SHAPES: DeepPauseSchedule[] = [
  schedule(),
  schedule({ days: [0, 1, 2, 3, 4, 5, 6], fromHour: 22, toHour: 7 }),
  schedule({ days: [5, 6], fromHour: 23, toHour: 2 }),
  schedule({ days: [0], fromHour: 20, toHour: 0 }),
  schedule({ days: [6], fromHour: 0, toHour: 6 }),
  schedule({ days: [3], fromHour: 13, toHour: 12 }),
];

/** Every half hour from `start` for `days` days. */
function* steps(start: Date, days: number): Generator<Date> {
  for (let i = 0; i < days * 48; i++) {
    yield new Date(start.getFullYear(), start.getMonth(), start.getDate(), 0, i * 30);
  }
}

describe.each([
  ['an ordinary week', new Date(2026, 8, 21)],
  ['the week clocks go back (25 Oct 2026)', new Date(2026, 9, 22)],
  ['the week clocks go forward (29 Mar 2026)', new Date(2026, 2, 26)],
])('schedules in %s', (_name, start) => {
  it.each(SHAPES.map((s) => [`${s.days.join('')} ${s.fromHour}-${s.toHour}`, s] as const))(
    '%s: "on now" and the running window agree',
    (_label, s) => {
      for (const now of steps(start, 8)) {
        const win = nextWindow(s, now);
        expect({ at: now.toString(), active: isScheduleActive(s, now) }).toEqual({
          at: now.toString(),
          active: !!win?.active,
        });
      }
    },
  );

  it.each(SHAPES.map((s) => [`${s.days.join('')} ${s.fromHour}-${s.toHour}`, s] as const))(
    '%s: the day bar covers the hour exactly when the block is on',
    (_label, s) => {
      for (const now of steps(start, 8)) {
        const h = now.getHours() + now.getMinutes() / 60;
        const inBar = daySegments([s], now).some((seg) => h >= seg.from && h < seg.to);
        expect({ at: now.toString(), inBar }).toEqual({ at: now.toString(), inBar: isScheduleActive(s, now) });
      }
    },
  );
});

describe('night windows and weekdays', () => {
  it('a Friday-only night block still holds early Saturday, not early Friday', () => {
    const fri = schedule({ days: [5], fromHour: 22, toHour: 7 });
    expect(isScheduleActive(fri, new Date(2026, 8, 26, 3, 0))).toBe(true); // Sat 03:00
    expect(isScheduleActive(fri, new Date(2026, 8, 25, 3, 0))).toBe(false); // Fri 03:00
  });

  it('a Sunday night block holds into Monday morning', () => {
    const sun = schedule({ days: [0], fromHour: 22, toHour: 7 });
    expect(isScheduleActive(sun, new Date(2026, 8, 28, 6, 59))).toBe(true); // Mon
    expect(isScheduleActive(sun, new Date(2026, 8, 28, 7, 0))).toBe(false);
  });
});

describe('isScheduleLocked', () => {
  it('locks only a strict block inside its window', () => {
    const strict = schedule({ unbreakable: true });
    const wedNoon = new Date(2026, 8, 23, 12, 0);
    const wedEvening = new Date(2026, 8, 23, 20, 0);
    expect(isScheduleLocked(strict, wedNoon)).toBe(true);
    expect(isScheduleLocked(strict, wedEvening)).toBe(false);
    expect(isScheduleLocked(schedule(), wedNoon)).toBe(false);
    expect(isScheduleLocked({ ...strict, enabled: false }, wedNoon)).toBe(false);
  });

  it('a strict night block stays locked after midnight', () => {
    const night = schedule({ days: [3], fromHour: 22, toHour: 7, unbreakable: true });
    expect(isScheduleLocked(night, new Date(2026, 8, 24, 2, 0))).toBe(true); // Thu 02:00
  });
});

describe('activePackages', () => {
  it('an expired session covers nothing, even when it was strict', () => {
    const now = new Date(2026, 8, 23, 12, 0);
    const old = {
      id: 'x',
      label: 'x',
      startedAt: now.getTime() - 2 * 3_600_000,
      endsAt: now.getTime() - 1,
      packages: ['a'],
      unbreakable: true,
    };
    const out = activePackages([old], [], now);
    expect(out.packages.size).toBe(0);
    expect(out.unbreakable).toBe(false);
  });
});
