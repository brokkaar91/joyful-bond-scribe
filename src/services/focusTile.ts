import { activeDeepPauseSessions, getSetting, setSetting } from '@/db/repositories';
import { isSessionActive } from '@/lib/deepPause';
import { FREE_LIMITS, activeSessions } from '@/lib/premium';
import { tr } from '@/i18n';
import { PauseLoopNative } from '@/native/PauseLoopNative';
import { endFocus, startFocus } from '@/services/focus';
import { isPremium } from '@/store/premium';
import { useSettings } from '@/store/settings';

/**
 * The Focus tile in Android's quick settings (the trial, docs/PROEF.md §5).
 * The native side starts and stops on its own, so it works while the app is
 * closed; here the tap gets into the books, and the tile hears what the app did.
 */

const FIRST_MINUTES = 30;

/** The length someone picked last is what the tile starts next. "Until tomorrow morning" is not a length. */
export async function rememberFocusLength(minutes: number): Promise<void> {
  if (Number.isInteger(minutes) && minutes > 0 && minutes <= 240) await setSetting('focusMinutes', minutes);
}

/** Tell the tile what runs now, and which apps a tap closes. */
export async function showFocusOnTile(packages: string[], now = new Date()): Promise<void> {
  const premium = isPremium();
  const running = activeSessions(await activeDeepPauseSessions(), premium)
    .filter((s) => isSessionActive(s, now))
    .sort((a, b) => b.endsAt - a.endsAt)[0];
  const last = await getSetting('focusMinutes', FIRST_MINUTES);
  await PauseLoopNative.setFocusTile({
    ready: useSettings.getState().onboardingDone && packages.length > 0,
    endsAt: running?.endsAt ?? null,
    strict: running?.unbreakable ?? false,
    minutes: premium ? last : Math.min(last, FREE_LIMITS.focusMinutes),
    packages,
    untilText: tr('until {time}'),
  });
}

/** Handles a tap on the tile that is still waiting. True when there was one. */
export async function takeFocusTile(now = Date.now()): Promise<boolean> {
  const tap = await PauseLoopNative.takeFocusTile();
  if (!tap) return false;
  // Also before a start: the tile only starts when nothing runs, so a stop may have come just before it.
  for (const s of await activeDeepPauseSessions()) await endFocus(s);
  if (tap === 'stop') return true;
  const endsAt = Number(tap.split('|')[1]);
  // Found only after it was over: nothing to do any more.
  if (endsAt > now) await startFocus((endsAt - now) / 60_000);
  return true;
}
