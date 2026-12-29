import {
  BADGES, NO_STREAK, RANKS, RIVALS, RIVAL_IDS, badgeCount, count, daysToSettle, firstHare, ghostAt, hareMood, hourOf, mergeNews, newGame, nextHare, nextStreak, questNow, questsFor, rankOf, rivalAt, scoreOf, settle, skinsFor, standings, tierOf,
  weekOf, weekShells, weekdayOf, type DayFacts, type Game, type QuestId, type Streak,
} from '../../game/rules';

const facts = (over: Partial<DayFacts> = {}): DayFacts => ({ day: '2027-01-14', mark: 'kept', agreed: 60, used: 45, usual: 150, walked: 0, ideas: 0, shield: 0, first: 12, last: 20, ...over });
const none = () => [] as QuestId[];
const dayN = (n: number) => `2027-01-${String(n).padStart(2, '0')}`;

describe('the shells of a day', () => {
  it('come while it goes on, and for keeping to it when it is over', () => {
    const f = facts({ walked: 3, shield: 31 });
    expect(scoreOf(f, [], false)).toEqual({ kept: 0, spare: 0, walked: 15, shield: 15, quests: 0, total: 30 });
    // A quarter of the minutes was left: a quarter of thirty.
    expect(scoreOf(f, [], true)).toMatchObject({ kept: 50, spare: 8, total: 88 });
    expect(scoreOf(facts({ mark: 'half' }), [], true).total).toBe(20);
    expect(scoreOf(facts({ mark: 'empty', used: 200 }), [], true).total).toBe(0);
    expect(scoreOf(facts({ agreed: null }), [], true).spare).toBe(0);
  });

  it('have a top, so opening an app to walk away from it is no game', () => {
    expect(scoreOf(facts({ walked: 40, shield: 600 }), [], false)).toMatchObject({ walked: 30, shield: 45 });
  });

  it('pay quests, and a little more for all three', () => {
    const three: QuestId[] = ['walk2', 'shield15', 'evening'];
    const f = facts({ walked: 2, shield: 15, last: 20.5 });
    expect(scoreOf(f, three, false).quests).toBe(30);
    expect(scoreOf(f, three, true).quests).toBe(60);
  });
});

describe('the quests', () => {
  it('count, are lost, or are paid when the day is over', () => {
    expect(questNow('walk4', facts({ walked: 3 }), 15)).toMatchObject({ at: 3, goal: 4, done: false });
    expect(questNow('morning', facts({ first: null }), 8)).toMatchObject({ done: false, night: true });
    expect(questNow('morning', facts({ first: 10 }), 11)).toMatchObject({ done: true, night: false });
    expect(questNow('morning', facts({ first: 7.5 }), 11)).toMatchObject({ done: false, lost: true });
    expect(questNow('evening', facts({ last: 20 }), 23)).toMatchObject({ done: false, night: true });
    expect(questNow('evening', facts({ last: 21.2 }), 23)).toMatchObject({ lost: true });
    expect(questNow('spare10', facts({ agreed: 60, used: 45 }), null)).toMatchObject({ done: true });
    expect(questNow('spare10', facts({ agreed: 60, used: 55 }), 12)).toMatchObject({ lost: true });
  });

  it('are three different ones, the same all day, and suit the agreement', () => {
    const is = { hasIdeas: true, nightFrom: 22.5, opensAt: 7, agreed: 60 };
    const seen = new Set<string>();
    for (let n = 1; n <= 31; n++) {
      const three = questsFor(dayN(n), is);
      expect(three).toHaveLength(3);
      expect(new Set(three).size).toBe(3);
      expect(questsFor(dayN(n), is)).toEqual(three);
      three.forEach((q) => seen.add(q));
    }
    expect([...seen].sort()).toEqual(['evening', 'idea', 'morning', 'shield15', 'shield30', 'spare10', 'walk2', 'walk4']);
    for (let n = 1; n <= 31; n++) {
      const strict = questsFor(dayN(n), { hasIdeas: false, nightFrom: 21, opensAt: 9, agreed: 15 });
      expect(strict).not.toEqual(expect.arrayContaining(['idea']));
      expect(strict.some((q) => q === 'evening' || q === 'morning' || q === 'spare10')).toBe(false);
      expect(new Set(strict).size).toBe(strict.length);
    }
  });
});

