import { useCallback, useEffect, useMemo, useState } from 'react';

import { useOnShow } from '@/components';
import { activeDeepPauseSessions, listDeepPauseSchedules } from '@/db/repositories';
import { appName } from '@/lib/appName';
import { isSessionActive, type DeepPauseSchedule, type DeepPauseSession } from '@/lib/deepPause';
import { isDoneForToday } from '@/lib/doneForToday';
import { activeApps, activeSchedules } from '@/lib/premium';
import { timeLeft } from '@/lib/timeLeft';
import { useAppIcons } from '@/store/icons';
import { usePremium } from '@/store/premium';
import { useSettings } from '@/store/settings';
import { useUsage } from '@/store/usage';

export type AppRow = { pkg: string; label: string; paused: boolean; limit: number; used: number; doneUntil?: number };

/** What holds right now, for Today, Rules and the page of one app: one source, so they never disagree. */
export function useApps() {
  const apps = useUsage((s) => s.apps);
  const today = useUsage((s) => s.today);
  const labels = useAppIcons((s) => s.labels);
  const timers = useSettings((s) => s.appTimers);
  const baseline = useSettings((s) => s.baseline);
  const freeApp = useSettings((s) => s.freeApp);
  const oneTotal = useSettings((s) => s.budgetMin);
  const entitled = usePremium((s) => s.entitled);
  const [now, setNow] = useState(() => new Date());
  const [ready, setReady] = useState(false);
  const [sessions, setSessions] = useState<DeepPauseSession[]>([]);
  const [schedules, setSchedules] = useState<DeepPauseSchedule[]>([]);

  const reload = useCallback(async () => {
    const [a, b] = await Promise.all([activeDeepPauseSessions(), listDeepPauseSchedules()]);
    setSessions(a);
    setSchedules(b);
    setNow(new Date());
    setReady(true);
  }, []);
  useOnShow(
    useCallback(() => {
      void useUsage.getState().refresh();
      void reload();
    }, [reload]),
  );
  useEffect(() => {
    const id = setInterval(() => {
      setNow(new Date());
      void useUsage.getState().refresh();
    }, 30_000);
    return () => clearInterval(id);
  }, []);

  const usual = useMemo(() => baseline?.perAppDailyMinutes ?? {}, [baseline]);
  const paused = useMemo(() => activeApps(apps, entitled, usual, freeApp), [apps, entitled, usual, freeApp]);
  const live = sessions.filter((s) => isSessionActive(s, now));
  const rows: AppRow[] = apps
    .filter((a) => a.selected && a.category !== 'ai')
    .map((a) => {
      const done = live.find((s) => isDoneForToday(s) && s.packages.includes(a.package));
      return {
        pkg: a.package,
        label: appName(a.package, a.label, labels[a.package]),
        paused: paused.has(a.package),
        limit: timers[a.package] ?? 0,
        used: today.perPackage[a.package] ?? 0,
        ...(done ? { doneUntil: done.endsAt } : {}),
      };
    })
    // Apps that work first, then by what someone used before ScreenLimit: rows do not jump during the day.
    .sort((a, b) => Number(b.paused) - Number(a.paused) || (usual[b.pkg] ?? 0) - (usual[a.pkg] ?? 0) || a.label.localeCompare(b.label));
  const counting = rows.filter((r) => r.paused);
  const left = timeLeft(
    {
      apps: counting.map((r) => ({ pkg: r.pkg, label: r.label, limit: r.limit, ...(r.doneUntil ? { closedUntil: r.doneUntil } : {}) })),
      total: Object.keys(timers).length === 0 ? oneTotal : 0,
      day: today.key,
      used: today.perPackage,
      kept: null,
    },
    now.getTime(),
  );
  // A strict one first: that is what decides.
  const focuses = live.filter((s) => !isDoneForToday(s));

  return {
    now, ready, reload, rows, counting, left, usual, entitled, schedules,
    /** Focus and "Done for today", as they run now. */
    sessions: live,
    /** The blocks that really run, and what they close. */
    running: activeSchedules(schedules, entitled, paused),
    focus: focuses.find((s) => s.unbreakable) ?? focuses[focuses.length - 1] ?? null,
    canEnd: [...focuses].reverse().find((s) => !s.unbreakable) ?? null,
  };
}
