import {
  activePackages,
  daysLabel,
  SCHEDULE_TEMPLATES,
  TEMPLATE_ORDER,
  coveredHours,
  daySegments,
  scheduleProblem,
  windowHours,
  describeWindow,
  nextWindow,
  isScheduleActive,
  isSessionActive,
  remainingMs,
  startSession,
  type DeepPauseSchedule,
} from '../deepPause';

const NOW = new Date(2026, 8, 21, 10, 0); // Monday

describe('sessions', () => {
  it('starts a session of the chosen length', () => {
    const s = startSession({
      label: 'Study session',
      minutes: 50,
      packages: ['com.instagram.android'],
      unbreakable: true,
      now: NOW,
    });
    expect(s.endsAt - s.startedAt).toBe(50 * 60_000);
    expect(isSessionActive(s, NOW)).toBe(true);
    expect(isSessionActive(s, new Date(NOW.getTime() + 51 * 60_000))).toBe(false);
    expect(remainingMs(s, new Date(NOW.getTime() + 10 * 60_000))).toBe(40 * 60_000);
  });

  it('never reports negative time left', () => {
    const s = startSession({ label: 'x', minutes: 25, packages: [], unbreakable: false, now: NOW });
    expect(remainingMs(s, new Date(NOW.getTime() + 60 * 60_000))).toBe(0);
  });

  it('treats no session as inactive', () => {
    expect(isSessionActive(null, NOW)).toBe(false);
  });
});

describe('schedules', () => {
  const studyMornings: DeepPauseSchedule = {
    id: 's1',
    label: 'Study mornings',
    days: [1, 2, 3, 4, 5],
    fromHour: 9,
    toHour: 12,
    packages: ['com.instagram.android'],
    unbreakable: false,
    enabled: true,
  };

  const sleep: DeepPauseSchedule = {
    id: 's2',
    label: 'Sleep',
    days: [0, 1, 2, 3, 4, 5, 6],
    fromHour: 23,
    toHour: 7,
    packages: ['com.tiktok'],
    unbreakable: true,
    enabled: true,
  };

  it('is active inside its window on its own days', () => {
    expect(isScheduleActive(studyMornings, NOW)).toBe(true);
    expect(isScheduleActive(studyMornings, new Date(2026, 8, 21, 13))).toBe(false);
    // 2026-09-25 is a Friday, the 26th a Saturday, the 27th a Sunday.
    expect(isScheduleActive(studyMornings, new Date(2026, 8, 25, 10))).toBe(true);
    expect(isScheduleActive(studyMornings, new Date(2026, 8, 26, 10))).toBe(false);
    expect(isScheduleActive(studyMornings, new Date(2026, 8, 27, 10))).toBe(false);
  });

  it('is off when disabled', () => {
    expect(isScheduleActive({ ...studyMornings, enabled: false }, NOW)).toBe(false);
  });

  it('handles a window that runs past midnight', () => {
    expect(isScheduleActive(sleep, new Date(2026, 8, 21, 23, 30))).toBe(true);
    expect(isScheduleActive(sleep, new Date(2026, 8, 22, 3, 0))).toBe(true);
    expect(isScheduleActive(sleep, new Date(2026, 8, 22, 8, 0))).toBe(false);
  });

  it('attributes a wrapped window to the day it started on', () => {
    // A Saturday-only night schedule must still block at 02:00 on Sunday.
    const satNight: DeepPauseSchedule = { ...sleep, days: [6] };
    expect(isScheduleActive(satNight, new Date(2026, 8, 26, 23, 30))).toBe(true);
    expect(isScheduleActive(satNight, new Date(2026, 8, 27, 2, 0))).toBe(true);
    expect(isScheduleActive(satNight, new Date(2026, 8, 25, 23, 30))).toBe(false);
  });

  it('collects the packages covered right now', () => {
    const session = startSession({
      label: 'now',
      minutes: 25,
      packages: ['com.youtube'],
      unbreakable: false,
      now: NOW,
    });
    const out = activePackages(session, [studyMornings, sleep], NOW);
    expect([...out.packages].sort()).toEqual(['com.instagram.android', 'com.youtube']);
    // Nothing unbreakable is running at 10:00 on a Monday.
    expect(out.unbreakable).toBe(false);
  });

  it('is unbreakable as soon as one active source is', () => {
    const out = activePackages(null, [sleep], new Date(2026, 8, 21, 23, 30));
    expect(out.unbreakable).toBe(true);
  });

  it('covers nothing when nothing is running', () => {
    const out = activePackages(null, [studyMornings], new Date(2026, 8, 21, 20));
    expect(out.packages.size).toBe(0);
  });
});