describe('days in a row', () => {
  const run = (marks: Parameters<typeof nextStreak>[1][], from: Streak = NO_STREAK) => marks.reduce((s, m) => nextStreak(s, m).streak, from);
  it('grow with a day that was kept, and wait for a hard one', () => {
    expect(run(['kept', 'kept', 'half', null, 'kept'])).toMatchObject({ now: 3, best: 3 });
  });

  it('end with a day far past it, unless there is a spare shield', () => {
    expect(run(['kept', 'kept', 'empty'])).toMatchObject({ now: 0, best: 2 });
    const week = run(Array(7).fill('kept'));
    expect(week).toEqual({ now: 7, best: 7, spare: 1, toSpare: 0 });
    expect(nextStreak(week, 'empty')).toEqual({ streak: { now: 7, best: 7, spare: 0, toSpare: 0 }, saved: true });
    expect(run(Array(40).fill('kept')).spare).toBe(2);
    // Nothing to lose is nothing lost.
    expect(nextStreak(NO_STREAK, 'empty')).toEqual({ streak: NO_STREAK, saved: false });
  });
});

describe('ranks', () => {
  it('go up, with a new shell to wear each time', () => {
    expect(rankOf(0)).toMatchObject({ id: 'egg', next: { id: 'hatchling', left: 100, share: 0 } });
    expect(rankOf(225)).toMatchObject({ id: 'hatchling', next: { id: 'beach', left: 125, share: 0.5 } });
    expect(rankOf(99999)).toMatchObject({ id: 'legend', next: null });
    expect(skinsFor(800)).toEqual(['classic', 'sand', 'coral', 'ocean']);
    expect(new Set(RANKS.map((r) => r.skin)).size).toBe(RANKS.length);
  });
});

describe('the race', () => {
  it('has a hare that sprints and sleeps, and a snail that keeps going', () => {
    const hare = [0, 1, 2, 3, 4, 5, 6].map((d) => rivalAt('hare', 400, d, 24));
    const snail = [0, 1, 2, 3, 4, 5, 6].map((d) => rivalAt('snail', 400, d, 24));
    expect(hare).toEqual([136, 232, 248, 248, 256, 336, 400]);
    for (let i = 1; i < 7; i++) expect(snail[i]!).toBeGreaterThan(snail[i - 1]!);
    expect([hareMood(0, 14), hareMood(3, 14), hareMood(6, 14), hareMood(0, 2)]).toEqual(['run', 'sleep', 'run', 'sleep']);
    // Nobody moves at night, and everyone is where they were in the morning.
    expect(rivalAt('hare', 400, 1, 8)).toBe(rivalAt('hare', 400, 0, 23));
  });

  it('puts them in order, with a tie for you, and stands still before a first week begins', () => {
    const all = standings({ mine: 232, hare: 400, weekday: 1, hour: 24, ghost: 90 });
    expect(all.map((r) => r.place)).toEqual([1, 2, 3, 4, 5, 6, 7, 8]);
    expect(all[0]!.id).toBe('me');
    expect(all[1]!.id).toBe('hare');
    for (const id of RIVAL_IDS) {
      expect(rivalAt(id, 400, 4, 8, 4)).toBe(0);
      expect(rivalAt(id, 400, 6, 24, 4)).toBe(Math.round(400 * RIVALS[id].share));
    }
  });

  it('gives a first week that begins on a Friday a hare of three days', () => {
    expect([firstHare('2027-01-11'), firstHare('2027-01-15'), firstHare('2027-01-17')]).toEqual([420, 180, 60]);
  });

  it('is against yourself: he runs as fast as you did', () => {
    let hare = 420;
    for (let i = 0; i < 12; i++) hare = nextHare(hare, 700, 7);
    expect(Math.abs(hare - 700)).toBeLessThan(3);
    // Three days of a hundred are a week of seven hundred.
    expect(nextHare(180, 300, 3)).toBe(Math.round(0.6 * 700 + 0.4 * 252));
    expect(nextHare(150, 0, 7)).toBe(150);
  });

  it('has you, last week, next to you', () => {
    const days = { [dayN(4)]: { mark: 'kept' as const, shells: 80, used: 1, agreed: 1 }, [dayN(5)]: { mark: 'kept' as const, shells: 60, used: 1, agreed: 1 } };
    expect(ghostAt(days, dayN(11), 1, 15.5)).toBe(110);
    expect(ghostAt(days, dayN(18), 1, 15.5)).toBeNull();
  });
});

