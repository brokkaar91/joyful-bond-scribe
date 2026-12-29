import { addDays, atHour, dayKey } from '@/lib/day';
import { dealDay } from '@/lib/deal';
import type { DayMark } from '@/lib/month';
import type { SkinId } from '@/turtle/skins';

/**
 * The game (docs/TURTLE.md): the only one you win by putting your phone away.
 * Everything in it comes from what the phone wrote down anyway, and it never
 * takes anything away: shells only add up, a rank stays, and a hard day makes the
 * row of days wait. Only a day far past the agreement ends the row, and a spare
 * shield catches the first one. No people are made up: the rivals are animals,
 * and yourself last week. Pure, so it is tested; ./store keeps it.
 */

// ------------------------------------------------------------------ a day

/** One day of the agreement (it starts at 06:00), as the phone wrote it down. */
export type DayFacts = {
  day: string;
  /** How it went; null when there is nothing to say about it, and while it goes on. */
  mark: DayMark | null;
  /** Minutes, all apps together. `agreed` null: no maximum. */
  agreed: number | null;
  used: number;
  /** Before the agreement these apps took this much a day; 0 when unknown. */
  usual: number;
  /** Chose something else on the shield, and of those how often something of their own list. */
  walked: number;
  ideas: number;
  /** Minutes of "Shield up". */
  shield: number;
  /** The hour an app was first opened (8.5 is 8:30, 25 is one at night), and last. Null: not at all. */
  first: number | null;
  last: number | null;
};

export const SHELLS = { kept: 50, half: 20, spare: 30, walked: 5, /** More than this many times a day brings nothing more. */ mostWalked: 6, quest: 15, allQuests: 15 } as const;
/** "Shield up" brings a shell every two minutes, up to an hour and a half a day. */
const SHIELD_MIN_A_SHELL = 2;
const MOST_SHIELD_MIN = 90;

export type Score = { kept: number; spare: number; walked: number; shield: number; quests: number; total: number };
const NO_SCORE: Score = { kept: 0, spare: 0, walked: 0, shield: 0, quests: 0, total: 0 };

/** The shells of a day. Whether it was kept, and what was left, only counts once it is over. */
export function scoreOf(f: DayFacts, quests: readonly QuestId[], over: boolean): Score {
  const kept = !over ? 0 : f.mark === 'kept' ? SHELLS.kept : f.mark === 'half' ? SHELLS.half : 0;
  const spare = over && f.mark === 'kept' && f.agreed ? Math.round(SHELLS.spare * Math.max(0, 1 - f.used / f.agreed)) : 0;
  const walked = SHELLS.walked * Math.min(SHELLS.mostWalked, f.walked);
  const shield = Math.floor(Math.min(MOST_SHIELD_MIN, f.shield) / SHIELD_MIN_A_SHELL);
  const done = quests.filter((q) => questNow(q, f, over ? null : 0).done).length;
  const forQuests = done * SHELLS.quest + (quests.length > 0 && done === quests.length ? SHELLS.allQuests : 0);
  return { kept, spare, walked, shield, quests: forQuests, total: kept + spare + walked + shield + forQuests };
}

// ------------------------------------------------------------------ three small quests a day

export type QuestId = 'walk2' | 'walk4' | 'idea' | 'shield15' | 'shield30' | 'morning' | 'evening' | 'spare10';
export const MORNING_HOUR = 9;
export const EVENING_HOUR = 21;
const SPARE_MIN = 10;

/** `at` of `goal`. `lost`: not possible any more today. `night`: going well, and paid when the day is over. */
export type QuestNow = { id: QuestId; at: number; goal: number; done: boolean; lost: boolean; night: boolean };

