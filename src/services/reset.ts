import * as Notifications from 'expo-notifications';

import { activeDeepPauseSessions, deleteAllData } from '@/db';
import { PauseLoopNative } from '@/native/PauseLoopNative';
import { doomscrollReset } from '@/services/doomscroll';
import { syncNativeWatchLists } from '@/services/foregroundWatcher';
import { clearUsageCache } from '@/services/usage';
import { useAccount } from '@/store/account';
import { useClosed } from '@/store/closed';
import { useOnboarding } from '@/store/onboarding';
import { usePause } from '@/store/pause';
import { usePremium } from '@/store/premium';
import { useSettings } from '@/store/settings';
import { useTrial } from '@/store/trial';
import { useUsage } from '@/store/usage';

/**
 * "Delete everything": the data, and everything that still acts on it — the
 * scheduled reminders, the timers of running blocks and the apps detection
 * watches or reads. A purchase is kept: it belongs to the Google account.
 */
export async function deleteEverything(): Promise<void> {
  const sessions = await activeDeepPauseSessions().catch(() => []);
  for (const s of sessions) await PauseLoopNative.cancelDeepPause(s.id).catch(() => undefined);

  await doomscrollReset();
  await deleteAllData();
  // The trial app stays in the version that was on.
  const version = useTrial.getState().version;
  if (version) await useTrial.getState().setVersion(version);
  usePause.getState().forget();
  useClosed.getState().forget();
  // Signed out on this phone; deleting the account itself is in Settings → Account.
  await useAccount.getState().signOut().catch(() => undefined);
  clearUsageCache();
  await Notifications.cancelAllScheduledNotificationsAsync().catch(() => {
    // Notifications not allowed: nothing was scheduled.
  });

  const premium = usePremium.getState();
  usePremium.setState({ challenge: null });
  useOnboarding.setState({ measured: null, measuring: false });
  await premium.apply(premium.entitlement);

  await useSettings.getState().load();
  await useUsage.getState().refresh();
  // Nothing is chosen any more, so detection stops watching and reading.
  await syncNativeWatchLists();
}
