import { listApps } from '@/db/repositories';
import { stopDealWatch } from '@/services/deal';
import { doomscrollReset } from '@/services/doomscroll';
import { syncNativeWatchLists } from '@/services/foregroundWatcher';
import { useDeal } from '@/store/deal';
import { usePause } from '@/store/pause';

/**
 * From one agreement per app to the separate limits and blocks, or back. Both
 * keep what they had, so someone can go to and fro and compare; only what runs
 * at this moment (a timer, the minutes after "Open anyway") ends.
 */
export async function switchDealMode(on: boolean): Promise<void> {
  await useDeal.getState().setOn(on);
  await doomscrollReset();
  await stopDealWatch();
  await usePause.getState().endGrace((await listApps()).filter((a) => a.selected).map((a) => a.package));
  await syncNativeWatchLists();
}
