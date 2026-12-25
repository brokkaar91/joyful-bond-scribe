import React from 'react';
import { Redirect, useLocalSearchParams, type Href } from 'expo-router';

import { useDeal } from '@/store/deal';

/**
 * A screen that sets one of the separate limits or blocks. With one agreement
 * per app there is nothing to set there, so an old link goes to `to` instead.
 */
export function onlySeparate(Screen: React.ComponentType, to: (params: Record<string, string>) => Href = () => '/(tabs)/today'): React.ComponentType {
  return function SeparateScreen() {
    const deals = useDeal((s) => s.on);
    const params = useLocalSearchParams<Record<string, string>>();
    return deals ? <Redirect href={to(params)} /> : <Screen />;
  };
}
