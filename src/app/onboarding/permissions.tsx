import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';

import { GlassCard, Icon, OnboardingStep, type IconName } from '@/components';
import { PauseLoopNative } from '@/native/PauseLoopNative';
import { setupNotifications } from '@/services/notifications';
import { usePermissions } from '@/store/permissions';
import { space, useTheme } from '@/theme';
import { tr } from '@/i18n';

/**
 * O5 — the two small extras: showing on top of other apps, and notifications.
 * Detection (accessibility, with its disclosure) and usage access have their
 * own steps before this one, so nothing is asked twice. We never ask for
 * battery-optimisation exemptions.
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

  const done = perms.overlay && perms.notifications;
  const next = () => router.push('/onboarding/done');

  async function allow() {
    if (!perms.overlay) {
      await PauseLoopNative.openOverlaySettings();
      return;
    }
    const granted = await setupNotifications();
    if (!granted) await PauseLoopNative.openNotificationSettings();
    await perms.refresh();
  }

  const rows: { icon: IconName; title: string; body: string; on: boolean }[] = [
    {
      icon: 'shield',
      title: tr('Show on top of other apps'),
      body: tr('Puts the pause screen on top at once, instead of a moment later.'),
      on: perms.overlay,
    },
    {
      icon: 'msg',
      title: tr('Notifications'),
      body: tr('For your check-ins and the weekly report. Never more than you set.'),
      on: perms.notifications,
    },
  ];

  return (
    <OnboardingStep
      step={6}
      title={tr('Two small extras')}
      subtitle={tr('Both optional. ScreenLimit works without them, just a little less smoothly.')}
      ctaLabel={done ? tr('Continue') : perms.overlay ? tr('Allow notifications') : tr('Allow showing on top')}
      onContinue={() => (done ? next() : void allow())}
      skipLabel={done ? undefined : tr('Not now')}
      onSkip={next}
    >
      <GlassCard padded={false} style={styles.list}>
        {rows.map((r, i) => (
          <View key={r.title} style={[styles.row, i > 0 && { borderTopWidth: 1, borderTopColor: c.hairline }]}>
            <View style={[styles.tile, { backgroundColor: r.on ? 'rgba(52,211,153,0.18)' : 'rgba(255,255,255,0.08)' }]}>
              <Icon name={r.on ? 'check' : r.icon} size={20} color={r.on ? c.accent : c.textPrimary} strokeWidth={2} />
            </View>
            <View style={{ flex: 1, gap: 2 }}>
              <Text style={[t.heading, { fontSize: 15, color: c.textPrimary }]}>{r.title}</Text>
              <Text style={[t.caption, { fontSize: 14, lineHeight: 19, color: c.textSecondary }]}>
                {r.on ? tr('Allowed') : r.body}
              </Text>
            </View>
          </View>
        ))}
      </GlassCard>

      {!perms.nativeAvailable ? (
        <Text style={[t.caption, { color: c.amber }]}>
          {tr('This build has no native module, so detection is unavailable. Run a development build on a real Android phone.')}
        </Text>
      ) : null}
    </OnboardingStep>
  );
}

const styles = StyleSheet.create({
  list: { paddingHorizontal: space.base, borderRadius: 24 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 72, paddingVertical: space.md },
  tile: { width: 40, height: 40, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
});
