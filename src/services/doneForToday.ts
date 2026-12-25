import { deleteDeepPauseSession, insertDeepPauseSession } from '@/db/repositories';
import { tr } from '@/i18n';
import { doneForToday, doneForTodayId } from '@/lib/doneForToday';
import { dealsChanged } from '@/services/deal';

/**
 * "Done for today" on a pause: the app is closed until 06:00, and any time it
 * was still allowed to be open ends now (src/lib/doneForToday.ts).
 */
export async function closeForToday(packageName: string): Promise<void> {
  const session = doneForToday(packageName, tr('Done for today'), new Date());
  await deleteDeepPauseSession(session.id);
  await insertDeepPauseSession(session);
  await dealsChanged([packageName]);
}

/** Changed your mind, on the app's own page or right after the tap: the app is as it was. */
export async function openAgainToday(packageName: string): Promise<void> {
  await deleteDeepPauseSession(doneForTodayId(packageName));
  await dealsChanged([packageName]);
}
