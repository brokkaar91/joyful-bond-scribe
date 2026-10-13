import { useEffect, useMemo, useState } from 'react';

import { toRanked, type PickerApp } from '@/lib/appGroups';
import type { RankedApp } from '@/lib/appRanking';
import { perPackageDaily } from '@/lib/usage';
import * as systemUsage from '@/services/usage';

import { useAppIcons } from './icons';
import { useUsage } from './usage';

/**
 * Apps for the ranked list (Block editor, Strict mode): each with its daily
 * average over the last 7 full days, falling back to today's minutes while that
 * loads or when there is no usage access.
 */
export function useRankedApps(apps: PickerApp[]): RankedApp[] {
  const categories = useAppIcons((s) => s.categories);
  const today = useUsage((s) => s.today.perPackage);
  const [average, setAverage] = useState<Record<string, number>>({});
  useEffect(() => {
    let alive = true;
    void systemUsage
      .completeDays(7)
      .then((days) => alive && setAverage(perPackageDaily(days)))
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, []);
  return useMemo(
    () => toRanked(apps, Object.keys(average).length > 0 ? average : today, categories),
    [apps, average, today, categories],
  );
}
