import React, { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';

import { GlassCard, OnboardingStep, SelectPill, Tile } from '@/components';
import { GOALS, miniLabel } from '@/data/goals';
import { setGoal } from '@/db/repositories';
import { space, useTheme } from '@/theme';
import { tr } from '@/i18n';

/**
 * O2 — More time for.
 *
 * The mini versions the user picks here ARE the alternatives on P4 and the
 * content of the nudges, so this screen is where the app learns what to offer
 * instead of scrolling.
 */
export default function Goals() {
  const { c, t } = useTheme();
  const [selected, setSelected] = useState<string[]>([]);
  const [minis, setMinis] = useState<Record<string, number>>({});

  function toggle(key: string) {
    setSelected((prev) => (prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key]));
  }

  async function save() {
    for (const key of selected) {
      const goal = GOALS.find((g) => g.key === key);
      if (!goal) continue;
      const index = minis[key] ?? 0;
      await setGoal(key, goal.minis, goal.minis[index] ?? goal.minis[0] ?? null);
    }
    router.push('/onboarding/ai');
  }

  const picked = GOALS.filter((g) => selected.includes(g.key));

  return (
    <OnboardingStep
      step={2}
      title={tr('What do you want more time for?')}
      subtitle={tr('Pick what you would rather do. It shows up on the block screen and in your nudges, so there is something better to reach for.')}
      onContinue={() => void save()}
    >
      <View style={styles.grid}>
        {GOALS.map((g) => (
          <Tile
            key={g.key}
            label={g.label}
            selected={selected.includes(g.key)}
            onPress={() => toggle(g.key)}
            style={styles.tile}
          />
        ))}
      </View>

      {picked.map((g) => (
        <GlassCard key={g.key} style={styles.card}>
          <Text style={[t.label, { color: c.textMuted }]}>{tr('Pick a mini version · {label}', { label: g.label })}</Text>
          <View style={styles.minis}>
            {g.minis.map((m, i) => (
              <SelectPill
                key={m}
                label={miniLabel(m)}
                selected={(minis[g.key] ?? 0) === i}
                onPress={() => setMinis((prev) => ({ ...prev, [g.key]: i }))}
              />
            ))}
          </View>
        </GlassCard>
      ))}
    </OnboardingStep>
  );
}

const styles = StyleSheet.create({
  grid: { gap: 10 },
  tile: {},
  card: { gap: space.md },
  minis: { gap: space.sm },
});
