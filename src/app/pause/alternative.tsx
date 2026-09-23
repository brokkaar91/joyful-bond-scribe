import React, { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import {
  Chip,
  FactCard,
  GlassButton,
  GlassCard,
  PrimaryButton,
  ScreenBackground,
  TextButton,
} from '@/components';
import { NEEDS, goalByKey, type NeedKey } from '@/data/goals';
import { PauseLoopNative } from '@/native/PauseLoopNative';
import { pauseScreenClosed } from '@/services/foregroundWatcher';
import { usePause } from '@/store/pause';
import { space, useTheme } from '@/theme';

/**
 * P4 — the alternative.
 *
 * Whatever the user said they were looking for, we offer one of THEIR OWN mini
 * versions from O2 — never a generic suggestion. "Open anyway" stays on screen.
 */
export default function AlternativeScreen() {
  const { c, t } = useTheme();
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{ need?: string }>();
  const need = (params.need ?? 'bored') as NeedKey;

  const active = usePause((s) => s.active);
  const resolve = usePause((s) => s.resolve);
  const suggest = usePause((s) => s.suggestAlternative);

  const [alternative, setAlternative] = useState<{ goalKey: string; mini: string } | null>(null);

  useEffect(() => {
    void suggest(need).then(setAlternative);
  }, [need, suggest]);

  const needLabel = NEEDS.find((n) => n.key === need)?.label ?? 'Something else';

  async function doIt() {
    await resolve('alternative', { need, ...(alternative ? { alternative: alternative.mini } : {}) });
    pauseScreenClosed();
    await PauseLoopNative.goHome();
    router.dismissAll();
  }

  async function openAnyway() {
    await resolve('opened', { need });
    pauseScreenClosed();
    await PauseLoopNative.closePause();
    router.dismissAll();
  }

  return (
    <ScreenBackground>
      <ScrollView
        contentContainerStyle={[
          styles.content,
          { paddingTop: insets.top + space.xxl, paddingBottom: insets.bottom + space.lg },
        ]}
      >
        <Chip label={needLabel} tone="tint" />

        {alternative ? (
          <>
            <Text style={[t.display, { color: c.textPrimary }]}>{alternative.mini}</Text>
            <Text style={[t.body, { color: c.textSecondary }]}>
              From your own goals. A couple of minutes is enough.
            </Text>
          </>
        ) : (
          <>
            <Text style={[t.display, { color: c.textPrimary }]}>Take two minutes.</Text>
            <Text style={[t.body, { color: c.textSecondary }]}>
              You have not picked any alternatives yet. You can add them in Settings → Your goals.
            </Text>
          </>
        )}

        {alternative ? (
          <GlassCard>
            <Text style={[t.label, { color: c.textMuted }]}>Instead of scrolling</Text>
            <View style={styles.row}>
              <Text style={[t.bodyMedium, { color: c.textPrimary }]}>
                {goalByKey(alternative.goalKey)?.label ?? alternative.goalKey}
              </Text>
              <Chip label="from your goals" />
            </View>
          </GlassCard>
        ) : null}

        {active?.fact ? <FactCard fact={active.fact} compact /> : null}

        <View style={styles.actions}>
          <PrimaryButton label="I'll do it" onPress={() => void doIt()} />
          <GlassButton label="Something else" onPress={() => router.back()} />
          <TextButton label="Open anyway" onPress={() => void openAnyway()} />
        </View>
      </ScrollView>
    </ScreenBackground>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: space.lg, gap: space.base },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space.sm, marginTop: space.sm },
  actions: { gap: space.md, marginTop: space.sm },
});
