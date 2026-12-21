import React from 'react';
import { Redirect, Stack } from 'expo-router';

import { PROEF } from '@/config/trial';

/** The screens only the trial app has (docs/PROEF.md). */
export default function TrialLayout() {
  if (!PROEF) return <Redirect href="/" />;
  return <Stack screenOptions={{ headerShown: false, animation: 'fade', contentStyle: { backgroundColor: '#070A12' } }} />;
}

/** A screen that crashes shows a way out instead of a blank app. */
export { ScreenError as ErrorBoundary } from '@/components';
