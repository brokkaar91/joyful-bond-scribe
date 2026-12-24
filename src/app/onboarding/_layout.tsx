import React from 'react';
import { Stack } from 'expo-router';

import { DARK_BEHIND, IPHONE } from '@/config/phone';

/**
 * Where this group starts when it is built again, which happens after choosing a
 * language. Left to itself the router takes the shortest file name: "ai", a step
 * that is off and sends people on to step 8. Seen on the iPhone; Android builds
 * it the same way, but there the fix belongs on `main`.
 */
export const unstable_settings = IPHONE ? { initialRouteName: 'welcome' } : {};

export default function OnboardingLayout() {
  return <Stack screenOptions={{ headerShown: false, animation: 'slide_from_right', ...DARK_BEHIND }} />;
}

/** A screen that crashes shows a way out instead of a blank app. */
export { ScreenError as ErrorBoundary } from '@/components';
