import {
  badges,
  clampGoal,
  crownHolders,
  detoxGoal,
  detoxPhase,
  dotFor,
  finaleWeek,
  firstDetoxDay,
  groupStreak,
  hasRoom,
  isGroupDay,
  isResting,
  isStale,
  judgeDay,
  isLeagueCode,
  keepingItUp,
  morningNoteDue,
  leagueFromReferrer,
  nightOwlTamed,
  oldEnough,
  ranking,
  shiftDay,
  roundResult,
  startRound,
  timersAtLevel,
  streak,
  wagerOutcome,
  weekScores,
  weekStartOf,
  weekWinners,
  yesterdaySummary,
  type DayResult,
  type DetoxMember,
} from '../detox';

// Monday 5 October 2026 to Sunday 11 October; Monday 12 October is the next week.
const MON = '2026-10-05';
const day = (n: number) => shiftDay(MON, n);

/** A member who joined on Sunday 4 October, so their day 1 is Monday 5 October. */
function member(id: string, results: (DayResult | null)[], extra: Partial<DetoxMember> = {}): DetoxMember {
  const r: Record<string, DayResult> = {};
  results.forEach((x, i) => {
    if (x) r[day(i)] = x;
  });
  return { id, name: id, joinedDay: day(-1), rounds: [day(0)], results: r, ...extra };
}

describe('the goal: cut down, not stop', () => {
  it('is the usual day minus an hour, or half an hour under two hours', () => {
    expect(detoxGoal(192)).toBe(132);
    expect(detoxGoal(120)).toBe(60);
    expect(detoxGoal(119)).toBe(89);
    expect(detoxGoal(20)).toBe(0);
  });

  it('can be changed, but never above the usual day', () => {
    expect(clampGoal(150, 192)).toBe(150);
    expect(clampGoal(240, 192)).toBe(192);
    expect(clampGoal(-5, 192)).toBe(0);
  });

  it('judges a day against the person’s own goal', () => {
    expect(judgeDay(132, 132)).toBe('kept');
    expect(judgeDay(133, 132)).toBe('bent');
  });
});

describe('the days of a detox', () => {
  it('starts on the first full day after joining', () => {
    expect(firstDetoxDay('2026-10-04')).toBe('2026-10-05');
    expect(firstDetoxDay('2026-10-31')).toBe('2026-11-01');
  });

  it('counts day 1 to 7, then "keeping it"', () => {
    const m = member('a', []);
    expect(detoxPhase(m, day(-1))).toEqual({ kind: 'waiting' });
    expect(detoxPhase(m, day(0))).toEqual({ kind: 'day', n: 1 });
    expect(detoxPhase(m, day(2))).toEqual({ kind: 'day', n: 3 });
    expect(detoxPhase(m, day(6))).toEqual({ kind: 'day', n: 7 });
    expect(detoxPhase(m, day(7))).toEqual({ kind: 'keeping' });
    expect(detoxPhase(m, day(40))).toEqual({ kind: 'keeping' });
  });

  it('can start a new round any time, from tomorrow, once a day', () => {
    const m = startRound(member('a', []), day(9));
    expect(m.rounds).toEqual([day(0), day(10)]);
    expect(detoxPhase(m, day(10))).toEqual({ kind: 'day', n: 1 });
    expect(startRound(m, day(9))).toBe(m);
  });
});

describe('dots', () => {
  it('shows kept, bent and running, and nothing before day 1 or ahead', () => {
    const m = member('a', ['kept', 'bent']);
    expect(dotFor(m, day(-1), day(2))).toBeNull();
    expect(dotFor(m, day(0), day(2))).toBe('kept');
    expect(dotFor(m, day(1), day(2))).toBe('bent');
    expect(dotFor(m, day(2), day(2))).toBe('running');
    expect(dotFor(m, day(3), day(2))).toBeNull();
  });

  it('is resting after two finished days without data', () => {
    const m = member('a', ['kept', null, null]);
    expect(isResting(m, day(2))).toBe(false);
    expect(isResting(m, day(3))).toBe(true);
    expect(dotFor(m, day(3), day(3))).toBe('resting');
    expect(dotFor(m, day(1), day(3))).toBe('resting');
  });

  it('is not resting just because day 1 only began yesterday', () => {
    expect(isResting(member('a', []), day(1))).toBe(false);
  });
});

