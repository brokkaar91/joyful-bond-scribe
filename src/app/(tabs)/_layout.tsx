import React from 'react';
import { Tabs } from 'expo-router';

import { TabBar } from '@/components';

/**
 * Today · Blocks · Insights (v2). Settings and Your path are routes in the same
 * navigator, reached from Today's gear and from Settings, not tabs of their own.
 */
export default function TabsLayout() {
  return (
    <Tabs
      tabBar={(props) => <TabBar {...props} />}
      screenOptions={{ headerShown: false, sceneStyle: { backgroundColor: 'transparent' } }}
    >
      <Tabs.Screen name="today" options={{ title: 'Today' }} />
      <Tabs.Screen name="blocks" options={{ title: 'Blocks' }} />
      <Tabs.Screen name="week" options={{ title: 'Insights' }} />
      <Tabs.Screen name="more" options={{ title: 'Settings' }} />
      <Tabs.Screen name="path" options={{ title: 'Your path' }} />
    </Tabs>
  );
}
