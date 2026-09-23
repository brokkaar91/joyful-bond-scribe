import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';

import { GlassCard, OnboardingStep } from '@/components';
import { PauseLoopNative } from '@/native/PauseLoopNative';
import { MIN_TOUCH, radius, space, useTheme } from '@/theme';

/**
 * O3a — the Google Play prominent disclosure for the AccessibilityService.
 *
 * This wording is a Play requirement AND a promise. Window content is only read
 * when the user switches on Feed filter or Browser AI, and then only for those
 * apps' packages (CLAUDE.md rule 2). `isAccessibilityTool` is not set: we are
 * not an accessibility tool and do not claim to be one.
 */
const ROWS = [
  { label: 'WHAT PAUSELOOP8 SEES', body: 'Which app you open, and when.' },
  {
    label: 'WHAT PAUSELOOP8 NEVER DOES',
    body: 'Read what you type, read or watch inside an app, tap for you, or send anything anywhere.',
  },
  { label: 'WHY', body: 'Only to show the pause at the right moment.' },
  { label: 'WHERE IT STAYS', body: 'Only on your phone. Nothing is shared or sold.' },
];

export default function AccessibilityDisclosure() {
  const { c, t } = useTheme();
  const [checked, setChecked] = useState(false);

  return (
    <OnboardingStep
      step={4}
      title="How PauseLoop8 knows when you open an app"
      subtitle="For this we use Android's Accessibility Service. Here's what that means:"
      ctaLabel={checked ? 'Open settings' : 'Tick the box first'}
      ctaDisabled={!checked}
      onContinue={() => {
        void PauseLoopNative.openAccessibilitySettings();
        router.push('/onboarding/permissions');
      }}
      skipLabel="Not now (the pause may come a little later)"
      onSkip={() => router.push('/onboarding/permissions')}
    >
      {ROWS.map((r) => (
        <GlassCard key={r.label} style={styles.card}>
          <Text style={[t.label, { color: c.textMuted }]}>{r.label}</Text>
          <Text style={[t.body, { color: c.textPrimary }]}>{r.body}</Text>
        </GlassCard>
      ))}

      <Pressable
        accessibilityRole="checkbox"
        accessibilityState={{ checked }}
        accessibilityLabel="I understand, and I allow PauseLoop8 to use the Accessibility Service."
        onPress={() => setChecked((v) => !v)}
        style={styles.consent}
      >
        <View
          style={[
            styles.box,
            {
              backgroundColor: checked ? c.accentViolet : 'transparent',
              borderColor: checked ? c.accentViolet : c.textMuted,
            },
          ]}
        >
          {checked ? <Text style={styles.tick}>✓</Text> : null}
        </View>
        <Text style={[t.body, styles.consentText, { color: c.textPrimary }]}>
          I understand, and I allow PauseLoop8 to use the Accessibility Service.
        </Text>
      </Pressable>
    </OnboardingStep>
  );
}

const styles = StyleSheet.create({
  card: { gap: space.xs },
  consent: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    minHeight: MIN_TOUCH,
    paddingVertical: space.sm,
  },
  box: {
    width: 26,
    height: 26,
    borderRadius: radius.sm / 2,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tick: { color: '#FFFFFF', fontSize: 16, fontWeight: '700' },
  consentText: { flex: 1 },
});