describe('points', () => {
  const a = member('a', ['kept', 'kept', 'bent']);
  const b = member('b', ['kept', 'bent', 'kept']);
  const c = member('c', ['kept', null, 'kept']);

  it('gives 1 per day kept and +1 on a group day', () => {
    expect(isGroupDay([a, b, c], day(0))).toBe(true);
    // Day 1: c has no data (resting that day); a kept, b bent → no group day.
    expect(isGroupDay([a, b, c], day(1))).toBe(false);
    const scores = weekScores([a, b, c], MON, day(3));
    expect(scores.find((s) => s.id === 'a')).toMatchObject({ kept: 2, groupBonus: 1, points: 3 });
    expect(scores.find((s) => s.id === 'b')).toMatchObject({ kept: 2, groupBonus: 1, points: 3 });
    expect(scores.find((s) => s.id === 'c')).toMatchObject({ kept: 2, groupBonus: 1, points: 3 });
  });

  it('needs at least two people with data for a group day', () => {
    expect(isGroupDay([a, c], day(1))).toBe(false);
  });

  it('counts only finished days: today is still running', () => {
    expect(weekScores([a], MON, day(0))[0]!.points).toBe(0);
    expect(weekScores([a], MON, day(1))[0]!.kept).toBe(1);
  });

  it('starts again at zero on Monday', () => {
    const late = member('a', ['kept', 'kept', 'kept', 'kept', 'kept', 'kept', 'kept', 'kept']);
    expect(weekStartOf(day(7))).toBe('2026-10-12');
    expect(weekScores([late], weekStartOf(day(7)), day(7))[0]!.points).toBe(0);
    expect(weekScores([late], weekStartOf(day(8)), day(8))[0]!.points).toBe(1);
  });
});

describe('the weekly finale', () => {
  it('is shown on Monday, for the week that just ended', () => {
    expect(finaleWeek('2026-10-12')).toBe(MON);
    expect(finaleWeek('2026-10-13')).toBeNull();
  });

  it('ranks by points, with ties sharing a place', () => {
    const r = ranking([
      { id: 'a', name: 'Sanne', points: 5, kept: 5, groupBonus: 0 },
      { id: 'b', name: 'Joris', points: 7, kept: 6, groupBonus: 1 },
      { id: 'c', name: 'Ali', points: 5, kept: 4, groupBonus: 1 },
    ]);
    expect(r.map((x) => [x.name, x.place])).toEqual([['Joris', 1], ['Ali', 2], ['Sanne', 2]]);
  });

  it('crowns the winner, shares the crown on a tie, and nobody without a point', () => {
    const s = (id: string, points: number) => ({ id, name: id, points, kept: points, groupBonus: 0 });
    expect(weekWinners([s('a', 7), s('b', 5)])).toEqual(['a']);
    expect(weekWinners([s('a', 6), s('b', 6), s('c', 2)])).toEqual(['a', 'b']);
    expect(weekWinners([s('a', 0), s('b', 0)])).toEqual([]);
  });

  it('keeps the crown with the last winners until a later week has its own', () => {
    const a = member('a', ['kept', 'kept', 'kept']);
    const b = member('b', ['kept', 'bent', 'bent']);
    expect(crownHolders([a, b], '2026-10-12')).toEqual(['a']);
    // The week after: nobody kept anything, so a keeps the crown.
    expect(crownHolders([a, b], '2026-10-19')).toEqual(['a']);
  });

  it('settles the wager on whoever is in that place, never with money', () => {
    const s = (id: string, points: number) => ({ id, name: id, points, kept: points, groupBonus: 0 });
    expect(wagerOutcome({ place: 'last', does: 'buys the coffee' }, [s('a', 7), s('b', 3), s('c', 3)])).toEqual({ ids: ['b', 'c'], does: 'buys the coffee' });
    expect(wagerOutcome({ place: 'first', does: 'picks the film' }, [s('a', 7), s('b', 3)])).toEqual({ ids: ['a'], does: 'picks the film' });
    expect(wagerOutcome({ place: 'last', does: 'x' }, [s('a', 0), s('b', 0)])).toBeNull();
  });
});

