import React, { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';

import { AppIcon, FactCard, GlassCard, Icon, OnboardingStep, Segmented, Tile, useIntro } from '@/components';
import { AI_PACKAGES } from '@/data/apps';
import { factById } from '@/data/facts';
import { upsertApp } from '@/db/repositories';
import { appName } from '@/lib/appName';
import type { Firmness } from '@/lib/firmness';
import { STEP } from '@/lib/onboardingSteps';
import { PauseLoopNative } from '@/native/PauseLoopNative';
import { useMeasured } from '@/store/onboarding';
import { useSettings } from '@/store/settings';
import { space, useTheme } from '@/theme';
import { tr } from '@/i18n';
import { Turtle } from '@/turtle';

/** The AI strictness choice, phrased the way O2b does. */
const LEVELS: { value: 'off' | Firmness; label: string; description: string }[] = [
  {
    value: 'off',
    get label() { return tr('Off'); },
    get description() { return tr('No pause on AI apps.'); },
  },
  {
    value: 'gentle',
    get label() { return tr('Ask me'); },
    get description() { return tr('One question before an AI app opens: can you do this without AI?'); },
  },
  {
    value: 'balanced',
    get label() { return tr('Think timer'); },
    get description() { return tr('Ask me, plus a 2-minute think timer before AI opens.'); },
  },
];

/** O3 — Your own mind: the AI pillar. */
export default function AiStep() {
  const { c, t } = useTheme();
  const setFirmness = useSettings((s) => s.setFirmness);
  const setModule = useSettings((s) => s.setModule);

  const [level, setLevel] = useState<'off' | Firmness>('gentle');
  const [apps, setApps] = useState<string[]>(['com.openai.chatgpt']);
  const measured = useMeasured();
  const play = useIntro();
  const asked = measured?.aiYesterday ?? null;

  // NO11 only for people with an AI app: the AI apps on this phone are the
  // ones chosen; with none, Think first stays on for later and the step is skipped.
  useEffect(() => {
    void PauseLoopNative.getInstalledApps()
      .then(async (installed) => {
        const mine = installed.map((a) => a.packageName).filter((pkg) => pkg in AI_PACKAGES);
        if (mine.length > 0) {
          setApps(mine);
          return;
        }
        for (const [pkg, label] of Object.entries(AI_PACKAGES)) {
          await upsertApp({ package: pkg, label, category: 'ai', selected: false });
        }
        router.replace('/onboarding/shield');
      })
      .catch(() => undefined);
  }, []);

  const drop = factById('pnas-2025-maths-drop');

  async function save() {
    await setModule('ai', level !== 'off');
    if (level !== 'off') await setFirmness('ai', level);
    for (const [pkg, label] of Object.entries(AI_PACKAGES)) {
      await upsertApp({ package: pkg, label, category: 'ai', selected: apps.includes(pkg) });
    }
    router.push('/onboarding/shield');
  }

  function toggle(pkg: string) {
    setApps((prev) => (prev.includes(pkg) ? prev.filter((p) => p !== pkg) : [...prev, pkg]));
  }

  const current = LEVELS.find((l) => l.value === level);

  return (
    <OnboardingStep
      step={STEP.ai}
      title={
        asked
          ? tr('You asked {app} {n} times yesterday', { app: appName(asked.pkg, AI_PACKAGES[asked.pkg]), n: asked.opens })
          : tr('AI is great. Autopilot isn’t.')
      }
      subtitle={tr('When you open ChatGPT, Gemini or another AI app, Turtle Mode asks one question first: can you do this without AI?')}
      onContinue={() => void save()}
      footnote={tr('You can change or switch this off anytime in Settings.')}
    >
      <View style={styles.spark}>
        <Turtle pose="read" height={150} move={play ? 'hop' : 'idle'} />
      </View>
      <View style={[styles.badge, { backgroundColor: c.goldTint }]}>
        <Icon name="bulb" size={16} color={c.link} />
        <Text style={[t.caption, { color: c.goldText }]}>{tr('Only in Turtle Mode')}</Text>
      </View>

      <GlassCard
        accessible
        accessibilityLabel={tr('Example: opening ChatGPT asks, can you do this without AI?')}
        style={[styles.preview, { backgroundColor: 'rgba(7,10,18,0.55)' }]}
      >
        <View style={styles.row}>
          <AppIcon packageName="com.openai.chatgpt" label="ChatGPT" size={34} />
          <Text style={[t.caption, { fontSize: 14, fontFamily: t.label?.fontFamily, color: c.textSecondary }]}>{tr('Opening ChatGPT')}</Text>
        </View>
        <Text style={[t.stat, { fontSize: 24, lineHeight: 28, color: c.textPrimary }]}>{tr('Can you do this without AI?')}</Text>
        <View style={[styles.fakeBtn, { backgroundColor: c.accent }]}>
          <Text style={[t.button, { fontSize: 15, textAlign: 'center', color: c.textOnAccent }]}>{tr('Try it myself for 2 minutes')}</Text>
        </View>
        <View style={[styles.fakeBtn, { borderWidth: 1.5, borderColor: 'rgba(255,255,255,0.18)' }]}>
          <Text style={[t.button, { fontSize: 15, textAlign: 'center', color: c.textPrimary }]}>{tr('Write my first idea, then ask')}</Text>
        </View>
      </GlassCard>

      {drop ? <FactCard fact={drop} compact /> : null}

      <GlassCard style={styles.card}>
        <Text style={[t.label, { color: c.textSecondary }]}>{tr('Think first')}</Text>
        <Segmented
          options={LEVELS.map((l) => ({ value: l.value, label: l.label }))}
          value={level}
          onChange={setLevel}
        />
        {current ? <Text style={[t.caption, { color: c.textSecondary }]}>{current.description}</Text> : null}
      </GlassCard>

      {level !== 'off' ? (
        <View style={styles.list}>
          <Text style={[t.label, { color: c.textSecondary }]}>{tr('Your AI apps')}</Text>
          {Object.entries(AI_PACKAGES).map(([pkg, label]) => (
            <Tile
              key={pkg}
              label={label}
              selected={apps.includes(pkg)}
              onPress={() => toggle(pkg)}
              leading={<AppIcon packageName={pkg} label={label} size={32} />}
            />
          ))}
        </View>
      ) : null}
    </OnboardingStep>
  );
}

const styles = StyleSheet.create({
  spark: { alignItems: 'center', marginVertical: -space.sm },
  badge: { flexDirection: 'row', alignItems: 'center', gap: 6, alignSelf: 'flex-start', paddingHorizontal: 12, paddingVertical: 6, borderRadius: 14 },
  preview: { gap: space.md, borderRadius: 26 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  fakeBtn: { minHeight: 44, borderRadius: 14, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 14, paddingVertical: 8 },
  card: { gap: space.md },
  list: { gap: 10 },
});
