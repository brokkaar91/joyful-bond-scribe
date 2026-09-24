import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';

import { Icon, OnboardingStep } from '@/components';
import { REACHES } from '@/data/goals';
import { useSettings } from '@/store/settings';
import { space, useTheme } from '@/theme';
import { tr } from '@/i18n';

/** O2 — What do you want back? (v2). Multi-select, nothing is required. */
export default function Reaches() {
  const { c, t } = useTheme();
  const setReaches = useSettings((s) => s.setReaches);
  const [selected, setSelected] = useState<string[]>([]);

  function toggle(key: string) {
    setSelected((prev) => (prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key]));
  }

  return (
    <OnboardingStep
      step={1}
      title={tr('What do you want back from your phone?')}
      subtitle={tr('Pick as many as you like. Your blocks and nudges are built around them.')}
      onContinue={() => {
        void setReaches(selected);
        router.push('/onboarding/goals');
      }}
    >
      <View style={styles.list}>
        {REACHES.map((r) => {
          const on = selected.includes(r.key);
          return (
            <Pressable
              key={r.key}
              accessibilityRole="checkbox"
              accessibilityState={{ checked: on }}
              accessibilityLabel={r.label}
              onPress={() => toggle(r.key)}
              style={[
                styles.row,
                {
                  backgroundColor: on ? c.accentTint : c.glass,
                  borderColor: on ? c.accent : c.glassBorder,
                },
              ]}
            >
              <Text style={[t.heading, { flex: 1, color: c.textPrimary }]}>{r.label}</Text>
              <View
                style={[
                  styles.check,
                  { backgroundColor: on ? c.accent : 'transparent', borderColor: on ? c.accent : 'rgba(255,255,255,0.3)' },
                ]}
              >
                {on ? <Icon name="check" size={16} color={c.textOnAccent} strokeWidth={2.6} /> : null}
              </View>
            </Pressable>
          );
        })}
      </View>
    </OnboardingStep>
  );
}

const styles = StyleSheet.create({
  list: { gap: 10 },
  row: {
    minHeight: 56,
    borderRadius: 18,
    borderWidth: 1.5,
    paddingHorizontal: space.base,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
  },
  check: { width: 28, height: 28, borderRadius: 14, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center' },
});
