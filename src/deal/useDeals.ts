import { useCallback, useEffect, useMemo, useState } from 'react';

import { useOnShow } from '@/components';
import { appName } from '@/lib/appName';
import type { DealMoment, SavedDeal } from '@/lib/deal';
import { isSessionActive } from '@/lib/deepPause';
import { isDoneForToday } from '@/lib/doneForToday';
import { NOTHING_CLOSED, comingUp, quietOf, type Closings, type Quiet } from '@/lib/plan';
import { activeApps } from '@/lib/premium';
import { closings, momentOf } from '@/services/deal';
import { useDeal } from '@/store/deal';
import { useAppIcons } from '@/store/icons';
import { usePremium } from '@/store/premium';
import { useSettings } from '@/store/settings';
import { useUsage } from '@/store/usage';

/** A chosen app. `counts`: its agreement counts now; on the free version one does. */
export type AppRow = { pkg: string; label: string; counts: boolean };
export type DealRow = AppRow & DealMoment & { saved: SavedDeal };

/** Everything that is closed for a while now, together: until when, by what, and which apps. */
export type QuietNow = Quiet & { apps: DealRow[] };

/** What holds right now, for Today, the page of one app and the set times: one source, so they never disagree. */
export function useDeals() {
  const apps = useUsage((s) => s.apps);
  const labels = useAppIcons((s) => s.labels);
  const baseline = useSettings((s) => s.baseline);
  const freeApp = useSettings((s) => s.freeApp);
  const entitled = usePremium((s) => s.entitled);
  const deals = useDeal();
  const [now, setNow] = useState(() => new Date());
  const [ready, setReady] = useState(false);
  const [closed, setClosed] = useState<Closings>(NOTHING_CLOSED);

  const reload = useCallback(async () => {
    setClosed(await closings());
    setNow(new Date());
    setReady(true);
  }, []);
  useOnShow(
    useCallback(() => {
      void useUsage.getState().show().catch(() => undefined);
      void reload();
    }, [reload]),
  );
  useEffect(() => {
    // Turns end and set times begin while you look at it.
    const id = setInterval(() => setNow(new Date()), 20_000);
    return () => clearInterval(id);
  }, []);

  const usual = useMemo(() => baseline?.perAppDailyMinutes ?? {}, [baseline]);
  const active = useMemo(() => activeApps(apps, entitled, usual, freeApp), [apps, entitled, usual, freeApp]);
  const rows: AppRow[] = apps
    .filter((a) => a.selected && a.category !== 'ai')
    .map((a) => ({ pkg: a.package, label: appName(a.package, a.label, labels[a.package]), counts: active.has(a.package) }))
    // Apps that count first, then by what someone used before ScreenLimit: rows do not jump during the day.
    .sort((a, b) => Number(b.counts) - Number(a.counts) || (usual[b.pkg] ?? 0) - (usual[a.pkg] ?? 0) || a.label.localeCompare(b.label));
  const counting = rows.filter((r) => r.counts);
  const dealRows: DealRow[] = counting.flatMap((r) => {
    const moment = momentOf(r.pkg, closed, now, deals);
    const saved = deals.deals[r.pkg];
    return moment && saved ? [{ ...r, ...moment, saved }] : [];
  });

  const shut = dealRows.flatMap((d) => {
    const quiet = quietOf(d.pkg, closed, now);
    return quiet ? [{ d, quiet }] : [];
  });
  const last = shut.length > 0 ? shut.reduce((a, b) => (b.quiet.until > a.quiet.until ? b : a)).quiet : null;
  const quiet: QuietNow | null = last && { ...last, strict: shut.some((s) => s.quiet.strict), apps: shut.map((s) => s.d) };

  return {
    now, ready, reload, usual, entitled, rows, counting,
    deals: dealRows,
    resting: rows.filter((r) => !r.counts),
    /** The names of the apps that count, for the sentence of a set time. */
    names: Object.fromEntries(counting.map((r) => [r.pkg, r.label])) as Record<string, string>,
    plans: closed.plans,
    /** Set times that were opened again: until when each one is skipped. */
    skips: closed.skips,
    quiet,
    /** "Quiet time" itself, when that is what runs. */
    session: [...closed.sessions].reverse().find((s) => !isDoneForToday(s) && isSessionActive(s, now)) ?? null,
    next: comingUp(closed.plans, now),
  };
}
