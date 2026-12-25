import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { router } from 'expo-router';

import { SettingsScreen, TodayDashboard, useNeedsUsageAccess, useOnShow, UsageAccessNotice } from '@/components';
import { PREMIUM_PREVIEW } from '@/config/billing';
import { pausesByPackageToday } from '@/db/repositories';
import { tr } from '@/i18n';
import { appName } from '@/lib/appName';
import { limitedApps, timeBackFromTimers } from '@/lib/appTimers';
import { biggestWin, dayFraction, weekBars, whereItWent, wonBackSeries, type Period } from '@/lib/todayDashboard';
import { buildTodaySummary } from '@/lib/todaySummary';
import { fullDaysSince, timeBack, type DayUsage } from '@/lib/usage';
import * as systemUsage from '@/services/usage';
import { useAppIcons } from '@/store/icons';
import { usePremium } from '@/store/premium';
import { useSettings } from '@/store/settings';
import { useUsage } from '@/store/usage';

/** Today in numbers: the figures that used to fill the Today tab, one tap away in Insights (docs/EENVOUDIG.md). */
export default function Day() {
  const usage = useUsage();
  const settings = useSettings();
  const labels = useAppIcons((s) => s.labels);
  const fullWeek = usePremium((s) => s.entitled) || PREMIUM_PREVIEW;
  const needsUsage = useNeedsUsageAccess();
  const [picked, setPeriod] = useState<Period>('day');
  const period: Period = fullWeek ? picked : 'day';
  const [weekDays, setWeekDays] = useState<DayUsage[]>([]);
  /** Seven full days, the same as in Insights, so both say the same time back. */
  const [lastSeven, setLastSeven] = useState<DayUsage[]>([]);
  const [monthDays, setMonthDays] = useState<DayUsage[]>([]);
  const [yesterday, setYesterday] = useState<DayUsage | null>(null);
  const [pauses, setPauses] = useState<Awaited<ReturnType<typeof pausesByPackageToday>>>({ perPackage: {}, thoughtFirst: 0 });

  useOnShow(
    useCallback(() => {
      void useUsage.getState().refresh();
      void systemUsage.week().then(setWeekDays).catch(() => undefined);
      void systemUsage.completeDays(7).then(setLastSeven).catch(() => undefined);
      void systemUsage.yesterdayByNow().then(setYesterday).catch(() => setYesterday(null));
      void pausesByPackageToday().then(setPauses).catch(() => undefined);
    }, []),
  );
  useEffect(() => {
    if (period !== 'month') return;
    void Promise.all([systemUsage.completeDays(29), systemUsage.today()]).then(([past, now]) => setMonthDays([...past, now]));
  }, [period]);

  const chosen = useMemo(() => new Set(usage.apps.filter((a) => a.selected).map((a) => a.package)), [usage.apps]);
  const usual = settings.baseline?.perAppDailyMinutes ?? {};
  const before = [...chosen].reduce((sum, pkg) => sum + (usual[pkg] ?? 0), 0);
  const days = weekDays.length > 0 ? [...weekDays.slice(0, -1), usage.today] : [usage.today];
  const complete = fullDaysSince(lastSeven, settings.startedAt).filter((d) => d.total > 0);
  const back = before > 0 ? timeBack(before, complete, chosen) : null;
  const shown = period === 'week' && weekDays.length > 0 ? weekDays : period === 'month' && monthDays.length > 0 ? monthDays : [usage.today];
  const label = (pkg: string) => appName(pkg, usage.apps.find((a) => a.package === pkg)?.label, labels[pkg]);
  const where = whereItWent({
    days: shown,
    trendDays: days,
    chosen,
    usualPerApp: usual,
    usualDays: shown.slice(0, -1).filter((d) => d.total > 0).length + dayFraction(new Date()),
  });
  const summary = buildTodaySummary({
    today: usage.today,
    chosen,
    limited: limitedApps(chosen, settings.appTimers),
    budgetMin: usage.budgetMin,
    beforeDaily: before,
    pauses: { total: usage.pauseStats.total, letGo: usage.pauseStats.letGo + usage.pauseStats.alternatives },
  });

  return (
    <SettingsScreen backLabel={tr('Insights')} title={tr('Today in numbers')}>
      {needsUsage ? (
        <UsageAccessNotice what={tr('your usual time per app')} />
      ) : (
        <TodayDashboard
          period={period}
          onPeriod={fullWeek ? setPeriod : undefined}
          where={where}
          label={label}
          pauses={pauses.perPackage}
          insight={biggestWin(where.rows, label)}
          onSeeAll={() => router.navigate('/week')}
          minutesToday={Math.round(summary.minutes)}
          wholePhone={summary.scope === 'phone'}
          wonBackWeek={back && back.days > 0 ? back.totalMinutes : null}
          wonBackSeries={wonBackSeries(complete, chosen, before)}
          wonBackGoal={timeBackFromTimers(settings.appTimers, usual, settings.age).weekly}
          opens={summary.opens}
          opensYesterday={yesterday && yesterday.total > 0 ? [...chosen].reduce((n, pkg) => n + (yesterday.opens?.[pkg] ?? 0), 0) : null}
          letGo={summary.letGo}
          pausesTotal={usage.pauseStats.total}
          thoughtFirst={pauses.thoughtFirst}
          week={weekDays.length > 0 ? weekBars(days, chosen, before) : []}
        />
      )}
    </SettingsScreen>
  );
}
