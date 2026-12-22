import { useCallback, useEffect, useMemo, useState } from 'react';

import { useOnShow } from '@/components';
import { activeDeepPauseSessions, listDeepPauseSchedules } from '@/db/repositories';
import { appName } from '@/lib/appName';
import { isSessionActive, type DeepPauseSchedule, type DeepPauseSession } from '@/lib/deepPause';
import { activeApps, activeSchedules, activeSessions } from '@/lib/premium';
import { homeNow, runningBlocks } from '@/lib/simple';
import { sumPackages, timeBack, type DayUsage } from '@/lib/usage';
import { takeFocusTile } from '@/services/focusTile';
import * as systemUsage from '@/services/usage';
import { useClosed } from '@/store/closed';
import { usePermissions } from '@/store/permissions';
import { usePremium } from '@/store/premium';
import { useSettings } from '@/store/settings';
import { useUsage } from '@/store/usage';

import { readSites } from './actions';

export type Back = { days: number; totalMinutes: number };

/**
 * Everything the trial's screens show about right now, read again each time
 * they come into view and every half minute while they are open.
 */
export function useNow() {
  const apps = useUsage((s) => s.apps);
  const used = useUsage((s) => s.today.perPackage);
  const timers = useSettings((s) => s.appTimers);
  const baseline = useSettings((s) => s.baseline);
  const startedAt = useSettings((s) => s.startedAt);
  const entitled = usePremium((s) => s.entitled);
  const closed = useClosed((s) => s.closed);
  const whenUp = useClosed((s) => s.whenUp);
  const notToday = useClosed((s) => s.notToday);

  const [now, setNow] = useState(() => new Date());
  const [ready, setReady] = useState(false);
  const [sessions, setSessions] = useState<DeepPauseSession[]>([]);
  const [schedules, setSchedules] = useState<DeepPauseSchedule[]>([]);
  const [sites, setSites] = useState<string[]>([]);
  const [days, setDays] = useState<DayUsage[] | null>(null);

  const reload = useCallback(async () => {
    // A tap on the Focus tile, made while ScreenLimit was closed.
    await takeFocusTile().catch(() => false);
    const [a, b, s] = await Promise.all([
      activeDeepPauseSessions().catch(() => []),
      listDeepPauseSchedules().catch(() => []),
      readSites().catch(() => []),
      useClosed.getState().load(),
    ]);
    setSessions(a);
    setSchedules(b);
    setSites(s);
    setNow(new Date());
    setReady(true);
  }, []);

  useOnShow(
    useCallback(() => {
      void usePermissions.getState().refresh();
      void useUsage.getState().refresh();
      void reload();
    }, [reload]),
  );
  useEffect(() => {
    const timer = setInterval(() => {
      setNow(new Date());
      void useUsage.getState().refresh();
    }, 30_000);
    return () => clearInterval(timer);
  }, []);
  // The time back is about full days, so it is read again only when the day changes.
  const day = now.toDateString();
  useEffect(() => {
    let alive = true;
    void systemUsage
      .daysSince(startedAt, 7)
      .then((d) => alive && setDays(d))
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, [startedAt, day]);

  const usual = useMemo(() => baseline?.perAppDailyMinutes ?? {}, [baseline]);
  const chosen = useMemo(() => {
    const list = apps.filter((a) => a.selected && a.category === 'scroll').map((a) => ({ package: a.package, label: appName(a.package, a.label) }));
    // The order of the first minute, most used before ScreenLimit first: rows do not jump during the day.
    return list.sort((a, b) => (usual[b.package] ?? 0) - (usual[a.package] ?? 0) || a.label.localeCompare(b.label));
  }, [apps, usual]);
  const active = useMemo(() => activeApps(apps, entitled, usual), [apps, entitled, usual]);

  const running = activeSessions(sessions, entitled).filter((s) => isSessionActive(s, now));
  const blocks = runningBlocks(running, activeSchedules(schedules, entitled), now);
  const home = homeNow({ apps: chosen, active, timers, closedApps: { closed, whenUp, notToday }, used, blocks, now, entitled });

  const before = chosen.reduce((sum, a) => sum + (usual[a.package] ?? 0), 0);
  const back: Back | null = days ? timeBack(before, days, new Set(chosen.map((a) => a.package))) : null;

  return {
    ...home,
    now,
    ready,
    reload,
    chosen,
    usual,
    /** Minutes a day in these apps before ScreenLimit. */
    before,
    back,
    /** Full days since ScreenLimit, at most seven, oldest first. */
    days: days ?? [],
    entitled,
    schedules,
    sites,
    whenUp,
    /** The Focus that runs now, the one that ends last. */
    focus: running.reduce<DeepPauseSession | null>((a, b) => (!a || b.endsAt > a.endsAt ? b : a), null),
    minutesOn: (d: DayUsage) => sumPackages(d, new Set(chosen.map((a) => a.package))),
  };
}
export type Now = ReturnType<typeof useNow>;
