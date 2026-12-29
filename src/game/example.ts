import { create } from 'zustand';

import { addDays, dayKey } from '@/lib/day';
import { NOTHING_YET, dealDay, type DealLog, type DealRecord } from '@/lib/deal';
import type { DayMark, Pact } from '@/lib/month';
import type { DayUsage } from '@/lib/usage';

import { newGame, questsFor, settle, type DayFacts, type Game, type News } from './rules';

/**
 * Only in the test app: five weeks that went by, made up, to see the race, the
 * prizes, the month and the question of Sunday without waiting for them. Never
 * saved, and gone when the app starts again.
 */
export const useExample = create<{ on: boolean; turn: (on: boolean) => void }>((set) => ({ on: false, turn: (on) => set({ on }) }));

const DAYS = 36;

export function exampleWeeks({ saved, apps }: Pact, now: Date, instead: string[]): { pact: Pact; log: DealLog; usage: DayUsage[]; settled: Record<string, DayMark | null>; sunday: string } {
  const today = new Date(`${dealDay(now)}T12:00:00`);
  const day = (ago: number) => dayKey(addDays(today, -ago));
  const chosen = instead.length > 0 ? instead : ['read', 'walk', 'tea'];
  const packages = Object.keys(apps);
  const agreed = saved.deal.day;
  const log: DealLog = {};
  const usage: DayUsage[] = [];
  for (let ago = DAYS; ago > 0; ago--) {
    const perPackage: Record<string, number> = {};
    log[day(ago)] = Object.fromEntries(
      packages.map((pkg, i): [string, DealRecord] => {
        // About two thirds of it together, a little different every day, and once in a while all of it.
        const some = Math.round(((agreed ?? 90) / packages.length) * (ago % 6 === 2 ? 1 : 0.55 + ((ago * 7 + i * 5) % 4) * 0.05));
        perPackage[pkg] = ago === 19 ? 240 : some;
        return [pkg, { ...NOTHING_YET, spent: some * 60_000, opens: 4 + ((ago + i) % 5), day: agreed, emergency: i === 0 && (ago === 12 || ago === 25), did: i === 0 && ago % 2 === 0 ? { [chosen[ago % chosen.length]!]: 1 } : {} }];
      }),
    );
    usage.push({ key: day(ago), perPackage, total: 300 });
  }
  const started = day(DAYS + 1);
  return { pact: { saved: { deal: saved.deal, started, changedAt: 0 }, apps: Object.fromEntries(packages.map((p) => [p, started])) }, log, usage, settled: {}, sunday: day(0) };
}

/** The game after those weeks: what was won, and this morning's news. */
export function exampleGame(now: Date): { game: Game; news: News | null; today: DayFacts } {
  const today = dealDay(now);
  const day = (ago: number) => dayKey(addDays(new Date(`${today}T12:00:00`), -ago));
  const facts = Array.from({ length: DAYS }, (_, i): DayFacts => {
    const ago = DAYS - i;
    return {
      day: day(ago),
      mark: ago === 19 ? 'empty' : ago === 12 || ago === 25 ? 'half' : 'kept',
      agreed: 60,
      used: ago === 19 ? 150 : Math.round(60 * (ago % 6 === 2 ? 1 : 0.5 + ((ago * 7) % 4) * 0.08)),
      usual: 130,
      walked: 2 + ((ago * 5) % 5),
      ideas: ago % 2,
      shield: (ago % 3) * 24,
      first: 8 + (ago % 4) * 0.7,
      last: 18.5 + (ago % 5) * 0.8,
    };
  });
  const quests = (d: string) => questsFor(d, { hasIdeas: true, nightFrom: 22.5, opensAt: 7, agreed: 60 });
  const { game, news } = settle(newGame(day(DAYS)), facts, quests, today);
  return { game: { ...game, quests: { day: today, ids: quests(today) } }, news, today: { day: today, mark: null, agreed: 60, used: 22, usual: 130, walked: 3, ideas: 1, shield: 16, first: 9.4, last: 13.2 } };
}
