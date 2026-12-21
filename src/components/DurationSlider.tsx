import React, { useRef } from 'react';
import { PanResponder, Pressable, StyleSheet, Text, View, type LayoutChangeEvent } from 'react-native';
import * as Haptics from 'expo-haptics';

import {
  durationLabel,
  indexAt,
  lastAllowed,
  nearestIndex,
  positionOf,
} from '@/lib/slider';
import { useSettings } from '@/store/settings';
import { MIN_TOUCH, space, useTheme } from '@/theme';
import { tr } from '@/i18n';

import Icon from './Icon';

const TRACK_H = 4;
const THUMB_W = 14;
const THUMB_H = 30;

/** Wide enough for "1 h 30", so a number never breaks in two. */
const TICK_WIDTH = 56;

function tick() {
  if (!useSettings.getState().hapticsEnabled) return;
  void Haptics.selectionAsync().catch(() => undefined);
}

type Touch = { nativeEvent: { locationX: number; pageX: number } };

/**
 * A finger's x on a track as 0–1. The start is measured inside the track,
 * every move after it from the page, so a finger over a thumb or past the
 * end of the track still counts from the same edge.
 */
function useTrack() {
  const width = useRef(1);
  const offset = useRef(0);
  const onLayout = (e: LayoutChangeEvent) => {
    width.current = Math.max(1, e.nativeEvent.layout.width);
  };
  const start = (e: Touch) => {
    offset.current = e.nativeEvent.locationX - e.nativeEvent.pageX;
    return e.nativeEvent.locationX / width.current;
  };
  const at = (e: Touch) => (e.nativeEvent.pageX + offset.current) / width.current;
  return { onLayout, start, at };
}

/**
 * U2 (Geoff, 2026-10-03): the chosen length big, a slim track to slide over,
 * and − and + for one step at a time. Replaces the 1 h / 2 h / 4 h buttons.
 * Stops above `maxAllowed` are drawn striped and can't be chosen; trying
 * calls `onLocked` once, when the finger lets go.
 */
export function DurationSlider({
  value,
  stops,
  onChange,
  label,
  maxAllowed,
  onLocked,
  ticks,
  valueLabel,
  size = 44,
  format = durationLabel,
  stepLabels,
}: {
  value: number;
  /** Shown instead of the stop's own label, for a length between stops ("till morning"). */
  valueLabel?: string;
  stops: readonly number[];
  onChange: (minutes: number) => void;
  label: string;
  maxAllowed?: number;
  onLocked?: () => void;
  /** Stop values labeled under the track. */
  ticks?: readonly number[];
  size?: number;
  /** How a stop reads; minutes by default ("25m", "1h"). */
  format?: (value: number) => string;
  /** The − and + buttons' names for screen readers; "Shorter" and "Longer" by default. */
  stepLabels?: [string, string];
}) {
  const { c, t } = useTheme();
  const track = useTrack();
  const index = nearestIndex(stops, value);
  const last = lastAllowed(stops, maxAllowed);
  const count = stops.length;
  const lockAt = last < count - 1 ? positionOf(last, count) : null;

  // The gesture handlers are made once; they read the latest props from here.
  const latest = useRef({ index, last, stops, onChange, onLocked });
  latest.current = { index, last, stops, onChange, onLocked };
  const triedLocked = useRef(false);

  function select(i: number) {
    const { last: max, stops: s, index: now, onChange: change } = latest.current;
    if (i > max) triedLocked.current = true;
    const next = Math.min(i, max);
    if (next === now) return;
    tick();
    latest.current.index = next;
    change(s[next]!);
  }

  const pan = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderTerminationRequest: () => false,
      onPanResponderGrant: (e) => {
        triedLocked.current = false;
        select(indexAt(track.start(e), latest.current.stops.length));
      },
      onPanResponderMove: (e) => select(indexAt(track.at(e), latest.current.stops.length)),
      onPanResponderRelease: () => {
        if (triedLocked.current) latest.current.onLocked?.();
      },
    }),
  ).current;

  function step(delta: number) {
    const i = index + delta;
    if (i < 0) return;
    if (i > last) {
      if (i < count) onLocked?.();
      return;
    }
    tick();
    onChange(stops[i]!);
  }

  const pos = positionOf(index, count);

  return (
    <View style={styles.wrap}>
      <Text accessibilityElementsHidden importantForAccessibility="no" style={[t.display, styles.big, { fontSize: size, lineHeight: size + 4, color: c.textPrimary }]}>
        {valueLabel ?? format(stops[index]!)}
      </Text>
      <View style={styles.row}>
        <StepButton sign="minus" label={stepLabels?.[0] ?? tr('Shorter')} disabled={index === 0} onPress={() => step(-1)} />
        <View
          accessible
          accessibilityRole="adjustable"
          accessibilityLabel={label}
          accessibilityValue={{ text: valueLabel ?? format(stops[index]!) }}
          accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
          onAccessibilityAction={(e) => step(e.nativeEvent.actionName === 'increment' ? 1 : -1)}
          onLayout={track.onLayout}
          style={styles.track}
          {...pan.panHandlers}
        >
          <View pointerEvents="none" style={[styles.rail, { backgroundColor: 'rgba(255,255,255,0.12)' }]} />
          {lockAt !== null ? <Stripes left={lockAt} /> : null}
          <View pointerEvents="none" style={[styles.rail, { width: `${pos * 100}%`, backgroundColor: c.accent }]} />
          <View pointerEvents="none" style={[styles.thumb, { left: `${pos * 100}%`, backgroundColor: c.textPrimary }]} />
        </View>
        <StepButton sign="plus" label={stepLabels?.[1] ?? tr('Longer')} disabled={index >= count - 1} onPress={() => step(1)} />
      </View>
      {ticks && ticks.length > 0 ? (
        <View style={styles.ticks} importantForAccessibility="no-hide-descendants">
          {ticks.map((v) => {
            const p = positionOf(nearestIndex(stops, v), count);
            return (
              <Text
                key={v}
                numberOfLines={1}
                style={[
                  t.caption,
                  styles.tick,
                  {
                    left: `${p * 100}%`,
                    color: c.textMuted,
                    textAlign: p === 0 ? 'left' : p === 1 ? 'right' : 'center',
                    transform: [{ translateX: p === 0 ? 0 : p === 1 ? -TICK_WIDTH : -TICK_WIDTH / 2 }],
                  },
                ]}
              >
                {format(v)}
              </Text>
            );
          })}
        </View>
      ) : null}
    </View>
  );
}

