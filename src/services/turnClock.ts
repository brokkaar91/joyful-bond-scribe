import { tr } from '@/i18n';
import type { DealMoment } from '@/lib/deal';
import { PauseLoopNative } from '@/native/PauseLoopNative';

/**
 * The time that is left, next to the phone's own clock, for as long as they are
 * in the app (Geoff, 2026-12-27): a green bar that runs down (ClockPill.kt). The
 * words are for the backup without the accessibility service, where it is a
 * notification without a sound (TurnClock.kt). It never throws.
 */
export async function showTurnClock(app: { packageName: string; label: string }, { deal, record, state }: DealMoment, now = new Date()): Promise<void> {
  if (state.kind !== 'open' || state.until <= now.getTime()) return;
  const turn = state.why !== 'emergency' && deal.times !== null && record.used > 0;
  await PauseLoopNative.showTurnClock(app.packageName, new Date(state.until), {
    title: turn ? tr('{app}, time {n} of {total}', { app: app.label, n: Math.min(record.used, deal.times!), total: deal.times! }) : app.label,
    text: tr('Then your shield is back.'),
    unit: tr('min'),
    channel: tr('Your time next to the clock'),
  }).catch(() => undefined);
}

export async function hideTurnClock(): Promise<void> {
  await PauseLoopNative.hideTurnClock().catch(() => undefined);
}