/** `hour`: what time it is (25 is one at night), null for a day that is over. */
export function questNow(id: QuestId, f: DayFacts, hour: number | null): QuestNow {
  const count = (at: number, goal: number): QuestNow => ({ id, at: Math.min(at, goal), goal, done: at >= goal, lost: false, night: false });
  const whole = (good: boolean, sure: boolean): QuestNow => ({ id, at: good && sure ? 1 : 0, goal: 1, done: good && sure, lost: !good, night: good && !sure });
  switch (id) {
    case 'walk2':
      return count(f.walked, 2);
    case 'walk4':
      return count(f.walked, 4);
    case 'idea':
      return count(f.ideas, 1);
    case 'shield15':
      return count(f.shield, 15);
    case 'shield30':
      return count(f.shield, 30);
    case 'morning':
      return whole(f.first === null || f.first >= MORNING_HOUR, hour === null || hour >= MORNING_HOUR);
    case 'evening':
      return whole(f.last === null || f.last < EVENING_HOUR, hour === null);
    case 'spare10':
      return whole(f.agreed === null || f.agreed - f.used >= SPARE_MIN, hour === null);
  }
}

/** Different for every day, and the same every time it is asked. */
function dice(text: string): number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  h = Math.imul(h ^ (h >>> 15), 2246822519);
  return (h ^ (h >>> 13)) >>> 0;
}

/**
 * Today's three: one at the shield, one with the shield up, one that lasts all
 * day. Only what is worth something for this agreement: "not after 21:00" says
 * nothing to who is closed by then.
 */
export function questsFor(day: string, is: { hasIdeas: boolean; nightFrom: number | null; opensAt: number | null; agreed: number | null }): QuestId[] {
  const pick = (from: QuestId[], slot: string): QuestId => from[dice(`${day}|${slot}`) % from.length]!;
  const closedByNine = is.nightFrom !== null && is.nightFrom > 12 && is.nightFrom <= EVENING_HOUR;
  const allDay: QuestId[] = [
    ...(is.opensAt === null || is.opensAt < MORNING_HOUR ? (['morning'] as const) : []),
    ...(closedByNine ? [] : (['evening'] as const)),
    ...(is.agreed !== null && is.agreed >= 2 * SPARE_MIN ? (['spare10'] as const) : []),
  ];
  return [
    pick(is.hasIdeas ? ['walk2', 'walk4', 'idea'] : ['walk2', 'walk4'], 'shield'),
    pick(['shield15', 'shield15', 'shield30'], 'up'),
    pick(allDay.length > 0 ? allDay : ['shield15'], 'day'),
  ].filter((q, i, all) => all.indexOf(q) === i);
}

// ------------------------------------------------------------------ days in a row

/** `toSpare`: days on the way to the next spare shield. */
export type Streak = { now: number; best: number; spare: number; toSpare: number };
export const NO_STREAK: Streak = { now: 0, best: 0, spare: 0, toSpare: 0 };
export const DAYS_A_SPARE = 7;
export const MOST_SPARE = 2;

/** A day kept adds one. Half a day, or one without a word, waits. A day far past the agreement ends it, or takes a spare shield. */
export function nextStreak(s: Streak, mark: DayMark | null): { streak: Streak; saved: boolean } {
  if (mark === 'kept') {
    const now = s.now + 1;
    const earns = s.toSpare + 1 >= DAYS_A_SPARE;
    return { streak: { now, best: Math.max(s.best, now), spare: Math.min(MOST_SPARE, s.spare + (earns ? 1 : 0)), toSpare: earns ? 0 : s.toSpare + 1 }, saved: false };
  }
  if (mark === 'empty' && s.now > 0) {
    return s.spare > 0 ? { streak: { ...s, spare: s.spare - 1 }, saved: true } : { streak: { ...s, now: 0, toSpare: 0 }, saved: false };
  }
  return { streak: s, saved: false };
}

// ------------------------------------------------------------------ ranks

export type RankId = 'egg' | 'hatchling' | 'beach' | 'wave' | 'reef' | 'current' | 'guard' | 'deep' | 'island' | 'legend';
/** From how many shells, and the shell to wear that comes with it. */
export const RANKS: { id: RankId; from: number; skin: SkinId }[] = [
  { id: 'egg', from: 0, skin: 'classic' },
  { id: 'hatchling', from: 100, skin: 'sand' },
  { id: 'beach', from: 350, skin: 'coral' },
  { id: 'wave', from: 800, skin: 'ocean' },
  { id: 'reef', from: 1600, skin: 'sunset' },
  { id: 'current', from: 3000, skin: 'forest' },
  { id: 'guard', from: 5500, skin: 'berry' },
  { id: 'deep', from: 9000, skin: 'night' },
  { id: 'island', from: 15000, skin: 'rose' },
  { id: 'legend', from: 25000, skin: 'gold' },
];

