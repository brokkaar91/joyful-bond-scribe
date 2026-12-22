import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { useTheme } from '@/theme';

import { RAISED } from './colors';

/** Monday first; the values are Date#getDay(). */
const DAYS = [1, 2, 3, 4, 5, 6, 0];

/** The seven days as small circles. The last one cannot be switched off: a moment without days is no moment. */
export default function DayPicker({
  days,
  onChange,
  letter,
  name,
}: {
  days: number[];
  onChange: (days: number[]) => void;
  letter: (day: number) => string;
  name: (day: number) => string;
}) {
  const { c, t } = useTheme();
  return (
    <View style={styles.row}>
      {DAYS.map((d) => {
        const on = days.includes(d);
        return (
          <Pressable
            key={d}
            accessibilityRole="checkbox"
            accessibilityState={{ checked: on }}
            accessibilityLabel={name(d)}
            hitSlop={{ top: 6, bottom: 6, left: 3, right: 3 }}
            onPress={() => {
              const next = on ? days.filter((x) => x !== d) : [...days, d];
              if (next.length > 0) onChange(next);
            }}
            style={[styles.day, { backgroundColor: on ? c.accent : RAISED }]}
          >
            <Text style={[t.button, { fontSize: 14, color: on ? c.textOnAccent : c.textSecondary }]}>{letter(d)}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', justifyContent: 'space-between', gap: 5, padding: 12 },
  day: { flex: 1, maxWidth: 40, aspectRatio: 1, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
});
