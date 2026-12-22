import React, { useRef } from 'react';
import { PanResponder, StyleSheet, View, type LayoutChangeEvent } from 'react-native';
import * as Haptics from 'expo-haptics';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';

import { indexAt, positionOf } from '@/lib/slider';
import { useSettings } from '@/store/settings';
import { MIN_TOUCH, useTheme } from '@/theme';

const KNOB = 32;

/** A plain slider over a row of stops: `onMove` while the finger moves, `onDone` when it lets go. */
export default function StopSlider({
  count,
  index,
  label,
  valueText,
  onMove,
  onDone,
}: {
  count: number;
  index: number;
  label: string;
  valueText: string;
  onMove: (index: number) => void;
  onDone: (index: number) => void;
}) {
  const { c } = useTheme();
  const width = useRef(1);
  const offset = useRef(0);
  const now = useRef({ index, count, onMove, onDone });
  now.current = { index, count, onMove, onDone };

  function to(fraction: number) {
    const i = indexAt(fraction, now.current.count);
    if (i === now.current.index) return;
    now.current.index = i;
    if (useSettings.getState().hapticsEnabled) void Haptics.selectionAsync().catch(() => undefined);
    now.current.onMove(i);
  }
  // The knob stays inside the track, so its middle runs from half a knob to half a knob before the end.
  const fraction = (x: number) => (x - KNOB / 2) / Math.max(1, width.current - KNOB);

  const pan = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderTerminationRequest: () => false,
      onPanResponderGrant: (e) => {
        offset.current = e.nativeEvent.locationX - e.nativeEvent.pageX;
        to(fraction(e.nativeEvent.locationX));
      },
      onPanResponderMove: (e) => to(fraction(e.nativeEvent.pageX + offset.current)),
      onPanResponderRelease: () => now.current.onDone(now.current.index),
      onPanResponderTerminate: () => now.current.onDone(now.current.index),
    }),
  ).current;

  function step(d: number) {
    const i = Math.min(count - 1, Math.max(0, index + d));
    if (i === index) return;
    onMove(i);
    onDone(i);
  }

  const at = positionOf(index, count);
  return (
    <View
      accessible
      accessibilityRole="adjustable"
      accessibilityLabel={label}
      accessibilityValue={{ text: valueText }}
      accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
      onAccessibilityAction={(e) => step(e.nativeEvent.actionName === 'increment' ? 1 : -1)}
      onLayout={(e: LayoutChangeEvent) => {
        width.current = Math.max(1, e.nativeEvent.layout.width);
      }}
      style={styles.track}
      {...pan.panHandlers}
    >
      <View pointerEvents="none" style={styles.rail} />
      <View pointerEvents="none" style={[styles.fill, { width: `${at * 100}%` }]}>
        <Svg width="100%" height="100%">
          <Defs>
            <LinearGradient id="stop-fill" x1="0" y1="0" x2="1" y2="0">
              <Stop offset="0" stopColor={c.gradientFrom} />
              <Stop offset="1" stopColor={c.gradientTo} />
            </LinearGradient>
          </Defs>
          <Rect width="100%" height="100%" fill="url(#stop-fill)" />
        </Svg>
      </View>
      <View pointerEvents="none" style={styles.knobs}>
        <View style={[styles.knob, { left: `${at * 100}%` }]} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  track: { height: MIN_TOUCH, justifyContent: 'center' },
  rail: { height: 8, borderRadius: 4, backgroundColor: 'rgba(255,255,255,0.16)' },
  fill: { position: 'absolute', left: 0, height: 8, borderRadius: 4, overflow: 'hidden' },
  knobs: { position: 'absolute', left: 0, right: KNOB, top: (MIN_TOUCH - KNOB) / 2, height: KNOB },
  knob: { position: 'absolute', width: KNOB, height: KNOB, borderRadius: KNOB / 2, backgroundColor: '#FFFFFF', elevation: 3 },
});
