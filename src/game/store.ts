import { MASCOT } from '@/config/brand';
import { create } from 'zustand';

import { getSetting, setSetting } from '@/db/repositories';
import { dealDay, dealOn } from '@/lib/deal';
import * as systemUsage from '@/services/usage';
import { useDeal } from '@/store/deal';
import { useInstead } from '@/store/instead';
import { useLook } from '@/turtle/useSkin';
import type { SkinId } from '@/turtle/skins';

import { factsOf } from './facts';
import { count, daysToSettle, mergeNews, newGame, questsFor, settle, skinsFor, type Counts, type DayFacts, type Game, type News, type QuestId } from './rules';

/**
 * The game, kept on the phone (./rules says how it counts). Read once at the
 * start. Days that are over are counted when Turtle Mode is opened; what is kept
 * of them does not change any more.
 */
type GameState = {
  loaded: boolean;
  game: Game | null;
  /** The day that goes on. */
  today: DayFacts | null;
  /** Something to tell since they last looked. */
  news: News | null;
  /** What they call their turtle. */
  name: string;

  load: () => Promise<void>;
  /** Counts what is over, and reads today again. Begins the game with the agreement. */
  refresh: (now?: Date) => Promise<void>;
  /** The news was seen. */
  seen: () => Promise<void>;
  add: (what: keyof Counts) => Promise<void>;
  wear: (skin: SkinId) => Promise<void>;
  rename: (name: string) => Promise<void>;
  /** "Delete everything". */
  forget: () => void;
};

export const FIRST_NAME: string = MASCOT;
export const NAME_MAX = 14;

let reading: Promise<void> | null = null;
/** One count at a time: two would both count yesterday. */
let working: Promise<void> = Promise.resolve();
/** Someone asked while it was counting: once more after that, for the latest time that was asked for. */
let next: Date | null = null;

/** Today's quests: what suits the agreement of this morning. */
function questsOf(day: string): QuestId[] {
  const { saved } = useDeal.getState();
  const deal = saved ? dealOn(saved, day) : null;
  return questsFor(day, { hasIdeas: useInstead.getState().chosen.length > 0, nightFrom: deal?.from ?? null, opensAt: deal?.from == null ? null : deal.till, agreed: deal?.day ?? null });
}

export const useGame = create<GameState>((set, get) => {
  const save = () => setSetting('game', { game: get().game, news: get().news });

  async function work(now: Date): Promise<void> {
    await Promise.all([get().load(), useDeal.getState().load(), useInstead.getState().load()]);
    const today = dealDay(now);
    // The game begins with the agreement, and not before there is one.
    const { saved } = useDeal.getState();
    if (!saved) return;
    let { game, news } = get();
    const had = game;
    game ??= newGame(today);
    const over = daysToSettle(game, now);
    if (over.length > 0) {
      const usage = await systemUsage.completeDays(Math.min(60, over.length + 1), now).catch(() => []);
      const facts = [];
      for (const day of over) facts.push(await factsOf(day, usage.find((u) => u.key === day), now));
      const done = settle(game, facts, questsOf, today);
      game = done.game;
      news = mergeNews(news, done.news);
    }
    if (game.quests?.day !== today) game = { ...game, quests: { day: today, ids: questsOf(today) } };
    const facts = await factsOf(today, undefined, now);
    // The clock was set back: yesterday was counted, so it is not counted again.
    set({ game, news, today: facts });
    if (game !== had) await save();
  }

  return {
    loaded: false,
    game: null,
    today: null,
    news: null,
    name: FIRST_NAME,

    load() {
      reading ??= Promise.all([getSetting<{ game: Game | null; news: News | null }>('game', { game: null, news: null }), getSetting<{ skin: SkinId; name: string }>('turtle', { skin: 'classic', name: FIRST_NAME })])
        .then(([kept, turtle]) => {
          useLook.setState({ skin: turtle.skin });
          set({ loaded: true, ...kept, name: turtle.name });
        })
        .catch(() => {
          reading = null;
        });
      return reading;
    },

    refresh(now = new Date()) {
      const waits = next !== null;
      next = now;
      if (waits) return working;
      working = working
        .then(() => {
          const at = next ?? now;
          next = null;
          return work(at);
        })
        .catch((e: unknown) => console.warn('The game could not be counted', e));
      return working;
    },

    async seen() {
      set({ news: null });
      await save();
    },

    async add(what) {
      await get().load();
      const { game } = get();
      if (!game) return;
      const { game: next, won } = count(game, what);
      set({ game: next, news: won.length > 0 && get().news ? { ...get().news!, badges: [...get().news!.badges, ...won] } : get().news });
      await save();
    },

    async wear(skin) {
      const { game } = get();
      if (skin !== 'classic' && !skinsFor(game?.shells ?? 0).includes(skin)) return;
      useLook.setState({ skin });
      await setSetting('turtle', { skin, name: get().name });
    },

    async rename(name) {
      set({ name: name.trim().slice(0, NAME_MAX) || FIRST_NAME });
      await setSetting('turtle', { skin: useLook.getState().skin, name: get().name });
    },

    forget() {
      reading = null;
      useLook.setState({ skin: 'classic' });
      set({ loaded: false, game: null, today: null, news: null, name: FIRST_NAME });
    },
  };
});
