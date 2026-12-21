import React from 'react';
import { Redirect } from 'expo-router';

/** The first minute of version Eenvoudig. For now the existing onboarding. */
export default function Start() {
  return <Redirect href="/onboarding/welcome" />;
}
