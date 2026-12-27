import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';

import { DoorsShield, Icon, OnboardingStep, Reveal, StrictShield, useIntro } from '@/components';
import { accountsAvailable } from '@/config/accounts';
import { SentenceWhy } from '@/deal/Sentence';
import { insteadInSentence } from '@/lib/instead';
import { STEP } from '@/lib/onboardingSteps';
import { protectionStatus } from '@/lib/protection';
import { scheduleWeeklyReport } from '@/services/notifications';
import { syncNativeWatchLists } from '@/services/foregroundWatcher';
import { firstWithPicture, useAppIcons } from '@/store/icons';
import { useDeal } from '@/store/deal';
import { useInstead } from '@/store/instead';
import { usePermissions } from '@/store/permissions';
import { useSettings } from '@/store/settings';
import { useUsage } from '@/store/usage';
import { space, useTheme } from '@/theme';
import { tr } from '@/i18n';

/**
 * NO13 — you're protected: the shield closes over the person's own top app
 * like doors (SP4), then the agreement they just made. It only says
 * "protected" when detection really runs.
 */
export default function Done() {
  const { c, t } = useTheme();
  const settings = useSettings();
  const usage = useUsage();
  const perms = usePermissions();
  const icons = useAppIcons((s) => s.icons);
  const play = useIntro();
  const base = useDeal((s) => s.base);
  const instead = useInstead((s) => s.chosen);

  const selected = usage.apps.filter((a) => a.selected);
  const scrollApps = selected.filter((a) => a.category === 'scroll');
  const status = protectionStatus(perms);
  const detecting = status === 'protected' || status === 'backup';
  const agreed = scrollApps.length > 0 ? base : null;
  // "Protected" only when detection runs AND there is something to protect.
  const ready = detecting && selected.length > 0;

  async function finish() {
    await settings.completeOnboarding();
    // Notifications are asked when their time in an app is first over (src/lib/askNotifications.ts); until then this may fail.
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

  return (
    <OnboardingStep
      step={STEP.done}
      title={ready ? tr('You’re protected') : tr('Almost ready')}
      subtitle={
        ready
          ? tr('Your agreement holds from now on. Open one of your apps and see what happens.')
          : detecting
            ? tr('No apps are chosen yet. Pick them on Today whenever you are ready.')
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
        {agreed ? <SentenceWhy app={scrollApps.length === 1 ? scrollApps[0]!.label : tr('each app')} deal={agreed} word="all" instead={instead.length > 0 ? insteadInSentence(instead) : null} /> : null}
        <Text style={[t.caption, { fontSize: 14, lineHeight: 20, color: c.textSecondary }]}>
          {tr('You can always change your agreement. Stricter holds at once, more room from tomorrow. And once a day there is an emergency button.')}
        </Text>
      </Reveal>
    </OnboardingStep>
  );
}

const styles = StyleSheet.create({
  badge: { alignItems: 'center', justifyContent: 'center', paddingVertical: space.sm },
  rest: { gap: space.base },
});