describe('streaks', () => {
  it('counts kept days in a row up to yesterday', () => {
    expect(streak(member('a', ['kept', 'kept', 'kept']), day(3)).days).toBe(3);
    expect(streak(member('a', ['kept', 'kept', 'kept']), day(2)).days).toBe(2);
  });

  it('lets one joker a week carry a bent day, and says so', () => {
    const s = streak(member('a', ['kept', 'bent', 'kept', 'kept']), day(4));
    expect(s.days).toBe(3);
    expect(s.jokerDays).toEqual([day(1)]);
  });

  it('breaks on a second bent day in the same week', () => {
    expect(streak(member('a', ['kept', 'bent', 'kept', 'bent', 'kept']), day(5)).days).toBe(1);
  });

  it('gives a new joker on Monday', () => {
    const s = streak(member('a', ['kept', 'bent', 'kept', 'kept', 'kept', 'kept', 'kept', 'bent', 'kept']), day(9));
    expect(s.days).toBe(7);
    expect(s.jokerDays).toEqual([day(1), day(7)]);
  });

  it('ends on a day without any data', () => {
    expect(streak(member('a', ['kept', null, 'kept']), day(3)).days).toBe(1);
  });

  it('counts group days in a row', () => {
    const a = member('a', ['kept', 'kept', 'kept', 'bent', 'kept']);
    const b = member('b', ['kept', 'kept', 'kept', 'kept', 'kept']);
    expect(groupStreak([a, b], day(3))).toBe(3);
    expect(groupStreak([a, b], day(4))).toBe(0);
    expect(groupStreak([a, b], day(5))).toBe(1);
  });
});

describe('badges', () => {
  it('earns first day, 7 of 7, group day, three group days and a comeback', () => {
    const a = member('a', ['kept', 'kept', 'kept', 'kept', 'kept', 'kept', 'kept']);
    const b = member('b', ['kept', 'kept', 'kept', 'bent', 'kept', null, null]);
    expect(badges(a, [a, b], day(7))).toEqual(['first-kept', 'seven-of-seven', 'group-day', 'group-three']);
    expect(badges(b, [a, b], day(7))).toEqual(['first-kept', 'group-day', 'group-three', 'comeback']);
  });

  it('gives 7 of 7 only once all seven days are finished', () => {
    const a = member('a', ['kept', 'kept', 'kept', 'kept', 'kept', 'kept', 'kept']);
    expect(badges(a, [a], day(6))).not.toContain('seven-of-seven');
  });

  it('shows night owl when the phone earned it: a week with nothing after the evening block', () => {
    const nights = Object.fromEntries(Array.from({ length: 7 }, (_, i) => [day(i), true]));
    expect(nightOwlTamed(nights, day(7))).toBe(true);
    expect(nightOwlTamed({ ...nights, [day(3)]: false }, day(7))).toBe(false);
    const a = member('a', ['kept'], { deviceBadges: ['night-owl'] });
    expect(badges(a, [a], day(1))).toContain('night-owl');
  });
});

describe('friendly lines', () => {
  const me = member('me', ['bent', 'kept']);
  const sanne = member('Sanne', ['kept', 'kept']);
  const joris = member('Joris', ['kept', 'kept']);
  const ali = member('Ali', ['kept', 'bent']);

  it('names the friends keeping it up today, never you', () => {
    expect(keepingItUp([me, sanne, joris, ali], 'me', day(2))).toEqual(['Sanne', 'Joris']);
  });

  it('sums up yesterday, with the longest streak of 3 or more', () => {
    const long = member('Joris', ['kept', 'kept', 'kept', 'kept', 'kept']);
    const s = yesterdaySummary([member('a', ['bent', 'kept', 'kept', 'kept', 'kept']), member('b', ['kept', 'kept', 'kept', 'kept', 'bent']), long], day(5));
    expect(s.kept).toBe(2);
    expect(s.of).toBe(3);
    expect(s.best).toEqual({ name: 'Joris', days: 5 });
  });
});