/** `share`: how far to the next one, 1 at the last. */
export function rankOf(shells: number): { at: number; id: RankId; next: { id: RankId; from: number; left: number; share: number } | null } {
  const at = RANKS.reduce((best, r, i) => (shells >= r.from ? i : best), 0);
  const [here, next] = [RANKS[at]!, RANKS[at + 1]];
  return { at, id: here.id, next: next ? { id: next.id, from: next.from, left: next.from - shells, share: (shells - here.from) / (next.from - here.from) } : null };
}

export const skinsFor = (shells: number): SkinId[] => RANKS.filter((r) => shells >= r.from).map((r) => r.skin);

// ------------------------------------------------------------------ the race of the week

export type RivalId = 'whale' | 'hare' | 'puffer' | 'crab' | 'snail' | 'octopus';
/**
 * What each ends the week with, against the hare, and how far they are at the
 * end of each day, Monday first, in percent. The hare sprints and falls asleep,
 * the crab goes sideways, the octopus has eight phones to look at.
 */
export const RIVALS: Record<RivalId, { share: number; pace: readonly number[] }> = {
  whale: { share: 1.15, pace: [12, 26, 40, 55, 69, 84, 100] },
  hare: { share: 1, pace: [34, 58, 62, 62, 64, 84, 100] },
  puffer: { share: 0.82, pace: [6, 30, 34, 60, 66, 92, 100] },
  crab: { share: 0.66, pace: [22, 17, 41, 36, 62, 57, 100] },
  snail: { share: 0.44, pace: [14, 29, 43, 57, 71, 86, 100] },
  octopus: { share: 0.14, pace: [20, 24, 45, 50, 75, 80, 100] },
};
export const RIVAL_IDS = Object.keys(RIVALS) as RivalId[];

/** The hare's shells for a first week, and what he never goes under or over. */
const FIRST_HARE = 420;
const HARE_RANGE = [150, 1600] as const;
const clamp = (n: number, [low, high]: readonly [number, number]) => Math.min(high, Math.max(low, n));

/** The Monday of the week this day is in. */
export function weekOf(day: string): string {
  const d = new Date(`${day}T12:00:00`);
  return dayKey(addDays(d, -((d.getDay() + 6) % 7)));
}
/** Monday is 0. */
export const weekdayOf = (day: string): number => (new Date(`${day}T12:00:00`).getDay() + 6) % 7;
export const daysOfWeek = (monday: string): string[] => Array.from({ length: 7 }, (_, i) => dayKey(addDays(new Date(`${monday}T12:00:00`), i)));

/** The hare for a week that began on this day: started on a Friday, he has three days too. */
export const firstHare = (day: string): number => Math.round(clamp((FIRST_HARE * (7 - weekdayOf(day))) / 7, [60, FIRST_HARE]));
/** Next week he runs as fast as you did, more or less: a race against yourself. */
export const nextHare = (hare: number, mine: number, days: number): number => Math.round(clamp(0.6 * (mine * 7) / Math.max(1, days) + 0.4 * Math.max(hare, FIRST_HARE * 0.6), HARE_RANGE));

/** They run by day: from eight in the morning until eleven at night. */
const dayShare = (hour: number): number => Math.min(1, Math.max(0, (hour - 8) / 15));

/** What a rival has now. `from`: the weekday the race began on for you; before that he stood at the start. */
export function rivalAt(id: RivalId, hare: number, weekday: number, hour: number, from = 0): number {
  const { share, pace } = RIVALS[id];
  const at = (i: number) => (i < from ? 0 : pace[i]!);
  const start = from === 0 ? 0 : pace[from - 1]!;
  const [before, after] = [weekday > from ? at(weekday - 1) : start, at(weekday)];
  const now = before + (after - before) * dayShare(hour);
  return Math.max(0, Math.round((share * hare * (now - start)) / (100 - start)));
}

