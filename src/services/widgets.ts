import { appName } from '@/lib/appName';
import { dealDay, isUsedUp, leftMs } from '@/lib/deal';
import { isDoneForToday } from '@/lib/doneForToday';
import { activeApps } from '@/lib/premium';
import { closings, momentOf } from '@/services/deal';
import { useDeal } from '@/store/deal';
import { useAppIcons } from '@/store/icons';
import { isPremium, usePremium } from '@/store/premium';
import { useSettings } from '@/store/settings';
import { useUsage } from '@/store/usage';
import { redrawTimeLeftWidget, saveTimeLeft } from '@/widgets/timeLeftState';

/**
 * Keeps the all-in-one widget on the home screen the same as the app: every
 * app with an agreement that counts now (one in the free version), what is
 * left of it, and the set times. The widget itself reads none of the app's stores.
 */
export async function syncWidgets(now = new Date()): Promise<void> {
  const rows = useUsage.getState().apps;
  const deals = useDeal.getState();
  // Nothing read yet: keep what the widget shows.
  if (rows.length === 0 || !deals.loaded) return;
  await useAppIcons.getState().load().catch(() => undefined);
  const closed = await closings(now);
  const { sessions, plans, skips } = closed;
  const { baseline, freeApp } = useSettings.getState();
  const usual = baseline?.perAppDailyMinutes ?? {};
  const active = activeApps(rows, isPremium(), usual, freeApp);
  const apps = rows
    .filter((a) => active.has(a.package) && a.category !== 'ai')
    // What took most before ScreenLimit first, as on Today.
    .sort((a, b) => (usual[b.package] ?? 0) - (usual[a.package] ?? 0))
    .flatMap((a) => {
      const moment = momentOf(a.package, closed, now, deals);
      if (!moment) return [];
      const { deal, state } = moment;
      const done = sessions.find((s) => isDoneForToday(s) && s.packages.includes(a.package));
      return [{ pkg: a.package, label: appName(a.package, a.label), deal, left: leftMs(moment, now.getTime()), up: isUsedUp(state) || state.kind === 'extra', ...(done ? { doneUntil: done.endsAt } : {}) }];
    });
  await saveTimeLeft({ day: dealDay(now), apps, plans, skips }, useAppIcons.getState().icons);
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
    // The numbers are read again when an app is left: also when "Done for today" was tapped.
    useUsage.subscribe((s, p) => void ((s.today !== p.today || s.apps !== p.apps) && soon())),
    useSettings.subscribe((s, p) => void (s.freeApp !== p.freeApp && soon())),
    useDeal.subscribe((s, p) => void ((s.log !== p.log || s.deals !== p.deals) && soon())),
    usePremium.subscribe((s, p) => void (s.entitled !== p.entitled && soon())),
  ];
  return () => stops.forEach((stop) => stop());
}
