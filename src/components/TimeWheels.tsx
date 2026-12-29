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

import { formatHour } from '@/lib/format';
import { wheelIndex } from '@/lib/slider';
import { useSettings } from '@/store/settings';
import { space, useTheme } from '@/theme';
import { toneOf } from '@/theme/colors';
import { tr } from '@/i18n';

/**
 * A block's hours as two wheels, "From" and "Until", like an alarm clock
 * (Geoff, 2026-10-13: design TS2, instead of the two-thumb slider that got
 * confusing through the night). In half hours: school starts at 8:30.
 */

const ITEM_H = 40;
const VISIBLE = 5;
/** Half hours from midnight: 45 is 22:30. */
const SLOTS = Array.from({ length: 48 }, (_, i) => i);
const slotOf = (hour: number) => Math.round(hour * 2) % 48;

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
  const { c } = useTheme();
  return (
    <View style={styles.pair}>
      <TimeWheel label={tr('From')} value={slotOf(from)} tint={toneOf(c, 'sky').fill} onChange={(slot) => onChange(slot / 2, to)} />
      <TimeWheel label={tr('Until')} value={slotOf(to)} tint={toneOf(c, 'gold').fill} onChange={(slot) => onChange(from, slot / 2)} />
    </View>
  );
}

function TimeWheel({ label, value, tint, onChange }: { label: string; value: number; tint: string; onChange: (slot: number) => void }) {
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
    const i = wheelIndex(e.nativeEvent.contentOffset.y, ITEM_H, SLOTS.length);
    if (i === shownRef.current) return;
    shownRef.current = i;
    setShown(i);
    tick();
  }

  function settle(e: NativeSyntheticEvent<NativeScrollEvent>) {
    dragging.current = false;
    const i = wheelIndex(e.nativeEvent.contentOffset.y, ITEM_H, SLOTS.length);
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

  const step = (delta: number) => pick((value + delta + SLOTS.length) % SLOTS.length);

  return (
    <View style={styles.column}>
      <Text style={[t.caption, styles.label, { color: c.textSecondary }]}>{label}</Text>
      <View
        accessible
        accessibilityRole="adjustable"
        accessibilityLabel={label}
        accessibilityValue={{ text: formatHour(value / 2) }}
        accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
        onAccessibilityAction={(e) => step(e.nativeEvent.actionName === 'increment' ? 1 : -1)}
        style={[styles.wheel, { backgroundColor: c.glass, borderColor: c.glassBorder }]}
      >
        <View pointerEvents="none" style={[styles.band, { borderColor: c.ink, backgroundColor: tint }]} />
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
          {SLOTS.map((h) => {
            const on = h === shown;
            const near = Math.abs(h - shown) === 1;
            return (
              <Pressable key={h} onPress={() => pick(h)} style={styles.item}>
                <Text
                  style={[
                    on ? t.display : t.body,
                    on ? styles.on : styles.off,
                    { color: on ? c.textOnAccent : c.textMuted, opacity: on ? 1 : near ? 0.85 : 0.45 },
                  ]}
                >
                  {formatHour(h / 2)}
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
  wheel: { height: ITEM_H * VISIBLE, borderRadius: 20, borderWidth: 2, overflow: 'hidden' },
  band: {
    position: 'absolute',
    left: 6,
    right: 6,
    top: ITEM_H * Math.floor(VISIBLE / 2),
    height: ITEM_H,
    borderRadius: 14,
    borderWidth: 2,
  },
  items: { paddingVertical: ITEM_H * Math.floor(VISIBLE / 2) },
  item: { height: ITEM_H, alignItems: 'center', justifyContent: 'center' },
  // Room for "10:30 PM" on a narrow phone.
  on: { fontSize: 24, lineHeight: 32 },
  off: { fontSize: 17, lineHeight: 24 },
});
