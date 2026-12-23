import { router } from 'expo-router';

import { IPHONE } from '@/config/phone';
import { getSetting, setSetting } from '@/db/repositories';
import { PauseLoopNative } from '@/native/PauseLoopNative';

/**
 * Switching the accessibility service on. Google Play wants the explanation
 * and a yes first (AccessibilityFacts and ConsentCheck). Once someone has said
 * yes, "Turn back on" after an Android update goes straight to the switch;
 * someone who never did sees the explanation first. An iPhone explains and
 * asks by itself.
 */
const KEY = 'accessibilityConsentAt';

/** The box was ticked: remember it, and open Android's page. */
export async function openAccessibilityWithConsent(): Promise<void> {
  await setSetting(KEY, Date.now()).catch(() => undefined);
  await PauseLoopNative.openAccessibilitySettings();
}

export async function turnAccessibilityOn(): Promise<void> {
  const consent = IPHONE ? 1 : await getSetting<number>(KEY, 0).catch(() => 0);
  if (consent > 0) await PauseLoopNative.openAccessibilitySettings();
  else router.push({ pathname: '/settings/permissions', params: { explain: '1' } });
}
