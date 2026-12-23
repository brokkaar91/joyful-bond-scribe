import { requireNativeView } from 'expo';
import React from 'react';
import type { ViewProps } from 'react-native';

import { ScreenTime } from '@/native/ScreenTimeNative';
import { useAppIcons } from '@/store/icons';

export type AppLabelProps = { packageName: string; part: 'icon' | 'name'; size: number; color?: string };

const Drawn = requireNativeView<ViewProps & { appId: string; part: 'icon' | 'name'; size: number; color?: string }>('ScreenTimeNative');

export function useDrawnByPhone(packageName: string): boolean {
  return useAppIcons((s) => packageName in s.labels);
}

/** iOS keeps an app's icon and sometimes its name to itself, but draws them when we ask (AppLabelView.swift). */
export default function AppLabel({ packageName, part, size, color }: AppLabelProps) {
  return (
    <Drawn
      appId={ScreenTime.nativeId(packageName)}
      part={part}
      size={size}
      color={color}
      style={part === 'icon' ? { width: size, height: size } : { height: Math.round(size * 1.4), alignSelf: 'stretch' }}
    />
  );
}
