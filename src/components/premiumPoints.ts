import { FEATURES } from '@/config/features';
import { tr } from '@/i18n';

import type { IconName } from './Icon';

/**
 * What Premium adds, in four lines: the same list on the paywall and under the
 * diamond. Every function is free for one app (Geoff, 2026-12-25).
 */
export const PREMIUM_POINTS: { icon: IconName; text: () => string }[] = [
  { icon: 'shield', text: () => tr('All your apps, with everything ScreenLimit does') },
  { icon: 'lock', text: () => tr('Lock them all at once with Focus') },
  { icon: 'globe', text: () => (FEATURES.ai ? tr('Block websites, and Think first on AI sites') : tr('Block websites in your browser')) },
  { icon: 'bars', text: () => tr('Your week and time back for all your apps together') },
];
