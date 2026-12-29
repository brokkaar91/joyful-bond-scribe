import React from 'react';
import { Tabs } from 'expo-router';

import { TabBar } from '@/components';
import { tr } from '@/i18n';

/** Today · Agreement · Race · Week · More (docs/TURTLE.md). */
export default function TabsLayout() {
  return (
    <Tabs tabBar={(props) => <TabBar {...props} />} screenOptions={{ headerShown: false, sceneStyle: { backgroundColor: 'transparent' } }}>
      <Tabs.Screen name="today" options={{ title: tr('Today') }} />
      <Tabs.Screen name="deal" options={{ title: tr('Deal') }} />
      <Tabs.Screen name="race" options={{ title: tr('Race') }} />
      <Tabs.Screen name="week" options={{ title: tr('Week') }} />
      <Tabs.Screen name="more" options={{ title: tr('More') }} />
    </Tabs>
  );
}

/** A screen that crashes shows a way out instead of a blank app. */
export { ScreenError as ErrorBoundary } from '@/components';
