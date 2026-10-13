import React, { useEffect, useRef, useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
} from 'react-native';
import * as Haptics from 'expo-haptics';

import { wheelIndex } from '@/lib/slider';
import { useSettings } from '@/store/settings';
import { space, useTheme } from '@/theme';
import { tr } from '@/i18n';

/**
 * A block's hours as two wheels, "From" and "Until", like an alarm clock
 * (Geoff, 2026-10-13: design TS2, instead of the two-thumb slider that got
 * confusing through the night). Whole hours, as blocks are stored.
 */

const ITEM_H = 48;
const VISIBLE = 5;
const HOURS = Array.from({ length: 24 }, (_, h) => h);
const VIOLET = '#C9B4FF';
const MINT = '#6EE7B7';

const clock = (h: number) => `${String(h).padStart(2, '0')}:00`;

function tick() {
  if (!useSettings.getState().hapticsEnabled) return;
  void Haptics.selectionAsync().catch(() => undefined);
}

export default function TimeWheels({
  from,
  to,
  onChange,
}: {
  from: number;
  to: number;
  onChange: (from: number, to: number) => void;
}) {
  return (
    <View style={styles.pair}>
      <HourWheel label={tr('From')} value={from} tint={VIOLET} onChange={(h) => onChange(h, to)} />
      <HourWheel label={tr('Until')} value={to} tint={MINT} onChange={(h) => onChange(from, h)} />
    </View>
  );
}

function HourWheel({ label, value, tint, onChange }: { label: string; value: number; tint: string; onChange: (hour: number) => void }) {
  const { c, t } = useTheme();
  const scroll = useRef<ScrollView>(null);
  const [shown, setShown] = useState(value);
  const shownRef = useRef(value);
  const dragging = useRef(false);

  // Follow a value set from outside (a template, say) without fighting a finger.
  useEffect(() => {
    if (dragging.current || value === shownRef.current) return;
    shownRef.current = value;
    setShown(value);
    scroll.current?.scrollTo({ y: value * ITEM_H, animated: true });
  }, [value]);

  function onScroll(e: NativeSyntheticEvent<NativeScrollEvent>) {
    const i = wheelIndex(e.nativeEvent.contentOffset.y, ITEM_H, HOURS.length);
    if (i === shownRef.current) return;
    shownRef.current = i;
    setShown(i);
    tick();
  }

  function settle(e: NativeSyntheticEvent<NativeScrollEvent>) {
    dragging.current = false;
    const i = wheelIndex(e.nativeEvent.contentOffset.y, ITEM_H, HOURS.length);
    shownRef.current = i;
    setShown(i);
    if (i !== value) onChange(i);
  }

  function pick(h: number) {
    tick();
    shownRef.current = h;
    setShown(h);
    scroll.current?.scrollTo({ y: h * ITEM_H, animated: true });
    if (h !== value) onChange(h);
  }

  const step = (delta: number) => pick((value + delta + 24) % 24);

  return (
    <View style={styles.column}>
      <Text style={[t.caption, styles.label, { color: c.textSecondary }]}>{label}</Text>
      <View
        accessible
        accessibilityRole="adjustable"
        accessibilityLabel={label}
        accessibilityValue={{ text: clock(value) }}
        accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
        onAccessibilityAction={(e) => step(e.nativeEvent.actionName === 'increment' ? 1 : -1)}
        style={[styles.wheel, { backgroundColor: 'rgba(0,0,0,0.25)' }]}
      >
        <View pointerEvents="none" style={[styles.band, { borderColor: tint, backgroundColor: `${tint}26` }]} />
        <ScrollView
          ref={scroll}
          nestedScrollEnabled
          showsVerticalScrollIndicator={false}
          snapToInterval={ITEM_H}
          decelerationRate="fast"
          scrollEventThrottle={16}
          contentContainerStyle={styles.items}
          onLayout={() => scroll.current?.scrollTo({ y: value * ITEM_H, animated: false })}
          onScrollBeginDrag={() => {
            dragging.current = true;
          }}
          onScroll={onScroll}
          onMomentumScrollEnd={settle}
          onScrollEndDrag={(e) => {
            // A slow drag ends without momentum; a fling settles in onMomentumScrollEnd.
            const v = e.nativeEvent.velocity?.y ?? 0;
            if (Math.abs(v) < 0.05) settle(e);
          }}
          importantForAccessibility="no-hide-descendants"
        >
          {HOURS.map((h) => {
            const on = h === shown;
            const near = Math.abs(h - shown) === 1;
            return (
              <Pressable key={h} onPress={() => pick(h)} style={styles.item}>
                <Text
                  style={[
                    on ? t.display : t.body,
                    on ? styles.on : near ? styles.near : styles.off,
                    { color: on ? c.textPrimary : c.textMuted, opacity: on ? 1 : near ? 0.85 : 0.45 },
                  ]}
                >
                  {clock(h)}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  pair: { flexDirection: 'row', gap: space.md },
  column: { flex: 1, gap: 6 },
  label: { textAlign: 'center' },
  wheel: { height: ITEM_H * VISIBLE, borderRadius: 22, overflow: 'hidden' },
  band: {
    position: 'absolute',
    left: 6,
    right: 6,
    top: ITEM_H * Math.floor(VISIBLE / 2),
    height: ITEM_H,
    borderRadius: 16,
    borderWidth: 1.5,
  },
  items: { paddingVertical: ITEM_H * Math.floor(VISIBLE / 2) },
  item: { height: ITEM_H, alignItems: 'center', justifyContent: 'center' },
  on: { fontSize: 34, lineHeight: 40 },
  near: { fontSize: 22, lineHeight: 28 },
  off: { fontSize: 19, lineHeight: 24 },
});
