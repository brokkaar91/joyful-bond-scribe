import { FEATURES } from '@/config/features';
import { tr } from '@/i18n';

import type { IconName } from './Icon';

/**
 * What Premium adds, in a few lines, under the diamond. Every function is free for one app (Geoff, 2026-12-25).
 */
export const PREMIUM_POINTS: { icon: IconName; text: () => string }[] = [
  { icon: 'shield', text: () => tr('All your apps, with everything ScreenLimit does') },
  { icon: 'lock', text: () => tr('Close them all at once with your shield up') },
  ...(FEATURES.ai ? [{ icon: 'globe' as IconName, text: () => tr('Think first on AI sites as well') }] : []),
  { icon: 'bars', text: () => tr('Your week and time back for all your apps together') },
];