describe('a game over the days', () => {
  const start = (): Game => newGame(dayN(11)); // a Monday
  const play = (g: Game, from: number, to: number, over: Partial<DayFacts> = {}, today = dayN(to + 1)) =>
    settle(g, Array.from({ length: to - from + 1 }, (_, i) => facts({ day: dayN(from + i), ...over })), none, today);

  it('counts a day once, and tells about it in the morning', () => {
    const { game, news } = play(start(), 11, 11);
    expect(game).toMatchObject({ until: dayN(11), shells: 58, streak: { now: 1 }, counts: { kept: 1, back: 105, nights: 1 } });
    expect(news).toMatchObject({ day: dayN(11), mark: 'kept', shells: 58, streak: { before: 0, after: 1 }, rank: { before: 0, after: 0 }, race: null });
    expect(play(game, 11, 11).news).toBeNull();
    expect(play(game, 11, 11).game.shells).toBe(58);
  });

  it('brings prizes and ranks on the way', () => {
    const { game, news } = play(start(), 11, 13);
    expect(news!.badges).toEqual(expect.arrayContaining([{ id: 'streak', tier: 1 }]));
    expect(game.badges.streak).toBe(1);
    expect(news!.rank).toEqual({ before: 0, after: 1 });
    // Shells of the days, and of the prizes.
    expect(game.shells).toBe(3 * 58 + 25 * news!.badges.length);
  });

  it('ends the race on Monday morning, and the next hare knows how fast you were', () => {
    const { game, news } = play(start(), 11, 17, { walked: 2 });
    expect(news!.race).toMatchObject({ week: dayN(11), mine: 7 * 68, place: 2, hare: 420 });
    expect(game.week).toBe(dayN(18));
    expect(game.counts).toMatchObject({ hare: 1, cups: 0 });
    expect(game.hare).toBe(Math.round(0.6 * 476 + 0.4 * 420));
    expect(weekShells(game, dayN(11))).toBe(476);
    // The prize for the hare comes with it.
    expect(news!.badges).toEqual(expect.arrayContaining([{ id: 'hare', tier: 1 }]));
  });

  it('knows weeks nobody looked at', () => {
    const { game } = play(start(), 11, 12);
    const later = settle(game, [], none, '2027-03-03');
    expect(later.game.week).toBe('2027-03-01');
    expect(later.game.races).toHaveLength(1);
    expect(later.news).toMatchObject({ mark: null, race: { week: dayN(11) } });
  });

  it('has nothing to tell about a day without a word, and loses nothing with it', () => {
    const one = play(start(), 11, 12).game;
    const { game, news } = play(one, 13, 13, { mark: null, used: 0, first: null, last: null });
    expect(news).toBeNull();
    expect(game).toMatchObject({ until: dayN(13), streak: { now: 2 }, counts: { nights: 2 } });
  });

  it('makes one morning of two', () => {
    const a = play(start(), 11, 11);
    const b = play(a.game, 12, 12);
    expect(mergeNews(a.news, b.news)).toMatchObject({ day: dayN(12), shells: 116, streak: { before: 0, after: 2 } });
    expect(mergeNews(null, b.news)).toBe(b.news);
  });

  it('knows which days are over, also at one at night', () => {
    const g = play(start(), 11, 11).game;
    expect(daysToSettle(g, new Date(2027, 0, 14, 9))).toEqual([dayN(12), dayN(13)]);
    expect(daysToSettle(g, new Date(2027, 0, 14, 1))).toEqual([dayN(12)]);
    expect(daysToSettle(g, new Date(2027, 0, 9, 9))).toEqual([]);
    expect(hourOf(new Date(2027, 0, 15, 1, 30))).toBe(25.5);
    expect([weekOf(dayN(17)), weekdayOf(dayN(17)), weekOf(dayN(18))]).toEqual([dayN(11), 6, dayN(18)]);
  });
});

describe('prizes', () => {
  it('have three steps each, and count what only goes up', () => {
    const g = newGame(dayN(11));
    expect(BADGES).toHaveLength(12);
    for (const { steps } of BADGES) expect(steps[0] < steps[1] && steps[1] < steps[2]).toBe(true);
    expect([tierOf('walked', 9), tierOf('walked', 10), tierOf('walked', 260)]).toEqual([0, 1, 3]);
    expect(badgeCount('back', { ...g, counts: { ...g.counts, back: 659 } })).toBe(10);
    const one = count(count(g, 'sundays').game, 'sundays');
    expect(one.won).toEqual([{ id: 'sundays', tier: 1 }]);
    expect(one.game.shells).toBe(25);
  });
});
