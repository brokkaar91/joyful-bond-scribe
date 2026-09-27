import { emergencyUnlocksToday, recordEmergencyUnlock } from '@/db/repositories';
import { EMERGENCY_UNLOCK_MIN, canEmergencyUnlock } from '@/lib/hardBlock';
import { usePause } from '@/store/pause';

/**
 * The emergency unlock on a hard block (SPEC.md §7): recorded against today's
 * allowance, and the app stays open for EMERGENCY_UNLOCK_MIN minutes. The
 * count in the database decides, never the screen's own parameters: a
 * hand-made link to the block screen must not unlock anything. Returns false
 * when none is left.
 */
export async function emergencyUnlock(packageName: string, now = new Date()): Promise<boolean> {
  if (!canEmergencyUnlock(await emergencyUnlocksToday(now))) return false;
  // The window is saved before the unlock is counted, so a used unlock can
  // never be lost to Android closing the app.
  await usePause.getState().grantUnlock(packageName, new Date(now.getTime() + EMERGENCY_UNLOCK_MIN * 60_000));
  await recordEmergencyUnlock(now);
  return true;
}