/** What he is doing, for the picture and the words. */
export function hareMood(weekday: number, hour: number): 'run' | 'sleep' {
  return (weekday >= 2 && weekday <= 4) || hour >= 23 || hour < 8 ? 'sleep' : 'run';
}

export type Runner = { id: RivalId | 'me' | 'ghost'; shells: number; place: number };

/** Everyone, first one first. A tie is yours. */
export function standings({ mine, hare, weekday, hour, from = 0, ghost = null }: { mine: number; hare: number; weekday: number; hour: number; from?: number; /** Yourself last week, at this moment. */ ghost?: number | null }): Runner[] {
  const all: Omit<Runner, 'place'>[] = [
    { id: 'me', shells: mine },
    ...RIVAL_IDS.map((id) => ({ id, shells: rivalAt(id, hare, weekday, hour, from) })),
    ...(ghost === null ? [] : [{ id: 'ghost' as const, shells: ghost }]),
  ];
  return all.sort((a, b) => b.shells - a.shells || Number(b.id === 'me') - Number(a.id === 'me')).map((r, i) => ({ ...r, place: i + 1 }));
}

/** Yourself last week at this weekday and hour: its days before this one, and this one as far as the day is. */
export function ghostAt(days: Record<string, SettledDay>, monday: string, weekday: number, hour: number): number | null {
  const last = daysOfWeek(dayKey(addDays(new Date(`${monday}T12:00:00`), -7)));
  if (!last.some((d) => days[d])) return null;
  const shells = (d: string | undefined) => (d ? (days[d]?.shells ?? 0) : 0);
  return Math.round(last.slice(0, weekday).reduce((sum, d) => sum + shells(d), 0) + shells(last[weekday]) * dayShare(hour));
}

// ------------------------------------------------------------------ prizes

export type BadgeId = 'streak' | 'kept' | 'walked' | 'back' | 'shield' | 'nights' | 'hare' | 'cups' | 'ideas' | 'quests' | 'perfect' | 'sundays';
export type Tier = 1 | 2 | 3;
/** Bronze, silver and gold, each at so many. */
export const BADGES: { id: BadgeId; steps: readonly [number, number, number] }[] = [
  { id: 'streak', steps: [3, 7, 30] },
  { id: 'kept', steps: [5, 25, 100] },
  { id: 'walked', steps: [10, 50, 250] },
  { id: 'back', steps: [5, 25, 100] },
  { id: 'hare', steps: [1, 5, 20] },
  { id: 'cups', steps: [1, 4, 12] },
  { id: 'shield', steps: [2, 10, 50] },
  { id: 'nights', steps: [5, 20, 75] },
  { id: 'ideas', steps: [5, 25, 100] },
  { id: 'quests', steps: [10, 50, 200] },
  { id: 'perfect', steps: [2, 10, 40] },
  { id: 'sundays', steps: [2, 8, 26] },
];
export const BADGE_SHELLS: Record<Tier, number> = { 1: 25, 2: 50, 3: 100 };

/** Everything that only adds up. `shield` and `back` in minutes. */
export type Counts = { kept: number; walked: number; ideas: number; shield: number; back: number; nights: number; quests: number; perfect: number; hare: number; cups: number; sundays: number };
export const NO_COUNTS: Counts = { kept: 0, walked: 0, ideas: 0, shield: 0, back: 0, nights: 0, quests: 0, perfect: 0, hare: 0, cups: 0, sundays: 0 };

export function badgeCount(id: BadgeId, g: Pick<Game, 'counts' | 'streak'>): number {
  if (id === 'streak') return g.streak.best;
  return id === 'shield' || id === 'back' ? Math.floor(g.counts[id] / 60) : g.counts[id];
}

export function tierOf(id: BadgeId, count: number): Tier | 0 {
  const { steps } = BADGES.find((b) => b.id === id)!;
  return steps.filter((s) => count >= s).length as Tier | 0;
}

// ------------------------------------------------------------------ all of it

/** A day that is over: this does not change any more. */
export type SettledDay = { mark: DayMark | null; shells: number; used: number; agreed: number | null };
/** A race that is over. */
export type Race = { week: string; mine: number; place: number; hare: number };

