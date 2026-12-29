import * as Notifications from 'expo-notifications';

import { activeDeepPauseSessions, deleteAllData } from '@/db';
import { useExample } from '@/game/example';
import { useGame } from '@/game/store';
import { PauseLoopNative } from '@/native/PauseLoopNative';
import { stopDealWatch } from '@/services/deal';
import { syncNativeWatchLists } from '@/services/foregroundWatcher';
import { clearUsageCache } from '@/services/usage';
import { useCheckIn } from '@/store/checkIn';
import { useDeal } from '@/store/deal';
import { useInstead } from '@/store/instead';
import { useOnboarding } from '@/store/onboarding';
import { usePause } from '@/store/pause';
import { usePremium } from '@/store/premium';
import { useSettings } from '@/store/settings';
import { useUsage } from '@/store/usage';

/**
 * "Delete everything": the data, and everything that still acts on it — the
 * scheduled reminders, the timers of running blocks and the apps detection
 * watches or reads. A purchase is kept: it belongs to the Google account.
 */
export async function deleteEverything(): Promise<void> {
  const sessions = await activeDeepPauseSessions().catch(() => []);
  for (const s of sessions) await PauseLoopNative.cancelDeepPause(s.id).catch(() => undefined);

  await stopDealWatch();
  await deleteAllData();
  usePause.getState().forget();
  clearUsageCache();
  await Notifications.cancelAllScheduledNotificationsAsync().catch(() => {
    // Notifications not allowed: nothing was scheduled.
  });

  const premium = usePremium.getState();
  useOnboarding.setState({ measured: null, measuring: false });
  await premium.apply(premium.entitlement);

  useDeal.getState().forget();
  useCheckIn.getState().forget();
  useInstead.getState().forget();
  useGame.getState().forget();
  useExample.getState().turn(false);
  await Promise.all([useSettings.getState().load(), useDeal.getState().load()]);
  await useUsage.getState().refresh();
  // Nothing is chosen any more, so detection stops watching and reading.
  await syncNativeWatchLists();
}
