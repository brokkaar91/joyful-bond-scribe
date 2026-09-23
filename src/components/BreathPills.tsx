import React from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { radius, space, useTheme } from '@/theme';

/**
 * The "In 4" / "Out 4" pills under the 8. The active one is tinted and bold and
 * switches exactly at 4 s, driven by the same clock as the animation.
 */
export default function BreathPills({ phase }: { phase: 'in' | 'out' }) {
  const { c, t } = useTheme();
  return (
    <View style={styles.row} accessibilityLiveRegion="polite">
      <Pill label="In 4" active={phase === 'in'} />
      <Pill label="Out 4" active={phase === 'out'} />
    </View>
  );

  function Pill({ label, active }: { label: string; active: boolean }) {
    return (
      <View
        style={[
          styles.pill,
          { backgroundColor: active ? 'rgba(122,92,250,0.14)' : 'transparent' },
        ]}
      >
        <Text
          style={[
            t.bodyMedium,
            { color: c.textSecondary, fontWeight: active ? '700' : '400' },
          ]}
        >
          {label}
        </Text>
      </View>
    );
  }
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: space.sm, justifyContent: 'center' },
  pill: { paddingHorizontal: space.base, paddingVertical: space.sm, borderRadius: radius.pill },
});
