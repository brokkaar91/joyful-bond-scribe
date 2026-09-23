import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { router } from 'expo-router';

import { OnboardingStep, Tile } from '@/components';
import { REACHES } from '@/data/goals';
import { useSettings } from '@/store/settings';
import { space } from '@/theme';

/** O1 — What do you want back? Multi-select, nothing is required. */
export default function Reaches() {
  const setReaches = useSettings((s) => s.setReaches);
  const [selected, setSelected] = useState<string[]>([]);

  function toggle(key: string) {
    setSelected((prev) => (prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key]));
  }

  return (
    <OnboardingStep
      step={1}
      title="What do you want back?"
      subtitle="Tap what matters to you. Pick as many as you like."
      onContinue={() => {
        void setReaches(selected);
        router.push('/onboarding/goals');
      }}
    >
      <View style={styles.grid}>
        {REACHES.map((r) => (
          <Tile
            key={r.key}
            label={r.label}
            selected={selected.includes(r.key)}
            onPress={() => toggle(r.key)}
            style={styles.tile}
          />
        ))}
      </View>
    </OnboardingStep>
  );
}

const styles = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: space.md },
  tile: { flexGrow: 1, flexBasis: '45%' },
});