export type Game = {
  /** The first day of the game. */
  started: string;
  /** The last day that was counted. */
  until: string;
  /** Shells of the days that are over, and of the prizes. */
  shells: number;
  days: Record<string, SettledDay>;
  streak: Streak;
  /** The Monday of the race that runs, and what the hare will end it with. */
  week: string;
  hare: number;
  races: Race[];
  counts: Counts;
  badges: Partial<Record<BadgeId, Tier>>;
  /** Fixed in the morning, or they would change with the agreement. */
  quests: { day: string; ids: QuestId[] } | null;
};

const KEEP_DAYS = 200;
const KEEP_RACES = 60;

export function newGame(day: string): Game {
  return { started: day, until: dayKey(addDays(new Date(`${day}T12:00:00`), -1)), shells: 0, days: {}, streak: NO_STREAK, week: weekOf(day), hare: firstHare(day), races: [], counts: NO_COUNTS, badges: {}, quests: null };
}

/** What there is to tell in the morning, about the days since they last looked. */
export type News = {
  /** Yesterday, or the last day there is something to say about. */
  day: string;
  mark: DayMark | null;
  score: Score;
  /** All shells since then, with the prizes. */
  shells: number;
  streak: { before: number; after: number; saved: boolean; spare: boolean };
  rank: { before: number; after: number };
  badges: { id: BadgeId; tier: Tier }[];
  race: Race | null;
};

/** Prizes that were reached: they stay, and bring shells of their own. */
function withPrizes(g: Game): { game: Game; won: News['badges'] } {
  const won = BADGES.flatMap(({ id }) => {
    const [had, has] = [g.badges[id] ?? 0, tierOf(id, badgeCount(id, g))];
    return Array.from({ length: Math.max(0, has - had) }, (_, i) => ({ id, tier: (had + i + 1) as Tier }));
  });
  if (won.length === 0) return { game: g, won };
  const badges = { ...g.badges };
  for (const w of won) badges[w.id] = w.tier;
  return { game: { ...g, badges, shells: g.shells + won.reduce((sum, w) => sum + BADGE_SHELLS[w.tier], 0) }, won };
}

/** The weekday the race of this week began on for them: a first week can begin on a Friday. */
export const raceFrom = (g: Pick<Game, 'started'>, monday: string): number => (weekOf(g.started) === monday ? weekdayOf(g.started) : 0);

/** The race of the week that is over: everyone at the finish. */
function finish(g: Game): Game {
  const mine = weekShells(g, g.week);
  const from = raceFrom(g, g.week);
  const place = standings({ mine, hare: g.hare, weekday: 6, hour: 24, from }).find((r) => r.id === 'me')!.place;
  const race: Race = { week: g.week, mine, place, hare: g.hare };
  return {
    ...g,
    races: [...g.races, race].slice(-KEEP_RACES),
    hare: nextHare(g.hare, mine, 7 - from),
    counts: { ...g.counts, hare: g.counts.hare + (mine >= g.hare ? 1 : 0), cups: g.counts.cups + (place === 1 ? 1 : 0) },
  };
}

/** Shells of the days of that week that are over. */
export const weekShells = (g: Pick<Game, 'days'>, monday: string): number => daysOfWeek(monday).reduce((sum, d) => sum + (g.days[d]?.shells ?? 0), 0);

/** Every race that is over before this Monday. Weeks without a word are no races. */
function closeWeeks(g: Game, monday: string): { game: Game; race: Race | null } {
  let race: Race | null = null;
  while (g.week < monday) {
    if (daysOfWeek(g.week).some((d) => g.days[d])) {
      g = finish(g);
      race = g.races[g.races.length - 1]!;
    }
    g = { ...g, week: dayKey(addDays(new Date(`${g.week}T12:00:00`), 7)) };
  }
  return { game: g, race };
}

/**
 * Counts the days that are over since the last time, oldest first, and says
 * what there is to tell. A day is counted once, whatever is changed afterwards.
 * `today`: the day that goes on; on a Monday the race of last week is over.
 */
