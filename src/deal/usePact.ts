import { useCallback, useEffect, useMemo, useState } from 'react';

import { useOnShow } from '@/components';
import { appName } from '@/lib/appName';
import { allToday, isHeld, type DealMoment, type Together } from '@/lib/deal';
import { isSessionActive } from '@/lib/deepPause';
import { isDoneForToday } from '@/lib/doneForToday';
import { NOTHING_CLOSED, comingUp, quietOf, type Closings, type Quiet } from '@/lib/plan';
import { activeApps } from '@/lib/premium';
import { closings, momentOf } from '@/services/deal';
import { dealToday, openedToday, recordOf, recordsToday, sinceOf, useDeal } from '@/store/deal';
import { useAppIcons } from '@/store/icons';
import { usePremium } from '@/store/premium';
import { useSettings } from '@/store/settings';
import { useUsage } from '@/store/usage';

import type { Named } from './words';

/** A chosen app. `counts`: the agreement holds for it now; on the free version that is one. */
export type AppRow = Named & { counts: boolean };
export type DealRow = AppRow & DealMoment;

/** Everything that is closed for a while now, together: until when, by what, and which apps. */
export type QuietNow = Quiet & { apps: DealRow[] };

/** What holds right now, for every screen: one source, so they never disagree. */
export function usePact() {
  const apps = useUsage((s) => s.apps);
  const labels = useAppIcons((s) => s.labels);
  const baseline = useSettings((s) => s.baseline);
  const freeApp = useSettings((s) => s.freeApp);
  const entitled = usePremium((s) => s.entitled);
  const store = useDeal();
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
    // Minutes run out and set times begin while you look at it.
    const id = setInterval(() => setNow(new Date()), 20_000);
    return () => clearInterval(id);
  }, []);

  const usual = useMemo(() => baseline?.perAppDailyMinutes ?? {}, [baseline]);
  const active = useMemo(() => activeApps(apps, entitled, usual, freeApp), [apps, entitled, usual, freeApp]);
  const rows: AppRow[] = apps
    .filter((a) => a.selected && a.category !== 'ai')
    .map((a) => ({ pkg: a.package, label: appName(a.package, a.label, labels[a.package]), counts: active.has(a.package) }))
    // Apps that count first, then by what someone used before Turtle Mode: rows do not jump during the day.
    .sort((a, b) => Number(b.counts) - Number(a.counts) || (usual[b.pkg] ?? 0) - (usual[a.pkg] ?? 0) || a.label.localeCompare(b.label));
  const mine = rows.filter((r) => r.counts);
  const deal = dealToday(store, now);
  const deals: DealRow[] = mine.flatMap((r) => {
    const moment = momentOf(r.pkg, closed, now, store);
    return moment ? [{ ...r, ...moment }] : [];
  });
  const visiting = store.visit && store.apps[store.visit.pkg] ? { record: recordOf(store, store.visit.pkg, now), since: sinceOf(store, store.visit.pkg, now)! } : null;
  const total: Together | null = deal && allToday(deal, recordsToday(store, now), visiting, now.getTime());

  const shut = deals.flatMap((d) => {
    const quiet = quietOf(d.pkg, closed, now);
    return quiet ? [{ d, quiet }] : [];
  });
  const last = shut.length > 0 ? shut.reduce((a, b) => (b.quiet.until > a.quiet.until ? b : a)).quiet : null;
  const quiet: QuietNow | null = last && { ...last, strict: shut.some((s) => s.quiet.strict), apps: shut.map((s) => s.d) };

  return {
    now, ready, reload, usual, entitled,
    /** The agreement of today, and the whole of it with what waits for tomorrow. */
    deal, saved: store.saved, covered: store.apps, log: store.log,
    /** A looser sentence has to wait until tomorrow. */
    held: store.saved !== null && isHeld(store.saved, openedToday(store, now), now),
    total, rows, mine, deals,
    resting: rows.filter((r) => !r.counts),
    /** The names of the apps that count, for the sentence of a set time. */
    names: Object.fromEntries(mine.map((r) => [r.pkg, r.label])) as Record<string, string>,
    plans: closed.plans,
    /** Set times that were opened again: until when each one is skipped. */
    skips: closed.skips,
    quiet,
    /** "Shield up" itself, when that is what runs. */
    session: [...closed.sessions].reverse().find((s) => !isDoneForToday(s) && isSessionActive(s, now)) ?? null,
    next: comingUp(closed.plans, now),
  };
}
export type PactNow = ReturnType<typeof usePact>;
