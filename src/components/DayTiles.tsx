import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useFocusEffect } from 'expo-router';

import { pausesByPackageToday } from '@/db/repositories';
import { appName } from '@/lib/appName';
import { dayKey } from '@/lib/day';
import { buildTodaySummary } from '@/lib/todaySummary';
import { biggestWin, dayFraction, weekBars, whereItWent, type Period } from '@/lib/todayDashboard';
import { sumPackages, type DayUsage } from '@/lib/usage';
import { PauseLoopNative } from '@/native/PauseLoopNative';
import * as systemUsage from '@/services/usage';
import { useAppIcons } from '@/store/icons';
import { useSettings } from '@/store/settings';
import { useUsage } from '@/store/usage';

import TodayDashboard from './TodayDashboard';

/**
 * The day as tiles (K1a), at the top of Insights (v1, docs/DECISIONS.md,
 * 2026-10-11: Today keeps one number and one action; the detail lives here).
 * Loads its own figures each time the screen comes into view.
 */
export default function DayTiles() {
  const usage = useUsage();
  const settings = useSettings();
  const installedLabels = useAppIcons((s) => s.labels);

  const [now, setNow] = useState(new Date());
  const [period, setPeriod] = useState<Period>('day');
  const [allApps, setAllApps] = useState(false);
  const [weekDays, setWeekDays] = useState<DayUsage[]>([]);
  const [monthDays, setMonthDays] = useState<DayUsage[]>([]);
  const [pausesToday, setPausesToday] = useState<Awaited<ReturnType<typeof pausesByPackageToday>>>({ perPackage: {}, thoughtFirst: 0 });
  const [meters, setMeters] = useState<Record<string, number> | null>(null);

  const load = useCallback(async () => {
    const [byPackage, days] = await Promise.all([pausesByPackageToday(), systemUsage.week()]);
    setPausesToday(byPackage);
    setWeekDays(days);
    setMeters(PauseLoopNative.hasScrollMeter() ? await PauseLoopNative.getScrolledMeters(dayKey(new Date())) : null);
    setNow(new Date());
  }, []);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  // The month is read only when the user asks for it.
  useEffect(() => {
    if (period !== 'month' || monthDays.length > 0) return;
    void Promise.all([systemUsage.completeDays(29), systemUsage.today()]).then(([past, current]) => setMonthDays([...past, current]));
  }, [period, monthDays.length]);

  const chosen = useMemo(() => new Set(usage.apps.filter((a) => a.selected).map((a) => a.package)), [usage.apps]);
  const beforeDaily = useMemo(() => {
    const perApp = settings.baseline?.perAppDailyMinutes;
    return perApp ? [...chosen].reduce((sum, pkg) => sum + (perApp[pkg] ?? 0), 0) : 0;
  }, [chosen, settings.baseline]);

  const summary = buildTodaySummary({
    today: usage.today,
    chosen,
    budgetMin: usage.budgetMin,
    beforeDaily,
    wonBackWeek: null,
    // Letting go counts both "Let it go" and closing for something else.
    pauses: { total: usage.pauseStats.total, letGo: usage.pauseStats.letGo + usage.pauseStats.alternatives },
  });

  const labelOf = (pkg: string) => appName(pkg, usage.apps.find((a) => a.package === pkg)?.label, installedLabels[pkg]);
  const where = whereItWent({
    days: period === 'day' ? [usage.today] : period === 'week' ? (weekDays.length > 0 ? weekDays : [usage.today]) : monthDays.length > 0 ? monthDays : [usage.today],
    trendDays: weekDays.length > 0 ? [...weekDays.slice(0, -1), usage.today] : [usage.today],
    chosen,
    usualPerApp: settings.baseline?.perAppDailyMinutes ?? {},
    // Today counts only for the part of the day that has passed.
    usualDays: (period === 'day' ? 0 : period === 'week' ? 6 : 29) + dayFraction(now),
    ...(allApps ? { limit: Infinity } : {}),
  });
  const yesterday = weekDays.length >= 2 ? weekDays[weekDays.length - 2]! : null;
  const opensYesterday = yesterday ? [...chosen].reduce((n, pkg) => n + (yesterday.opens?.[pkg] ?? 0), 0) : null;
  const metersToday = meters ? [...chosen].reduce((m, pkg) => m + (meters[pkg] ?? 0), 0) : null;

  return (
    <TodayDashboard
      period={period}
      onPeriod={setPeriod}
      where={where}
      label={labelOf}
      pauses={pausesToday.perPackage}
      insight={biggestWin(where.rows, labelOf)}
      onSeeAll={() => setAllApps(true)}
      minutesToday={Math.round(sumPackages(usage.today, chosen))}
      opens={summary.opens}
      opensYesterday={opensYesterday}
      letGo={summary.letGo}
      pausesTotal={usage.pauseStats.total}
      thoughtFirst={pausesToday.thoughtFirst}
      meters={metersToday}
      week={weekDays.length > 0 ? weekBars([...weekDays.slice(0, -1), usage.today], chosen, beforeDaily) : []}
      things={summary.things}
    />
  );
}
