import { tr } from '@/i18n';
import { leftMs, type DealMoment } from '@/lib/deal';
import { formatMinutes } from '@/lib/format';
import { PauseLoopNative } from '@/native/PauseLoopNative';

/**
 * The time that is left, next to the phone's own clock, for as long as they are
 * in the app (Geoff, 2026-12-27): a green bar that runs down (ClockPill.kt). The
 * words are for the backup without the accessibility service, where it is a
 * notification without a sound (TurnClock.kt). It never throws.
 */
export async function showTurnClock(app: { packageName: string; label: string }, moment: DealMoment, now = new Date()): Promise<void> {
  const { state } = moment;
  if (state.kind !== 'open' || state.until <= now.getTime()) return;
  const left = state.why === 'emergency' ? null : leftMs(moment, now.getTime());
  await PauseLoopNative.showTurnClock(app.packageName, new Date(state.until), {
    title: left === null ? app.label : tr('{app}, {time} left today', { app: app.label, time: formatMinutes(Math.ceil(left / 60_000)) }),
    text: tr('Then your shield is back.'),
    unit: tr('min'),
    channel: tr('Your time next to the clock'),
  }).catch(() => undefined);
}

export async function hideTurnClock(): Promise<void> {
  await PauseLoopNative.hideTurnClock().catch(() => undefined);
}