export function settle(game: Game, facts: DayFacts[], quests: (day: string) => QuestId[], today: string): { game: Game; news: News | null } {
  const before = game;
  let g = game;
  let news: News | null = null;
  const badges: News['badges'] = [];
  let race: Race | null = null;
  let saved = false;
  for (const f of facts) {
    if (f.day <= g.until) continue;
    const over = closeWeeks(g, weekOf(f.day));
    g = over.game;
    race = over.race ?? race;
    const ids = g.quests?.day === f.day ? g.quests.ids : quests(f.day);
    const score = scoreOf(f, ids, true);
    const done = ids.filter((q) => questNow(q, f, null).done).length;
    const step = nextStreak(g.streak, f.mark);
    saved = saved || step.saved;
    const c = g.counts;
    g = {
      ...g,
      until: f.day,
      shells: g.shells + score.total,
      streak: step.streak,
      days: { ...Object.fromEntries(Object.entries(g.days).slice(-KEEP_DAYS)), [f.day]: { mark: f.mark, shells: score.total, used: Math.round(f.used), agreed: f.agreed } },
      counts: {
        ...c,
        kept: c.kept + (f.mark === 'kept' ? 1 : 0),
        walked: c.walked + f.walked,
        ideas: c.ideas + f.ideas,
        shield: c.shield + f.shield,
        back: c.back + (f.mark === null || f.usual === 0 ? 0 : Math.max(0, Math.round(f.usual - f.used))),
        nights: c.nights + (f.mark !== null && f.mark !== 'empty' && (f.last === null || f.last < EVENING_HOUR) ? 1 : 0),
        quests: c.quests + done,
        perfect: c.perfect + (ids.length > 0 && done === ids.length ? 1 : 0),
      },
    };
    const prizes = withPrizes(g);
    g = prizes.game;
    badges.push(...prizes.won);
    if (f.mark !== null || score.total > 0) news = { day: f.day, mark: f.mark, score, shells: 0, streak: { before: 0, after: 0, saved: false, spare: false }, rank: { before: 0, after: 0 }, badges, race: null };
  }
  const over = closeWeeks(g, weekOf(today));
  const last = withPrizes(over.game);
  g = last.game;
  race = over.race ?? race;
  badges.push(...last.won);
  if (!news && race) news = { day: g.until, mark: null, score: NO_SCORE, shells: 0, streak: { before: 0, after: 0, saved: false, spare: false }, rank: { before: 0, after: 0 }, badges, race };
  if (news) {
    news = {
      ...news,
      shells: g.shells - before.shells,
      streak: { before: before.streak.now, after: g.streak.now, saved, spare: g.streak.spare > before.streak.spare },
      rank: { before: rankOf(before.shells).at, after: rankOf(g.shells).at },
      race,
    };
  }
  return { game: g, news };
}

/** Two mornings that were not looked at become one. */
export function mergeNews(old: News | null, now: News | null): News | null {
  if (!old || !now) return now ?? old;
  return {
    ...now,
    shells: old.shells + now.shells,
    streak: { before: old.streak.before, after: now.streak.after, saved: old.streak.saved || now.streak.saved, spare: old.streak.spare || now.streak.spare },
    rank: { before: old.rank.before, after: now.rank.after },
    badges: [...old.badges, ...now.badges],
    race: now.race ?? old.race,
  };
}

/** Prizes someone reaches during the day (the question of Sunday). */
export function count(game: Game, what: keyof Counts, n = 1): { game: Game; won: News['badges'] } {
  return withPrizes({ ...game, counts: { ...game.counts, [what]: game.counts[what] + n } });
}

/** The days that are over and not counted yet, oldest first. */
export function daysToSettle(game: Game, now: Date, most = 60): string[] {
  const today = dealDay(now);
  const days: string[] = [];
  for (let d = dayKey(addDays(new Date(`${game.until}T12:00:00`), 1)); d < today; d = dayKey(addDays(new Date(`${d}T12:00:00`), 1))) days.push(d);
  return days.slice(-most);
}

/** The hour of the day of the agreement: 25 is one at night, before the new day of 06:00. */
export function hourOf(at: Date, day = dealDay(at)): number {
  return (at.getTime() - atHour(new Date(`${day}T12:00:00`), 0).getTime()) / 3_600_000;
}
