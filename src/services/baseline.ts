import { averageDaily, perPackageDaily } from '@/lib/usage';
import * as systemUsage from '@/services/usage';
import { usePermissions } from '@/store/permissions';
import { useSettings } from '@/store/settings';
import { useUsage } from '@/store/usage';

/**
 * The "before" week is measured during setup. When usage access was not given
 * then, there was nothing to measure, and "time back", the challenge and the
 * free apps order all had no baseline. As soon as access is given, this
 * measures it after all: the 7 full days before ScreenLimit was set up, as far
 * as Android still has them.
 */
export async function ensureBaseline(): Promise<void> {
  const settings = useSettings.getState();
  if (!settings.onboardingDone) return;
  if (settings.baseline && settings.baseline.daysMeasured > 0) return;
  if (!usePermissions.getState().usageStats) return;

  const days = await systemUsage.completeDaysBefore(7, settings.startedAt);
  const phone = averageDaily(days);
  // Android keeps only so many days; if they are gone there is nothing honest to store.
  if (phone.days === 0) return;
  await settings.setBaseline({
    capturedAt: Date.now(),
    phoneDailyMinutes: phone.minutes,
    perAppDailyMinutes: perPackageDaily(days),
    daysMeasured: phone.days,
  });
  await useUsage.getState().refresh();
}
