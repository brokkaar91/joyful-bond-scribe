import { useCallback, useMemo, useState } from 'react';
import { useFocusEffect } from 'expo-router';

import { useOnShow } from '@/components';
import { dealDay } from '@/lib/deal';

import { exampleGame, useExample } from './example';
import { ghostAt, hareMood, hourOf, questNow, raceFrom, rankOf, scoreOf, standings, weekOf, weekShells, weekdayOf } from './rules';
import { useGame } from './store';

/** The game as it stands this minute, for every screen that shows something of it. Null before the agreement. */
export function usePlay() {
  const real = useGame();
  // The test app can look five weeks ahead.
  const ahead = useExample((s) => s.on);
  const made = useMemo(() => (ahead ? exampleGame(new Date()) : null), [ahead]);
  const { game, today } = made ?? real;
  const { news, name } = real;
  const [now, setNow] = useState(() => new Date());
  useOnShow(
    useCallback(() => {
      const at = new Date();
      void useGame.getState().refresh(at).then(() => setNow(at));
    }, []),
  );
  // Only the screen that is looked at keeps counting: the other tabs stay behind it.
  useFocusEffect(
    useCallback(() => {
      const id = setInterval(() => {
        const at = new Date();
        void useGame.getState().refresh(at).then(() => setNow(at));
      }, 60_000);
      return () => clearInterval(id);
    }, []),
  );
  if (!game || !today) return null;

  const day = dealDay(now);
  const hour = hourOf(now, day);
  const monday = weekOf(day);
  const ids = game.quests?.day === day ? game.quests.ids : [];
  const score = scoreOf(today, ids, false);
  const shells = game.shells + score.total;
  const from = raceFrom(game, monday);
  const weekday = weekdayOf(day);
  const mine = weekShells(game, monday) + score.total;
  const race = standings({ mine, hare: game.hare, weekday, hour, from, ghost: ghostAt(game.days, monday, weekday, hour) });
  const at = race.findIndex((r) => r.id === 'me');
  return {
    game, today, news, name, now, day, hour, score, shells, rank: rankOf(shells),
    quests: ids.map((q) => questNow(q, today, hour)),
    race, mine, weekday, daysLeft: 6 - weekday, mood: hareMood(weekday, hour),
    me: race[at]!,
    /** The one to catch, and the one behind. */
    ahead: at > 0 ? race[at - 1]! : null,
    behind: race[at + 1] ?? null,
  };
}
export type PlayNow = NonNullable<ReturnType<typeof usePlay>>;