function StepButton({ sign, label, disabled, onPress }: { sign: 'minus' | 'plus'; label: string; disabled: boolean; onPress: () => void }) {
  const { c, t } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.step,
        { borderColor: c.glassBorder, opacity: disabled ? 0.4 : pressed ? 0.7 : 1 },
      ]}
    >
      {sign === 'plus' ? (
        <Icon name="plus" size={20} color={c.textPrimary} />
      ) : (
        <Text style={[t.button, { fontSize: 22, lineHeight: 24, color: c.textPrimary }]}>−</Text>
      )}
    </Pressable>
  );
}

function Stripes({ left }: { left: number }) {
  return (
    <View pointerEvents="none" style={[styles.stripes, { left: `${left * 100}%` }]}>
      {Array.from({ length: 24 }, (_, i) => (
        <View key={i} style={styles.stripe} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: space.sm },
  big: { textAlign: 'center' },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  track: { flex: 1, height: MIN_TOUCH, justifyContent: 'center' },
  rail: { position: 'absolute', left: 0, right: 0, height: TRACK_H, borderRadius: TRACK_H / 2 },
  thumb: {
    position: 'absolute',
    width: THUMB_W,
    height: THUMB_H,
    marginLeft: -THUMB_W / 2,
    borderRadius: THUMB_W / 2,
    shadowColor: '#000',
    shadowOpacity: 0.4,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 2 },
    elevation: 3,
  },
  stripes: { position: 'absolute', right: 0, height: 8, flexDirection: 'row', overflow: 'hidden', gap: 4, borderRadius: 4 },
  stripe: { width: 3, height: 8, backgroundColor: 'rgba(255,255,255,0.18)', transform: [{ skewX: '-30deg' }] },
  step: {
    width: MIN_TOUCH,
    height: MIN_TOUCH,
    borderRadius: MIN_TOUCH / 2,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ticks: { height: 16, marginHorizontal: MIN_TOUCH + space.md },
  // A fixed width, or "4 h" near the end of the bar breaks in two.
  tick: { position: 'absolute', width: TICK_WIDTH, fontSize: 11 },
});
