import React, { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';

import { GlassCard, Icon, OnboardingStep, Segmented, type IconName } from '@/components';
import { FIRMNESS_META, type Firmness } from '@/lib/firmness';
import { formatBudgetLabel } from '@/lib/format';
import { protectionStatus } from '@/lib/protection';
import { registerNudgeActions, scheduleWeeklyReport } from '@/services/notifications';
import { syncNativeWatchLists } from '@/services/foregroundWatcher';
import { usePermissions } from '@/store/permissions';
import { useSettings } from '@/store/settings';
import { useUsage } from '@/store/usage';
import { space, useTheme } from '@/theme';
import { tr } from '@/i18n';

/**
 * O6 — Ready (v2). What is now switched on, in one list, and how firm the
 * blocks should be. It only says "protected" when detection really runs.
 */
export default function Done() {
  const { c, t } = useTheme();
  const settings = useSettings();
  const usage = useUsage();
  const perms = usePermissions();
  const [firmness, setFirmness] = useState<Firmness>('balanced');

  const selected = usage.apps.filter((a) => a.selected);
  const scrollApps = selected.filter((a) => a.category === 'scroll');
  const aiApps = selected.filter((a) => a.category === 'ai');
  const status = protectionStatus(perms);
  const detecting = status === 'protected' || status === 'backup';
  const hasApps = scrollApps.length + aiApps.length > 0;
  // "Protected" only when detection runs AND there is something to protect.
  const ready = detecting && hasApps;

  async function finish() {
    await settings.setFirmness('scroll', firmness);
    await settings.completeOnboarding();
    await registerNudgeActions();
    await scheduleWeeklyReport();
    await syncNativeWatchLists();
    // The 7-day challenge comes right after the first success; "Continue with
    // the free version" is always on that screen.
    router.replace({ pathname: '/paywall', params: { source: 'onboarding' } });
  }

  const rows: { icon: IconName; label: string; value: string }[] = [
    { icon: 'lock', label: tr('Blocked'), value: scrollApps.map((a) => a.label).join(', ') || tr('No apps yet') },
    { icon: 'bulb', label: tr('Think first'), value: aiApps.map((a) => a.label).join(', ') || tr('No AI apps') },
    {
      icon: 'bars',
      label: tr('Daily limit'),
      value: settings.budgetMin === 0 ? tr('Measuring your first week') : formatBudgetLabel(settings.budgetMin),
    },
  ];

  return (
    <OnboardingStep
      step={6}
      title={ready ? tr('You’re protected') : tr('Almost ready')}
      subtitle={
        ready
          ? tr('Your first blocks are on. Open one of your apps and see what happens.')
          : detecting
            ? tr('No apps are chosen yet. Pick them in Settings → Apps whenever you are ready.')
            : tr('Everything is set, but ScreenLimit cannot see which app opens yet. Turn detection on from Today whenever you are ready.')
      }
      ctaLabel={tr('Go to ScreenLimit')}
      onContinue={() => void finish()}
    >
      <View style={styles.badge}>
        <Svg width="100%" height="100%" style={StyleSheet.absoluteFill}>
          <Defs>
            <LinearGradient id="ready" x1="0" y1="0" x2="1" y2="1">
              <Stop offset="0" stopColor={ready ? c.gradientFrom : c.amber} />
              <Stop offset="1" stopColor={ready ? c.gradientTo : c.amber} />
            </LinearGradient>
          </Defs>
          <Rect x="0" y="0" width="100%" height="100%" rx={24} fill="url(#ready)" />
        </Svg>
        <View>
          <Icon name={ready ? 'check' : 'alert'} size={36} color={c.textOnAccent} strokeWidth={2.6} />
        </View>
      </View>

      <GlassCard padded={false} style={styles.list}>
        {rows.map((r, i) => (
          <View
            key={r.label}
            accessible
            accessibilityLabel={tr('{label}: {value}', { label: r.label, value: r.value })}
            style={[styles.row, i > 0 && { borderTopWidth: 1, borderTopColor: c.hairline }]}
          >
            <View style={[styles.tile, { backgroundColor: 'rgba(255,255,255,0.08)' }]}>
              <Icon name={r.icon} size={20} color={c.textPrimary} />
            </View>
            <View style={{ flex: 1, gap: 2 }}>
              <Text style={[t.caption, { fontWeight: '600', color: c.textSecondary }]}>{r.label}</Text>
              <Text style={[t.heading, { color: c.textPrimary }]}>{r.value}</Text>
            </View>
          </View>
        ))}
      </GlassCard>

      <GlassCard style={styles.card}>
        <Text style={[t.label, { color: c.textSecondary }]}>{tr('How firm should ScreenLimit be?')}</Text>
        <Segmented
          options={(['gentle', 'balanced', 'strict'] as Firmness[]).map((f) => ({
            value: f,
            label: FIRMNESS_META[f].label,
          }))}
          value={firmness}
          onChange={setFirmness}
        />
        <Text style={[t.caption, { color: c.textSecondary }]}>{FIRMNESS_META[firmness].description}</Text>
      </GlassCard>

      <Text style={[t.caption, { fontSize: 14, lineHeight: 20, color: c.textSecondary }]}>
        {tr('You can change all of this later. Every block can be opened anyway — except Strict, which you switch on yourself, and that still keeps one emergency unlock a day.')}
      </Text>
    </OnboardingStep>
  );
}

const styles = StyleSheet.create({
  badge: { width: 76, height: 76, borderRadius: 24, alignItems: 'center', justifyContent: 'center', overflow: 'hidden', alignSelf: 'center' },
  list: { paddingHorizontal: space.base, borderRadius: 24 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 64, paddingVertical: space.sm },
  tile: { width: 40, height: 40, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  card: { gap: space.md },
});
