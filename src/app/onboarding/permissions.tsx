import React, { useEffect } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';

import { Chip, GlassCard, OnboardingStep, ProgressRing } from '@/components';
import { PauseLoopNative } from '@/native/PauseLoopNative';
import { setupNotifications } from '@/services/notifications';
import { usePermissions } from '@/store/permissions';
import { space, useTheme } from '@/theme';

/**
 * O3b — permissions, one tap each.
 *
 * Usage access matters even with accessibility granted: it is the fallback path
 * (CLAUDE.md rule 3) and the only source of the 7-day history the onboarding
 * projections need. We never ask for battery-optimisation exemptions.
 */
export default function Permissions() {
  const { c, t } = useTheme();
  const perms = usePermissions();

  useFocusEffect(
    React.useCallback(() => {
      void perms.refresh();
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []),
  );

  useEffect(() => {
    void perms.refresh();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const rows = [
    {
      key: 'accessibility',
      title: 'Accessibility service',
      why: 'Shows the pause the moment you open an app.',
      done: perms.accessibility,
      open: () => PauseLoopNative.openAccessibilitySettings(),
    },
    {
      key: 'usageStats',
      title: 'Usage access',
      why: 'Reads your own screen-time totals, and works as a backup detector.',
      done: perms.usageStats,
      open: () => PauseLoopNative.openUsageAccessSettings(),
    },
    {
      key: 'overlay',
      title: 'Display over other apps',
      why: 'Lets the pause appear on top of the app you just opened.',
      done: perms.overlay,
      open: () => PauseLoopNative.openOverlaySettings(),
    },
    {
      key: 'notifications',
      title: 'Notifications',
      why: 'Nudges, your intention timer and the weekly report.',
      done: perms.notifications,
      open: async () => {
        const granted = await setupNotifications();
        if (!granted) await PauseLoopNative.openNotificationSettings();
      },
    },
  ];

  const doneCount = rows.filter((r) => r.done).length;

  return (
    <OnboardingStep
      step={5}
      title="Just a few taps"
      subtitle="Each tap opens the right setting. You can grant them in any order."
      onContinue={() => router.push('/onboarding/apps')}
      footnote={
        perms.canDetect()
          ? undefined
          : 'Without at least one of the first two, Screenlimit cannot tell when an app opens.'
      }
    >
      <View style={styles.progress}>
        <ProgressRing size={96} stroke={8} progress={doneCount / rows.length} id="perms">
          <Text style={[t.heading, { color: c.textPrimary }]}>
            {doneCount}/{rows.length}
          </Text>
        </ProgressRing>
      </View>

      {rows.map((r) => (
        <Pressable
          key={r.key}
          accessibilityRole="button"
          accessibilityLabel={`${r.title}. ${r.done ? 'Granted' : 'Not granted'}. ${r.why}`}
          onPress={() => void r.open()}
          disabled={r.done}
        >
          <GlassCard style={styles.card}>
            <View style={styles.row}>
              <Text style={[t.heading, { color: c.textPrimary }]}>{r.title}</Text>
              <Chip label={r.done ? 'Granted' : 'Open'} tone={r.done ? 'tint' : 'neutral'} />
            </View>
            <Text style={[t.caption, { color: c.textSecondary }]}>{r.why}</Text>
          </GlassCard>
        </Pressable>
      ))}

      {!perms.nativeAvailable ? (
        <Text style={[t.caption, { color: c.amber }]}>
          This build has no native module, so detection is unavailable. Run a development build on a
          real Android phone.
        </Text>
      ) : null}
    </OnboardingStep>
  );
}

const styles = StyleSheet.create({
  progress: { alignItems: 'center' },
  card: { gap: space.xs },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space.sm },
});