describe('nextWindow and describeWindow', () => {
  const bedtime = {
    id: 'bed',
    label: 'Bedtime',
    days: [0, 1, 2, 3, 4, 5, 6],
    fromHour: 22,
    toHour: 7,
    packages: [],
    unbreakable: false,
    enabled: true,
  };
  const workday = { ...bedtime, id: 'work', label: 'Workday', days: [1, 2, 3, 4, 5], fromHour: 9, toHour: 17 };

  it('finds a night window that started yesterday and is still running', () => {
    const now = new Date(2026, 8, 23, 6, 30); // Wednesday 06:30
    const win = nextWindow(bedtime, now)!;
    expect(win.active).toBe(true);
    expect(win.end.getHours()).toBe(7);
    expect(describeWindow(win, now)).toBe('On now · until 07:00');
  });

  it('counts down to a window starting within three hours', () => {
    const now = new Date(2026, 8, 23, 20, 50);
    expect(describeWindow(nextWindow(bedtime, now), now)).toBe('Starts in 1 h 10 min · 22:00');
  });

  it('names tomorrow and later weekdays', () => {
    const wedEvening = new Date(2026, 8, 23, 20, 0);
    expect(describeWindow(nextWindow(workday, wedEvening), wedEvening)).toBe('Tomorrow 09:00 – 17:00');
    const friEvening = new Date(2026, 8, 25, 20, 0);
    expect(describeWindow(nextWindow(workday, friEvening), friEvening)).toBe('Mon 09:00 – 17:00');
  });

  it('says Off for a schedule that is switched off', () => {
    const now = new Date(2026, 8, 23, 12, 0);
    expect(nextWindow({ ...workday, enabled: false }, now)).toBeNull();
    expect(describeWindow(null, now)).toBe('Off');
  });
});

describe('daySegments', () => {
  const bedtime = {
    id: 'bed',
    label: 'Bedtime',
    days: [1, 2, 3, 4, 5],
    fromHour: 22,
    toHour: 7,
    packages: [],
    unbreakable: false,
    enabled: true,
  };

  it('splits a night window over the two days it touches', () => {
    // Monday: the evening part only (Sunday is not in the schedule).
    expect(daySegments([bedtime], new Date(2026, 8, 21))).toEqual([{ id: 'bed', from: 22, to: 24 }]);
    // Saturday: only the morning part, from Friday night.
    expect(daySegments([bedtime], new Date(2026, 8, 26))).toEqual([{ id: 'bed', from: 0, to: 7 }]);
  });

  it('leaves out schedules that are off', () => {
    expect(daySegments([{ ...bedtime, enabled: false }], new Date(2026, 8, 22))).toEqual([]);
  });
});

describe('coveredHours', () => {
  it('adds up what is covered and counts an overlap once', () => {
    expect(coveredHours([])).toBe(0);
    expect(coveredHours([{ from: 0, to: 7 }, { from: 9, to: 12 }, { from: 23, to: 24 }])).toBe(11);
    expect(coveredHours([{ from: 9, to: 12 }, { from: 10, to: 14 }, { from: 11, to: 12 }])).toBe(5);
  });

  it('never goes past a whole day', () => {
    expect(coveredHours([{ from: 0, to: 24 }, { from: 0, to: 24 }])).toBe(24);
  });
});

describe('scheduleProblem and windowHours', () => {
  const ok = { label: 'Study', days: [1], fromHour: 9, toHour: 12, packages: ['a'] };

  it('accepts a complete block', () => {
    expect(scheduleProblem(ok)).toBeNull();
  });

  it('names the first thing missing', () => {
    expect(scheduleProblem({ ...ok, label: '  ' })).toBe('Give it a name');
    expect(scheduleProblem({ ...ok, days: [] })).toBe('Pick at least one day');
    expect(scheduleProblem({ ...ok, toHour: 9 })).toBe('Start and end are the same time');
    expect(scheduleProblem({ ...ok, packages: [] })).toBe('Pick at least one app');
  });

  it('counts night windows across midnight', () => {
    expect(windowHours(9, 17)).toBe(8);
    expect(windowHours(22, 7)).toBe(9);
  });
});

describe('activePackages with overlapping sessions', () => {
  const now = new Date(2026, 8, 23, 21, 0);
  const focus = { id: 'f', label: 'Focus', startedAt: now.getTime() - 60_000, endsAt: now.getTime() + 90 * 60_000, packages: ['insta'], unbreakable: false };
  const strict = { id: 's', label: 'Strict mode', startedAt: now.getTime() - 60_000, endsAt: now.getTime() + 30 * 60_000, packages: ['tiktok'], unbreakable: true };

  it('counts every running session, so a strict block inside a longer Focus is enforced', () => {
    const r = activePackages([focus, strict], [], now);
    expect([...r.packages].sort()).toEqual(['insta', 'tiktok']);
    expect(r.unbreakable).toBe(true);
  });

  it('still accepts a single session', () => {
    expect(activePackages(focus, [], now).unbreakable).toBe(false);
  });
});

describe('templates and daysLabel', () => {
  it('names common day sets in words', () => {
    expect(daysLabel([1, 2, 3, 4, 5])).toBe('Weekdays');
    expect(daysLabel([0, 1, 2, 3, 4, 5, 6])).toBe('Every day');
    expect(daysLabel([6, 0])).toBe('Weekends');
    expect(daysLabel([0])).toBe('Sun');
    expect(daysLabel([0, 1, 3])).toBe('Mon Wed Sun');
  });

  it('gives every template a valid block and at least one app group', () => {
    for (const key of TEMPLATE_ORDER) {
      const tpl = SCHEDULE_TEMPLATES[key];
      expect(scheduleProblem({ ...tpl, packages: ['x'] })).toBeNull();
      expect(tpl.groups.length).toBeGreaterThan(0);
    }
  });
});
