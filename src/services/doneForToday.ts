import { activeDeepPauseSessions, deleteDeepPauseSession, insertDeepPauseSession } from '@/db/repositories';
import { tr } from '@/i18n';
import type { DeepPauseSession } from '@/lib/deepPause';
import { doneForToday, doneForTodayId, isDoneForToday } from '@/lib/doneForToday';
import { syncNativeWatchLists } from '@/services/foregroundWatcher';
import { usePause } from '@/store/pause';
import { useSettings } from '@/store/settings';

/**
 * "Done for today" on a pause: the app is closed until 06:00, and any time it
 * was still allowed to be open ends now (src/lib/doneForToday.ts).
 */
export async function closeForToday(packageName: string): Promise<void> {
  const session = doneForToday(packageName, tr('Done for today'), new Date());
  await deleteDeepPauseSession(session.id);
  await insertDeepPauseSession(session);
  await usePause.getState().endGrace([packageName]);
  // It is enforced as a block, so make sure those are on.
  const settings = useSettings.getState();
  if (!settings.isModuleOn('deep')) await settings.setModule('deep', true);
  await syncNativeWatchLists();
}

/** The apps that are done for today, for the Blocks tab and the widget. */
export async function closedForToday(): Promise<DeepPauseSession[]> {
  return (await activeDeepPauseSessions()).filter(isDoneForToday);
}

/** Changed your mind, on the Blocks tab or right after the tap: the app is as it was. */
export async function openAgainToday(packageName: string): Promise<void> {
  await deleteDeepPauseSession(doneForTodayId(packageName));
  await syncNativeWatchLists();
}
