import { allToday, dealDay } from '@/lib/deal';
import { useGame } from '@/game/store';
import { closings } from '@/services/deal';
import { dealToday, recordsToday, useDeal } from '@/store/deal';
import { useSettings } from '@/store/settings';
import { useUsage } from '@/store/usage';
import { useLook } from '@/turtle/useSkin';
import { redrawTimeLeftWidget, saveTimeLeft } from '@/widgets/timeLeftState';

/**
 * Keeps the widget on the home screen the same as the app: what is left of the
 * agreement, the set times and the days in a row. The widget itself reads none of
 * the app's stores.
 */
export async function syncWidgets(now = new Date()): Promise<void> {
  const s = useDeal.getState();
  const deal = dealToday(s, now);
  // Nothing read yet: keep what the widget shows.
  if (!s.loaded || !deal) return;
  const { plans, skips } = await closings(now);
  const today = allToday(deal, recordsToday(s, now), null, now.getTime());
  const up = (today.left !== null && today.left < 30_000) || (deal.times !== null && today.opens >= deal.times);
  await saveTimeLeft({ day: dealDay(now), deal, apps: Object.keys(s.apps), left: today.left, up, plans, skips, streak: useGame.getState().game?.streak.now ?? 0, skin: useLook.getState().skin });
  await redrawTimeLeftWidget();
}

/**
 * From the start of the app: every change that shows on the widget is drawn at
 * once. One drawing at a time, without a timer: those stand still while
 * Turtle Mode is in the background, which is when the widget is seen.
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
    // The numbers are read again when an app is left.
    useUsage.subscribe((s, p) => void (s.today !== p.today && soon())),
    useSettings.subscribe((s, p) => void (s.freeApp !== p.freeApp && soon())),
    useDeal.subscribe((s, p) => void ((s.log !== p.log || s.saved !== p.saved || s.apps !== p.apps) && soon())),
    useGame.subscribe((s, p) => void (s.game?.streak.now !== p.game?.streak.now && soon())),
    useLook.subscribe(() => void soon()),
  ];
  return () => stops.forEach((stop) => stop());
}
