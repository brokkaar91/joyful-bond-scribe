import { FALLBACK_PRICES } from '@/config/billing';
import type { Challenge } from '@/lib/challenge';
import { activeApps } from '@/lib/premium';
import { scheduleChallenge } from '@/services/notifications';
import { isPremium, usePremium } from '@/store/premium';
import { useSettings } from '@/store/settings';
import { useUsage } from '@/store/usage';

/**
 * Start a 7-day challenge over the apps that are paused right now, measured
 * against the week before ScreenLimit, and schedule its notifications.
 */
function currentApps(): { packages: string[]; baselineDaily: number } {
  const before = useSettings.getState().baseline?.perAppDailyMinutes ?? {};
  const packages = [...activeApps(useUsage.getState().apps, isPremium(), before)];
  return { packages, baselineDaily: packages.reduce((sum, p) => sum + (before[p] ?? 0), 0) };
}

export async function startMyChallenge(params: {
  trialEndsAt?: number | null;
  yearlyPrice?: string;
}): Promise<Challenge> {
  const { packages, baselineDaily } = currentApps();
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

/**
 * A challenge that began before any app was chosen (a trial started straight
 * from the paywall) would measure nothing all week. It takes on the apps as
 * soon as there are some.
 */
export async function fillEmptyChallenge(): Promise<void> {
  const c = usePremium.getState().challenge;
  if (!c || c.packages.length > 0) return;
  await usePremium.getState().adoptChallengeApps(currentApps());
}
