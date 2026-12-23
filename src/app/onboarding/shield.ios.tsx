import React, { useCallback } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';

import { GlassCard, Icon, OnboardingStep, ShieldSegments, useOnShow, type IconName } from '@/components';
import { tr } from '@/i18n';
import { STEP } from '@/lib/onboardingSteps';
import { PauseLoopNative } from '@/native/PauseLoopNative';
import { setupNotifications } from '@/services/notifications';
import { usePermissions } from '@/store/permissions';
import { MIN_TOUCH, space, useTheme } from '@/theme';

type Row = { key: 'screenTime' | 'notifications'; icon: IconName; title: string; body: string; on: boolean };

/**
 * NO12 on an iPhone: two switches instead of three, half of the shield filling
 * with each. Both can wait: "Not now" always works, and Today shows what is off.
 */
export default function ShieldStep() {
  const { c, t } = useTheme();
  const perms = usePermissions();

  useOnShow(
    useCallback(() => {
      void usePermissions.getState().refresh();
    }, []),
  );

  const rows: Row[] = [
    {
      key: 'screenTime',
      icon: 'shield',
      title: tr('The pause before your apps'),
      body: tr('Access to Screen Time, so your iPhone can cover the apps you chose.'),
      on: perms.accessibility,
    },
    { key: 'notifications', icon: 'msg', title: tr('Your evening reminder'), body: tr('Notifications: check-ins and your weekly report. Never more than you set.'), on: perms.notifications },
  ];
  const firstOff = rows.find((r) => !r.on);
  const next = () => router.push('/onboarding/done');

  async function ask(key: Row['key']) {
    if (key === 'screenTime') await PauseLoopNative.openAccessibilitySettings();
    else if (!(await setupNotifications())) await PauseLoopNative.openNotificationSettings();
    await perms.refresh();
  }

  return (
    <OnboardingStep
      step={STEP.shield}
      title={tr('Switch your shield on')}
      subtitle={tr('Two switches, and ScreenLimit can step in at the right moment.')}
      ctaLabel={firstOff ? tr('Switch on') : tr('Continue')}
      onContinue={() => (firstOff ? void ask(firstOff.key) : next())}
      skipLabel={firstOff ? tr('Not now') : undefined}
      onSkip={next}
    >
      <ShieldSegments done={rows.map((r) => r.on)} />

      <GlassCard padded={false} style={styles.list}>
        {rows.map((r, i) => (
          <Pressable
            key={r.key}
            accessibilityRole="button"
            accessibilityState={{ checked: r.on }}
            accessibilityLabel={`${r.title}. ${r.on ? tr('Allowed') : r.body}`}
            disabled={r.on}
            onPress={() => void ask(r.key)}
            style={[styles.row, i > 0 && { borderTopWidth: 1, borderTopColor: c.hairline }]}
          >
            <View style={[styles.tile, { backgroundColor: r.on ? 'rgba(52,211,153,0.18)' : 'rgba(255,255,255,0.08)' }]}>
              <Icon name={r.on ? 'check' : r.icon} size={20} color={r.on ? c.accent : c.textPrimary} strokeWidth={2} />
            </View>
            <View style={{ flex: 1, gap: 2 }}>
              <Text style={[t.heading, { fontSize: 15, color: c.textPrimary }]}>{r.title}</Text>
              <Text style={[t.caption, { fontSize: 13, lineHeight: 18, color: c.textSecondary }]}>{r.on ? tr('Allowed') : r.body}</Text>
            </View>
            {r.on ? null : <Icon name="chev" size={16} color={c.textMuted} />}
          </Pressable>
        ))}
      </GlassCard>
    </OnboardingStep>
  );
}

const styles = StyleSheet.create({
  list: { paddingHorizontal: space.base, borderRadius: 24 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: MIN_TOUCH + 24, paddingVertical: space.md },
  tile: { width: 40, height: 40, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
});
