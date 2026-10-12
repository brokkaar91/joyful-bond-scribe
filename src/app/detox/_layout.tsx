import React from 'react';
import { Redirect, Stack } from 'expo-router';

import { DETOX_TOGETHER_ENABLED } from '@/config/features';

/**
 * Detox Together (docs/DECISIONS.md, 2026-10-12). With the build flag off,
 * every address here leads back to Today: nothing of it can be reached.
 */
export default function DetoxLayout() {
  if (!DETOX_TOGETHER_ENABLED) return <Redirect href="/today" />;
  return <Stack screenOptions={{ headerShown: false, animation: 'fade' }} />;
}