describe('the morning note', () => {
  // Wednesday 7 October: yesterday is Tuesday, index 1.
  const at = (hour: number) => new Date(`${day(2)}T${String(hour).padStart(2, '0')}:30:00`);
  const all = [member('me', ['kept', 'kept']), member('Sanne', ['kept', 'bent'])];
  const partly = [member('me', ['kept', 'kept']), member('Sanne', ['kept'])];

  it('goes out in the morning only, never in the evening', () => {
    expect(morningNoteDue(at(5), null, all)).toBe(false);
    expect(morningNoteDue(at(7), null, all)).toBe(true);
    expect(morningNoteDue(at(12), null, all)).toBe(false);
    expect(morningNoteDue(at(21), null, all)).toBe(false);
  });

  it('goes out once a day', () => {
    expect(morningNoteDue(at(8), day(2), all)).toBe(false);
    expect(morningNoteDue(at(8), day(1), all)).toBe(true);
  });

  it('waits for every friend’s yesterday until 10:00', () => {
    expect(morningNoteDue(at(8), null, partly)).toBe(false);
    expect(morningNoteDue(at(10), null, partly)).toBe(true);
  });

  it('says nothing when there is nothing about yesterday', () => {
    expect(morningNoteDue(at(10), null, [member('me', [])])).toBe(false);
  });
});

describe('joining and leaving', () => {
  it('is for 16 and over', () => {
    expect(oldEnough(15)).toBe(false);
    expect(oldEnough(16)).toBe(true);
    expect(oldEnough(Number.NaN)).toBe(false);
  });

  it('has room for up to six', () => {
    expect(hasRoom({ members: Array.from({ length: 5 }, (_, i) => member(String(i), [])) })).toBe(true);
    expect(hasRoom({ members: Array.from({ length: 6 }, (_, i) => member(String(i), [])) })).toBe(false);
  });

  it('forgets someone after 30 days without a sign of life', () => {
    expect(isStale('2026-10-01', '2026-10-30')).toBe(false);
    expect(isStale('2026-10-01', '2026-10-31')).toBe(true);
  });
});

describe('the league code', () => {
  it('reads the code from Google Play’s install referrer', () => {
    expect(leagueFromReferrer('league=K7MQ2XRA')).toBe('K7MQ2XRA');
    expect(leagueFromReferrer('utm_source=x&league=K7MQ2XRA')).toBe('K7MQ2XRA');
    expect(leagueFromReferrer('ref=abc')).toBeNull();
    expect(leagueFromReferrer('league=K7MQ0XRA')).toBeNull();
    expect(leagueFromReferrer(null)).toBeNull();
    expect(isLeagueCode('ABCDEFGH')).toBe(true);
  });
});

describe('after day 7', () => {
  it('counts the round’s kept days', () => {
    const m = member('a', ['kept', 'bent', 'kept', 'kept', null, 'kept', 'kept']);
    expect(roundResult(m, day(0), day(7))).toEqual({ kept: 5, finished: 7 });
    expect(roundResult(m, day(0), day(3))).toEqual({ kept: 2, finished: 3 });
  });

  it('keeps going at the level of the detox: timers at what the apps took, never higher', () => {
    const perDay: Record<string, number>[] = [{ ig: 30, tt: 50 }, { ig: 40, tt: 70 }, { ig: 20 }];
    expect(timersAtLevel(['ig', 'tt'], perDay, { ig: 45, tt: 30 })).toEqual({ ig: 30, tt: 30 });
    expect(timersAtLevel(['ig', 'yt'], perDay, {})).toEqual({ ig: 30, yt: 5 });
    expect(timersAtLevel(['ig'], [], { ig: 45 })).toEqual({ ig: 45 });
  });
});
