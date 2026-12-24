import React, { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';

import { DoorsShield, GlassCard, Icon, OnboardingStep, Reveal, Segmented, StrictShield, useIntro, type IconName } from '@/components';
import { FIRMNESS_META, type Firmness } from '@/lib/firmness';
import { formatDuration, formatHour } from '@/lib/format';
import { listDeepPauseSchedules } from '@/db/repositories';
import { accountsAvailable } from '@/config/accounts';
import { EVENING_BLOCK_ID, STEP } from '@/lib/onboardingSteps';
import { protectionStatus } from '@/lib/protection';
import { registerNudgeActions, scheduleWeeklyReport } from '@/services/notifications';
import { syncNativeWatchLists } from '@/services/foregroundWatcher';
import { firstWithPicture, useAppIcons } from '@/store/icons';
import { usePermissions } from '@/store/permissions';
import { useSettings } from '@/store/settings';
import { useUsage } from '@/store/usage';
import { space, useTheme } from '@/theme';
import { FEATURES } from '@/config/features';
import { tr } from '@/i18n';

/**
 * NO13 — you're protected: the shield closes over the person's own top app
 * like doors (SP4), then what is on now, in a few lines, and how firm the
 * blocks should be. It only says "protected" when detection really runs.
 */
export default function Done() {
  const { c, t } = useTheme();
  const settings = useSettings();
  const usage = useUsage();
  const perms = usePermissions();
  const icons = useAppIcons((s) => s.icons);
  const [firmness, setFirmness] = useState<Firmness>('balanced');
  const [eveningFrom, setEveningFrom] = useState<number | null>(null);
  useEffect(() => {
    void listDeepPauseSchedules().then((list) => setEveningFrom(list.find((s) => s.id === EVENING_BLOCK_ID && s.enabled)?.fromHour ?? null));
  }, []);
  const play = useIntro();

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
    // Without notifications these can fail; setup still finishes.
    await registerNudgeActions().catch(() => undefined);
    await scheduleWeeklyReport().catch(() => undefined);
    await syncNativeWatchLists().catch(() => undefined);
    // Before the paywall: an optional account (Google or an e-mail code), when
    // this build has one. Then Premium; "Continue with the free version" is
    // always on that screen.
    if (accountsAvailable()) router.replace('/onboarding/account');
    else router.replace({ pathname: '/paywall', params: { source: 'onboarding' } });
  }

  // The app the shield closes over: the one used most, and one with a picture people know.
  const usual = settings.baseline?.perAppDailyMinutes ?? {};
  const first = firstWithPicture(
    scrollApps.map((a) => ({ pkg: a.package, label: a.label })).sort((a, b) => (usual[b.pkg] ?? 0) - (usual[a.pkg] ?? 0)),
    icons,
  );
  const rows: { icon: IconName; label: string; value: string }[] = [
    { icon: 'lock', label: tr('Pause'), value: scrollApps.map((a) => a.label).join(', ') || tr('No apps yet') },
    ...(eveningFrom !== null
      ? [{ icon: 'moon' as IconName, label: tr('Your evening'), value: tr('Closed every evening from {time}', { time: formatHour(eveningFrom) }) }]
      : []),
    ...(FEATURES.ai ? [{ icon: 'bulb' as IconName, label: tr('Think first'), value: aiApps.map((a) => a.label).join(', ') || tr('No AI apps') }] : []),
    {
      icon: 'bars',
      label: tr('App limit'),
      value: settings.budgetMin === 0 ? tr('Not set yet') : tr('{limit} a day', { limit: formatDuration(settings.budgetMin) }),
    },
  ];

  return (
    <OnboardingStep
      step={STEP.done}
      title={ready ? tr('You’re protected') : tr('Almost ready')}
      subtitle={
        ready
          ? tr('Your first blocks are on. Open one of your apps and see what happens.')
          : detecting
            ? tr('No apps are chosen yet. Pick them in Settings → Apps whenever you are ready.')
            : tr('Everything is set, but ScreenLimit cannot see which app opens yet. Turn detection on from Today whenever you are ready.')
      }
      ctaLabel={tr('Continue')}
      onContinue={() => void finish()}
    >
      <View style={styles.badge}>
        {ready && first ? (
          <DoorsShield play={play} size={150} packageName={first.pkg} label={first.label}>
            <Icon name="lock" size={46} color="#F1EDFF" strokeWidth={2.4} />
          </DoorsShield>
        ) : (
          <StrictShield size={110} tone={ready ? 'mint' : 'amber'}>
            <Icon name={ready ? 'check' : 'alert'} size={36} color="#F1EDFF" strokeWidth={2.6} />
          </StrictShield>
        )}
      </View>

      <Reveal play={play && ready} delay={1800} style={styles.rest}>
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
        {tr('You can change all of this later. Every block can be opened anyway, except in Strict mode. You switch that on yourself, and even then your app opens after a short wait.')}
      </Text>
      </Reveal>
    </OnboardingStep>
  );
}

const styles = StyleSheet.create({
  badge: { alignItems: 'center', justifyContent: 'center', paddingVertical: space.sm },
  rest: { gap: space.base },
  list: { paddingHorizontal: space.base, borderRadius: 24 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 64, paddingVertical: space.sm },
  tile: { width: 40, height: 40, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  card: { gap: space.md },
});
