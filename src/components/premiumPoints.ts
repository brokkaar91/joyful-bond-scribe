import { FEATURES } from '@/config/features';
import { tr } from '@/i18n';

import type { IconName } from './Icon';

/**
 * What Premium adds, in four lines (Geoff, 2026-12-23): the same list on the
 * paywall and under the diamond. Everything else is free for one app.
 */
export const PREMIUM_POINTS: { icon: IconName; text: () => string }[] = [
  { icon: 'shield', text: () => tr('Every app, with its pause, limits, blocks and Focus') },
  { icon: 'lock', text: () => tr('Strict mode: blocks you can’t stop halfway') },
  { icon: 'globe', text: () => (FEATURES.ai ? tr('Block websites, and Think first on AI sites') : tr('Block websites in your browser')) },
  { icon: 'bars', text: () => tr('Your full weekly report and all your time back') },
];
