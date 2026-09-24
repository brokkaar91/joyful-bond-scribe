import React from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import {
  FactCard,
  Figure8Mark,
  GlassCard,
  PrimaryButton,
  ScreenBackground,
} from '@/components';
import { factById } from '@/data/facts';
import { space, useTheme } from '@/theme';

const ROWS = [
  {
    title: 'Gets why you reach',
    body: 'Bored, tired, avoiding something? One tap gets you something that actually helps.',
  },
  {
    title: 'Keeps your mind your own',
    body: 'Before you open an AI app: can you do this yourself first?',
  },
  {
    title: 'Gives your time back',
    body: 'To what matters to you: reading, moving, friends or rest.',
  },
];

/** O0 — Welcome. */
export default function Welcome() {
  const { c, t } = useTheme();
  const insets = useSafeAreaInsets();
  const fact = factById('pnas-2023-pause-app');

  return (
    <ScreenBackground>
      <ScrollView
        contentContainerStyle={[
          styles.content,
          { paddingTop: insets.top + space.xxl, paddingBottom: insets.bottom + space.lg },
        ]}
      >
        <View style={styles.brand}>
          <Figure8Mark size={64} id="welcome" />
          <Text style={[t.heading, { color: c.textPrimary, fontSize: 22 }]}>Screenlimit</Text>
        </View>

        <Text style={[t.display, { color: c.textPrimary }]}>
          Use your phone.{'\n'}Don&apos;t let it use you.
        </Text>
        <Text style={[t.body, { color: c.textSecondary }]}>
          Pause before you scroll. Think before you prompt. The awareness app that shows what your
          phone and AI really cost you.
        </Text>

        <View style={styles.rows}>
          {ROWS.map((r) => (
            <GlassCard key={r.title} style={styles.row}>
              <Text style={[t.heading, { color: c.textPrimary }]}>{r.title}</Text>
              <Text style={[t.caption, { color: c.textSecondary }]}>{r.body}</Text>
            </GlassCard>
          ))}
        </View>

        {fact ? <FactCard fact={fact} compact /> : null}

        <PrimaryButton
          label="Start · takes 2 minutes"
          onPress={() => router.push('/onboarding/reaches')}
        />
        <Text style={[t.caption, styles.centered, { color: c.textMuted }]}>
          No account needed. Everything stays on your phone.
        </Text>
      </ScrollView>
    </ScreenBackground>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: space.lg, gap: space.base },
  brand: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  rows: { gap: space.md },
  row: { gap: space.xs },
  centered: { textAlign: 'center' },
});
