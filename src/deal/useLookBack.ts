import { useCallback, useMemo, useState } from 'react';

import { useOnShow } from '@/components';
import { PROEF } from '@/config/trial';
import { exampleWeeks, useExample } from '@/game/example';
import { useGame } from '@/game/store';
import { questionDay, weekQuestion, type WeekQuestion } from '@/lib/checkIn';
import { calendarDaysBetween } from '@/lib/day';
import type { DayMark, Pact } from '@/lib/month';
import type { DayUsage } from '@/lib/usage';
import * as systemUsage from '@/services/usage';
import { useCheckIn } from '@/store/checkIn';
import { useDeal } from '@/store/deal';
import { useInstead } from '@/store/instead';

/** Further back than this month and the one before there is nothing to show. */
const MOST_DAYS = 62;

/** What went before, for the month in shields and the question of Sunday: the agreement, the minutes we counted, and Android's own. */
export function useLookBack(wanted = true) {
  const { saved, apps, log, loaded } = useDeal();
  const example = useExample((s) => s.on) && PROEF;
  const instead = useInstead((s) => s.chosen);
  const days = useGame((s) => s.game?.days);
  const [usage, setUsage] = useState<DayUsage[] | null>(null);
  const [now, setNow] = useState(() => new Date());
  const back = saved ? Math.min(MOST_DAYS, calendarDaysBetween(new Date(`${saved.started}T12:00:00`), now)) : 0;
  useOnShow(
    useCallback(() => {
      setNow(new Date());
      if (!wanted || back === 0) return setUsage([]);
      void systemUsage.completeDays(back).then(setUsage).catch(() => setUsage([]));
    }, [wanted, back]),
  );
  return useMemo(() => {
    const pact: Pact | null = saved && { saved, apps };
    const settled: Record<string, DayMark | null> = Object.fromEntries(Object.entries(days ?? {}).map(([d, x]) => [d, x.mark]));
    const real = { pact, log, usage: usage ?? [], settled, sunday: questionDay(now) };
    return { ...(example && pact ? exampleWeeks(pact, now, instead) : real), example, now, ready: loaded && usage !== null };
  }, [saved, apps, log, usage, days, example, instead, loaded, now]);
}

/** The question of this Sunday, or null: another day, answered already, or nothing to ask yet. */
export function useWeekQuestion(): { question: WeekQuestion | null; sunday: string | null } {
  const example = useExample((s) => s.on);
  const back = useLookBack(example || questionDay(new Date()) !== null);
  const { loaded, answers, load } = useCheckIn();
  useOnShow(useCallback(() => void load(), [load]));
  return { question: loaded && back.ready ? weekQuestion({ ...back, answers }) : null, sunday: back.sunday };
}
