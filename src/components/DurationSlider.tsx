import React, { useRef, useState } from 'react';
import { PanResponder, Pressable, StyleSheet, Text, View, type LayoutChangeEvent } from 'react-native';
import * as Haptics from 'expo-haptics';

import {
  durationLabel,
  hourAt,
  hourPosition,
  indexAt,
  lastAllowed,
  nearerThumb,
  nearestIndex,
  positionOf,
  rangeSpans,
} from '@/lib/slider';
import { useSettings } from '@/store/settings';
import { MIN_TOUCH, space, useTheme } from '@/theme';
import { tr } from '@/i18n';

import Icon from './Icon';

const TRACK_H = 4;
const THUMB_W = 14;
const THUMB_H = 30;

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
  /** Stop values labelled under the track. */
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
                style={[
                  t.caption,
                  styles.tick,
                  { left: `${p * 100}%`, color: c.textMuted, transform: [{ translateX: p === 0 ? 0 : p === 1 ? -28 : -14 }] },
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

/**
 * The same slider for a block's hours: two thumbs, from and until. A block
 * through the night (22:00 → 07:00) fills both ends of the track.
 */
export function HourRangeSlider({
  from,
  to,
  onChange,
}: {
  from: number;
  to: number;
  onChange: (from: number, to: number) => void;
}) {
  const { c, t } = useTheme();
  const track = useTrack();
  const latest = useRef({ from, to, onChange });
  latest.current = { from, to, onChange };
  const grabbed = useRef<'from' | 'to'>('to');
  const [active, setActive] = useState<'from' | 'to' | null>(null);

  function move(which: 'from' | 'to', fraction: number) {
    const { from: f, to: u, onChange: change } = latest.current;
    const h = hourAt(fraction, which === 'to');
    if (which === 'from' ? h === f : h === u) return;
    tick();
    if (which === 'from') {
      latest.current.from = h;
      change(h, u);
    } else {
      latest.current.to = h;
      change(f, h);
    }
  }

  const pan = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderTerminationRequest: () => false,
      onPanResponderGrant: (e) => {
        const f = track.start(e);
        grabbed.current = nearerThumb(f, latest.current.from, latest.current.to);
        setActive(grabbed.current);
        move(grabbed.current, f);
      },
      onPanResponderMove: (e) => move(grabbed.current, track.at(e)),
      onPanResponderRelease: () => setActive(null),
      onPanResponderTerminate: () => setActive(null),
    }),
  ).current;

  const clock = (h: number) => `${String(h % 24).padStart(2, '0')}:00`;
  const hourStep = (which: 'from' | 'to', delta: number) => {
    tick();
    if (which === 'from') onChange((from + delta + 24) % 24, to);
    else onChange(from, (to + delta + 24) % 24);
  };

  return (
    <View style={styles.wrap}>
      <View style={styles.clocks} importantForAccessibility="no-hide-descendants">
        <Text style={[t.display, styles.clock, { color: active === 'from' ? c.accent : c.textPrimary }]}>{clock(from)}</Text>
        <Text style={[t.caption, { color: c.textSecondary }]}>{tr('to')}</Text>
        <Text style={[t.display, styles.clock, { color: active === 'to' ? c.accent : c.textPrimary }]}>{clock(to)}</Text>
      </View>
      <View onLayout={track.onLayout} style={styles.track} {...pan.panHandlers}>
        <View pointerEvents="none" style={[styles.rail, { backgroundColor: 'rgba(255,255,255,0.12)' }]} />
        {rangeSpans(from, to).map(([a, b]) => (
          <View
            key={a}
            pointerEvents="none"
            style={[styles.rail, { left: `${a * 100}%`, width: `${(b - a) * 100}%`, backgroundColor: c.accent }]}
          />
        ))}
        {(['from', 'to'] as const).map((which) => (
          <View
            key={which}
            accessible
            accessibilityRole="adjustable"
            accessibilityLabel={which === 'from' ? tr('From') : tr('Until')}
            accessibilityValue={{ text: clock(which === 'from' ? from : to) }}
            accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
            onAccessibilityAction={(e) => hourStep(which, e.nativeEvent.actionName === 'increment' ? 1 : -1)}
            style={[
              styles.thumb,
              { left: `${hourPosition(which === 'from' ? from : to, which === 'to') * 100}%`, backgroundColor: c.textPrimary },
            ]}
          />
        ))}
      </View>
      <View style={[styles.ticks, { marginHorizontal: 0 }]} importantForAccessibility="no-hide-descendants">
        {[0, 6, 12, 18, 24].map((h) => (
          <Text
            key={h}
            style={[
              t.caption,
              styles.tick,
              { left: `${(h / 24) * 100}%`, color: c.textMuted, transform: [{ translateX: h === 0 ? 0 : h === 24 ? -16 : -8 }] },
            ]}
          >
            {String(h).padStart(2, '0')}
          </Text>
        ))}
      </View>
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
  tick: { position: 'absolute', fontSize: 11 },
  clocks: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between' },
  clock: { fontSize: 30, lineHeight: 34 },
});
