import React, { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';

import { FactCard, GlassCard, OnboardingStep, Segmented, Tile } from '@/components';
import { AI_PACKAGES } from '@/data/apps';
import { factById } from '@/data/facts';
import { upsertApp } from '@/db/repositories';
import type { Firmness } from '@/lib/firmness';
import { useSettings } from '@/store/settings';
import { space, useTheme } from '@/theme';

/** The AI strictness choice, phrased the way O2b does. */
const LEVELS: { value: 'off' | Firmness; label: string; description: string }[] = [
  { value: 'off', label: 'Off', description: 'No pause on AI apps.' },
  {
    value: 'gentle',
    label: 'Ask me',
    description: 'One question before an AI app opens: can you do this without AI?',
  },
  {
    value: 'balanced',
    label: 'Think timer',
    description: 'Ask me, plus a 2-minute think timer before AI opens.',
  },
];

/** O2b — Your own mind: the AI pillar. */
export default function AiStep() {
  const { c, t } = useTheme();
  const setFirmness = useSettings((s) => s.setFirmness);
  const setModule = useSettings((s) => s.setModule);

  const [level, setLevel] = useState<'off' | Firmness>('gentle');
  const [apps, setApps] = useState<string[]>(['com.openai.chatgpt']);

  const drop = factById('pnas-2025-maths-drop');
  const hints = factById('pnas-2025-hints');

  async function save() {
    await setModule('ai', level !== 'off');
    if (level !== 'off') await setFirmness('ai', level);
    for (const [pkg, label] of Object.entries(AI_PACKAGES)) {
      await upsertApp({ package: pkg, label, category: 'ai', selected: apps.includes(pkg) });
    }
    router.push('/onboarding/accessibility');
  }

  function toggle(pkg: string) {
    setApps((prev) => (prev.includes(pkg) ? prev.filter((p) => p !== pkg) : [...prev, pkg]));
  }

  const current = LEVELS.find((l) => l.value === level);

  return (
    <OnboardingStep
      step={3}
      title="Keep your mind your own."
      subtitle="AI is useful. But if it does all the thinking, your own skills get less practice. Screenlimit helps you think first, and use AI on purpose."
      onContinue={() => void save()}
      footnote="You can change or switch this off anytime in Settings."
    >
      {drop ? <FactCard fact={drop} compact /> : null}
      {hints ? <FactCard fact={hints} compact /> : null}

      <GlassCard style={styles.card}>
        <Text style={[t.label, { color: c.textMuted }]}>AI control</Text>
        <Segmented
          options={LEVELS.map((l) => ({ value: l.value, label: l.label }))}
          value={level}
          onChange={setLevel}
        />
        {current ? (
          <Text style={[t.caption, { color: c.textSecondary }]}>{current.description}</Text>
        ) : null}
      </GlassCard>

      {level !== 'off' ? (
        <GlassCard style={styles.card}>
          <Text style={[t.label, { color: c.textMuted }]}>Your AI apps</Text>
          <View style={styles.grid}>
            {Object.entries(AI_PACKAGES).map(([pkg, label]) => (
              <Tile
                key={pkg}
                label={label}
                selected={apps.includes(pkg)}
                onPress={() => toggle(pkg)}
                style={styles.tile}
              />
            ))}
          </View>
        </GlassCard>
      ) : null}
    </OnboardingStep>
  );
}

const styles = StyleSheet.create({
  card: { gap: space.md },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: space.md },
  tile: { flexGrow: 1, flexBasis: '45%' },
});
