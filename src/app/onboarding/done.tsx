import React, { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';

import { DoorsShield, GlassCard, Icon, OnboardingStep, Reveal, Segmented, StrictShield, useIntro, type IconName } from '@/components';
import { FIRMNESS_META, type Firmness } from '@/lib/firmness';
import { formatBudgetLabel } from '@/lib/format';
import { listDeepPauseSchedules } from '@/db/repositories';
import { accountsAvailable } from '@/config/accounts';
import { EVENING_BLOCK_ID, STEP } from '@/lib/onboardingSteps';
import { protectionStatus } from '@/lib/protection';
import { registerNudgeActions, scheduleWeeklyReport } from '@/services/notifications';
import { syncNativeWatchLists } from '@/services/foregroundWatcher';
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
  const [firmness, setFirmness] = useState<Firmness>('balanced');
  const [firstBlock, setFirstBlock] = useState<{ label: string; from: number; to: number } | null>(null);
  useEffect(() => {
    void listDeepPauseSchedules().then((list) => {
      const b = list.find((x) => x.id === EVENING_BLOCK_ID && x.enabled);
      setFirstBlock(b ? { label: b.label, from: b.fromHour, to: b.toHour } : null);
    });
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
    await registerNudgeActions();
    await scheduleWeeklyReport();
    await syncNativeWatchLists();
    // Before the paywall: an optional account (Google or an e-mail code), when
    // this build has one. Then the 7-day challenge; "Continue with the free
    // version" is always on that screen.
    if (accountsAvailable()) router.replace('/onboarding/account');
    else router.replace({ pathname: '/paywall', params: { source: 'onboarding' } });
  }

  const first = scrollApps[0];
  const rows: { icon: IconName; label: string; value: string }[] = [
    { icon: 'lock', label: tr('A pause first'), value: scrollApps.map((a) => a.label).join(', ') || tr('No apps yet') },
    ...(firstBlock
      ? [{ icon: 'moon' as IconName, label: tr('Your block'), value: tr('{label}, {from} to {to}', { label: firstBlock.label, from: `${String(firstBlock.from).padStart(2, '0')}:00`, to: `${String(firstBlock.to).padStart(2, '0')}:00` }) }]
      : []),
    ...(FEATURES.ai ? [{ icon: 'bulb' as IconName, label: tr('Think first'), value: aiApps.map((a) => a.label).join(', ') || tr('No AI apps') }] : []),
    {
      icon: 'bars',
      label: tr('Daily limit'),
      value: settings.budgetMin === 0 ? tr('Measuring your first week') : formatBudgetLabel(settings.budgetMin),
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
          <DoorsShield play={play} size={150} packageName={first.package} label={first.label}>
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
        {tr('You can change all of this later. Every block can be opened anyway — except Strict, which you switch on yourself, and even that opens after a short wait.')}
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
