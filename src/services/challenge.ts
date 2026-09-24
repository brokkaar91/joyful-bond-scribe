import { FALLBACK_PRICES } from '@/config/billing';
import type { Challenge } from '@/lib/challenge';
import { activeApps } from '@/lib/premium';
import { scheduleChallenge } from '@/services/notifications';
import { isPremium, usePremium } from '@/store/premium';
import { useSettings } from '@/store/settings';
import { useUsage } from '@/store/usage';

/**
 * Start a 7-day challenge over the apps that are paused right now, measured
 * against the week before Screenlimit, and schedule its notifications.
 */
export async function startMyChallenge(params: {
  trialEndsAt?: number | null;
  yearlyPrice?: string;
}): Promise<Challenge> {
  const before = useSettings.getState().baseline?.perAppDailyMinutes ?? {};
  const packages = [...activeApps(useUsage.getState().apps, isPremium(), before)];
  const baselineDaily = packages.reduce((sum, p) => sum + (before[p] ?? 0), 0);
  const challenge = await usePremium.getState().beginChallenge({
    packages,
    baselineDaily,
    trialEndsAt: params.trialEndsAt ?? null,
  });
  await scheduleChallenge(challenge, params.yearlyPrice ?? FALLBACK_PRICES.yearly.price).catch(() => {
    // Notifications may be off; the challenge still runs and shows in the app.
  });
  return challenge;
}
