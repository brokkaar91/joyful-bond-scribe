import React, { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';

import { GlassCard, SelectPill, SettingsScreen, Tile } from '@/components';
import { GOALS, miniLabel } from '@/data/goals';
import { listGoals, removeGoal, setGoal } from '@/db/repositories';
import { space, useTheme } from '@/theme';
import { tr } from '@/i18n';

/** Settings → Your goals: the alternatives a pause can offer. */
export default function GoalsSettings() {
  const { c, t } = useTheme();
  const [selected, setSelected] = useState<string[]>([]);
  const [minis, setMinis] = useState<Record<string, string>>({});

  useEffect(() => {
    void listGoals().then((rows) => {
      setSelected(rows.map((r) => r.goalKey));
      setMinis(Object.fromEntries(rows.map((r) => [r.goalKey, r.mini])));
    });
  }, []);

  async function save() {
    const existing = await listGoals();
    for (const row of existing) {
      if (!selected.includes(row.goalKey)) await removeGoal(row.goalKey);
    }
    for (const key of selected) {
      const goal = GOALS.find((g) => g.key === key);
      if (!goal) continue;
      await setGoal(key, goal.minis, minis[key] ?? goal.minis[0] ?? null);
    }
    router.back();
  }

  function toggle(key: string) {
    setSelected((prev) => (prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key]));
  }

  return (
    <SettingsScreen
      backLabel={tr('Settings')}
      title={tr('Your goals')}
      subtitle={tr('What a pause offers you instead. Keep these small — one or two minutes.')}
      saveLabel={tr('Save')}
      onSave={() => void save()}
    >
      <View style={styles.grid}>
        {GOALS.map((g) => (
          <Tile
            key={g.key}
            label={g.label}
            selected={selected.includes(g.key)}
            onPress={() => toggle(g.key)}
            compact
            style={styles.tile}
          />
        ))}
      </View>

      {GOALS.filter((g) => selected.includes(g.key)).map((g) => (
        <GlassCard key={g.key} style={styles.card}>
          <Text style={[t.label, { color: c.textMuted }]}>{g.label}</Text>
          <View style={styles.minis}>
            {g.minis.map((m) => (
              <SelectPill
                key={m}
                label={miniLabel(m)}
                selected={(minis[g.key] ?? g.minis[0]) === m}
                onPress={() => setMinis((prev) => ({ ...prev, [g.key]: m }))}
              />
            ))}
          </View>
        </GlassCard>
      ))}
    </SettingsScreen>
  );
}

const styles = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: space.md },
  tile: { flexGrow: 1, flexBasis: '45%' },
  card: { gap: space.md },
  minis: { gap: space.sm },
});
