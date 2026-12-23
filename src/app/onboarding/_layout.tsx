import React from 'react';
import { Stack } from 'expo-router';

import { DARK_BEHIND } from '@/config/phone';

export default function OnboardingLayout() {
  return <Stack screenOptions={{ headerShown: false, animation: 'slide_from_right', ...DARK_BEHIND }} />;
}

/** A screen that crashes shows a way out instead of a blank app. */
export { ScreenError as ErrorBoundary } from '@/components';
