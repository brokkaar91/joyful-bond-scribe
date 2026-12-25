import { limitedApps, type AppTimers } from '@/lib/appTimers';
import { appName } from '@/lib/appName';
import { activeApps } from '@/lib/premium';
import { dealDay } from '@/lib/deal';
import type { Limits, Turns } from '@/lib/timeLeft';
import { dealMode, dealOf, recordOf, useDeal } from '@/store/deal';
import { useAppIcons } from '@/store/icons';
import { usePermissions } from '@/store/permissions';
import { isPremium, usePremium } from '@/store/premium';
import { useSettings } from '@/store/settings';
import { useUsage } from '@/store/usage';
import { closedForToday } from '@/services/doneForToday';
import { redrawTimeLeftWidget, saveTimeLeft } from '@/widgets/timeLeftState';

/**
 * Keeps the all-in-one widget on the home screen the same as the app: the apps
 * that are really paused now (one in the free version), their limits and what
 * is used today. The widget itself reads none of the app's stores.
 */

/** The apps with a limit that counts now, the ones that took most before ScreenLimit first. */
function limitsNow(): Limits {
  const settings = useSettings.getState();
  if (!settings.isModuleOn('budget')) return { apps: [], total: 0 };
  const usual = settings.baseline?.perAppDailyMinutes ?? {};
  const rows = useUsage.getState().apps;
  const active = activeApps(rows, isPremium(), usual, settings.freeApp);
  const timers: AppTimers = settings.appTimers;
  const counted = limitedApps(active, timers);
  const each = Object.keys(timers).length > 0;
  const apps = rows
    .filter((a) => counted.has(a.package))
    .sort((a, b) => (usual[b.package] ?? 0) - (usual[a.package] ?? 0))
    .map((a) => ({ pkg: a.package, label: appName(a.package, a.label), limit: each ? (timers[a.package] ?? 0) : 0 }));
  return { apps, total: each ? 0 : settings.budgetMin };
}

/** With one agreement per app: every app that has one, and what was used of it today. */
function turnsNow(done: Map<string | undefined, number>, now = new Date()): Turns {
  const settings = useSettings.getState();
  const usual = settings.baseline?.perAppDailyMinutes ?? {};
  const rows = useUsage.getState().apps;
  const active = activeApps(rows, isPremium(), usual, settings.freeApp);
  const deals = useDeal.getState();
  return {
    day: dealDay(now),
    apps: rows
      .filter((a) => active.has(a.package) && a.category !== 'ai')
      .sort((a, b) => (usual[b.package] ?? 0) - (usual[a.package] ?? 0))
      .flatMap((a) => {
        const deal = dealOf(deals, a.package, now);
        const closedUntil = done.get(a.package);
        return deal ? [{ pkg: a.package, label: appName(a.package, a.label), deal, used: recordOf(deals, a.package, now).used, ...(closedUntil ? { closedUntil } : {}) }] : [];
      }),
  };
}

/** What the app knows now, onto the widget. */
export async function syncWidgets(): Promise<void> {
  const { today, week } = useUsage.getState();
  // Nothing read yet: keep what the widget shows.
  if (!today.key) return;
  await useAppIcons.getState().load().catch(() => undefined);
  const { apps, total } = limitsNow();
  const done = new Map((await closedForToday().catch(() => [])).map((s) => [s.packages[0], s.endsAt]));
  await saveTimeLeft(
    { today, yesterday: week[week.length - 2] ?? null, measured: usePermissions.getState().usageStats },
    { apps: apps.map((a) => ({ ...a, closedUntil: done.get(a.pkg) })), total, icons: useAppIcons.getState().icons, ...(dealMode() ? { turns: turnsNow(done) } : {}) },
  );
  await redrawTimeLeftWidget();
}

/**
 * From the start of the app: every change that shows on the widget is drawn at
 * once. One drawing at a time, without a timer: those stand still while
 * ScreenLimit is in the background, which is when the widget is seen.
 */
export function watchWidgets(): () => void {
  let busy = false;
  let again = false;
  const soon = async () => {
    again = true;
    if (busy) return;
    busy = true;
    while (again) {
      again = false;
      await syncWidgets().catch(() => undefined);
    }
    busy = false;
  };
  void soon();
  const stops = [
    useUsage.subscribe((s, p) => void ((s.today !== p.today || s.apps !== p.apps) && soon())),
    useSettings.subscribe((s, p) => void ((s.appTimers !== p.appTimers || s.freeApp !== p.freeApp || s.budgetMin !== p.budgetMin) && soon())),
    useDeal.subscribe((s, p) => void ((s.log !== p.log || s.deals !== p.deals || s.on !== p.on) && soon())),
    usePremium.subscribe((s, p) => void (s.entitled !== p.entitled && soon())),
    usePermissions.subscribe((s, p) => void (s.usageStats !== p.usageStats && soon())),
  ];
  return () => stops.forEach((stop) => stop());
}
