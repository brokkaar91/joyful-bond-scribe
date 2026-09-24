import * as StoreReview from 'expo-store-review';

import { getSetting, setSetting } from '@/db/repositories';
import type { ChallengeResult } from '@/lib/challenge';
import { shouldRequestReview } from '@/lib/feedback';

/**
 * Show Google Play's own review card after a challenge week that went well
 * (the rules are in src/lib/feedback.ts). Google decides whether it really
 * appears; we only remember that we asked.
 */
export async function maybeRequestReview(result: ChallengeResult): Promise<void> {
  const lastAskedAt = await getSetting<number | null>('reviewAskedAt', null);
  if (!shouldRequestReview({ result, lastAskedAt, now: Date.now() })) return;
  try {
    if (!(await StoreReview.isAvailableAsync())) return;
    await setSetting('reviewAskedAt', Date.now());
    await StoreReview.requestReview();
  } catch {
    // Not installed from Google Play (a test build): nothing to show.
  }
}
