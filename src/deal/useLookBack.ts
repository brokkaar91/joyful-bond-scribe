import { useCallback, useMemo, useState } from 'react';

import { useOnShow } from '@/components';
import { PROEF } from '@/config/trial';
import { questionDay, weekQuestion, type WeekQuestion } from '@/lib/checkIn';
import { calendarDaysBetween } from '@/lib/day';
import type { AgreedApp } from '@/lib/month';
import type { DayUsage } from '@/lib/usage';
import * as systemUsage from '@/services/usage';
import { useCheckIn } from '@/store/checkIn';
import { useDeal } from '@/store/deal';
import { useInstead } from '@/store/instead';

import { exampleWeeks, useExample } from './example';
import { useDeals } from './useDeals';

/** Further back than this month and the one before there is nothing to show. */
const MOST_DAYS = 62;

/** What went before, for the month in shields and the question of Sunday: the agreements, the minutes ScreenLimit counted, and Android's own. */
export function useLookBack(wanted = true) {
  const { deals, now, ready } = useDeals();
  const log = useDeal((s) => s.log);
  const example = useExample((s) => s.on) && PROEF;
  const instead = useInstead((s) => s.chosen);
  const [usage, setUsage] = useState<DayUsage[] | null>(null);
  const first = deals.map((d) => d.saved.started).sort()[0];
  const days = first ? Math.min(MOST_DAYS, calendarDaysBetween(new Date(`${first}T12:00:00`), now)) : 0;
  useOnShow(
    useCallback(() => {
      if (!wanted || days === 0) return setUsage([]);
      void systemUsage.completeDays(days).then(setUsage).catch(() => setUsage([]));
    }, [wanted, days]),
  );
  return useMemo(() => {
    const apps: AgreedApp[] = deals.map(({ pkg, saved }) => ({ pkg, saved }));
    const real = { apps, log, usage: usage ?? [], sunday: questionDay(now) };
    return { ...(example ? exampleWeeks(apps, now, instead) : real), example, deals, now, ready: ready && usage !== null };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [JSON.stringify(deals.map((d) => [d.pkg, d.saved])), log, usage, example, instead, ready, now.getTime()]);
}

/** The question of this Sunday, or null: another day, answered already, or nothing to ask yet. */
export function useWeekQuestion(): { question: WeekQuestion | null; sunday: string | null; label: string } {
  const example = useExample((s) => s.on);
  const back = useLookBack(example || questionDay(new Date()) !== null);
  const { loaded, answers, load } = useCheckIn();
  useOnShow(useCallback(() => void load(), [load]));
  const question = loaded && back.ready ? weekQuestion({ ...back, answers }) : null;
  return { question, sunday: back.sunday, label: back.deals.find((d) => d.pkg === question?.pkg)?.label ?? '' };
}
