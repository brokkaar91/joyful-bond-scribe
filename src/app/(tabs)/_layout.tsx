import React from 'react';
import { Tabs } from 'expo-router';

import { TabBar } from '@/components';
import { tr } from '@/i18n';
import { useVersion } from '@/store/trial';

/**
 * Today · Blocks · Insights (v2). Settings and Your path are routes in the same
 * navigator, reached from Today's gear and from Settings, not tabs of their own.
 */
export default function TabsLayout() {
  // The trial app (docs/PROEF.md): Eenvoudig has no tab bar, Regels calls Blocks "Rules".
  const version = useVersion();
  return (
    <Tabs
      tabBar={(props) => (version === 'simple' ? null : <TabBar {...props} />)}
      screenOptions={{ headerShown: false, sceneStyle: { backgroundColor: 'transparent' } }}
    >
      <Tabs.Screen name="today" options={{ title: tr('Today') }} />
      <Tabs.Screen name="blocks" options={{ title: version === 'rules' ? tr('Rules') : tr('Blocks') }} />
      <Tabs.Screen name="week" options={{ title: tr('Insights') }} />
      <Tabs.Screen name="more" options={{ title: tr('Settings') }} />
      <Tabs.Screen name="path" options={{ title: tr('Your path') }} />
    </Tabs>
  );
}

/** A screen that crashes shows a way out instead of a blank app. */
export { ScreenError as ErrorBoundary } from '@/components';
