import React, { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';

import {
  BreathPills,
  Chip,
  Figure8,
  GlassButton,
  PrimaryButton,
  ScreenBackground,
} from '@/components';
import { FIG8_HEIGHT, FIG8_WIDTH } from '@/config/constants';
import { loopPillLabel } from '@/lib/firmness';
import { space, useTheme } from '@/theme';

/**
 * "Try a pause now" from the end of onboarding.
 *
 * The real 8, with no app behind it and nothing recorded — so the first time
 * someone meets the pause, it is on their terms.
 */
export default function TryPause() {
  const { c, t, reducedMotion } = useTheme();
  const [phase, setPhase] = useState<'in' | 'out'>('in');
  const [complete, setComplete] = useState(reducedMotion);

  return (
    <ScreenBackground>
      <View style={styles.content}>
        <Chip label="A practice pause · nothing is recorded" tone="tint" style={styles.centered} />

        <Figure8
          width={FIG8_WIDTH}
          height={FIG8_HEIGHT}
          loops={1}
          reducedMotion={reducedMotion}
          onComplete={() => setComplete(true)}
          onBreathChange={setPhase}
          style={styles.centered}
        />

        {reducedMotion ? null : <BreathPills phase={phase} />}
        <Chip label={loopPillLabel(1)} tone="neutral" style={styles.centered} />

        <Text style={[t.display, styles.centeredText, { color: c.textPrimary }]}>
          Take a breath.
        </Text>
        <Text style={[t.body, styles.centeredText, { color: c.textSecondary }]}>
          Follow the 8: up to breathe in, down to breathe out. This is what you will see when you
          open one of your apps.
        </Text>

        <PrimaryButton
          label={complete ? "That's it. Go to Today" : 'Follow the 8…'}
          disabled={!complete}
          onPress={() => router.replace('/(tabs)/today')}
        />
        <GlassButton label="Skip" onPress={() => router.replace('/(tabs)/today')} />
      </View>
    </ScreenBackground>
  );
}

const styles = StyleSheet.create({
  content: {
    flex: 1,
    justifyContent: 'center',
    gap: space.base,
    paddingHorizontal: space.lg,
  },
  centered: { alignSelf: 'center' },
  centeredText: { textAlign: 'center' },
});
