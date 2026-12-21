import React, { useCallback, useState } from 'react';
import { Share, StyleSheet, Text, View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';

import {
  GlassButton,
  GlassCard,
  NewsletterCard,
  NotificationsNotice,
  PrimaryButton,
  SettingsScreen,
  TextButton,
  UnlockGrid,
  UnlockSheet,
  UsageAccessNotice,
  useNeedsUsageAccess,
} from '@/components';
import {
  CHALLENGE_DAYS,
  TRIAL_REMINDER_MS,
  challengeDaysToRead,
  challengeResult,
  isChallengeOver,
  shownDay,
  type ChallengeResult,
  type ChallengeUnlock,
} from '@/lib/challenge';
import { challengeShareText } from '@/lib/feedback';
import { formatDuration } from '@/lib/format';
import { maybeRequestReview } from '@/services/review';
import * as systemUsage from '@/services/usage';
import { fillEmptyChallenge, startMyChallenge } from '@/services/challenge';
import { usePremium } from '@/store/premium';
import { useUsage } from '@/store/usage';
import { space, useTheme } from '@/theme';
import { dateLocale, tr, trCount } from '@/i18n';

function formatDay(ms: number): string {
  return new Date(ms).toLocaleDateString(dateLocale(), { weekday: 'long', day: 'numeric', month: 'long' });
}

/**
 * The 7-day challenge: where the week stands, and on day 7 the result. The
 * numbers are the chosen apps against the week before ScreenLimit, from
 * Android's own usage log. A week over the "before" is never shown as a loss.
 */
export default function ChallengeScreen() {
  const { c, t } = useTheme();
  const challenge = usePremium((s) => s.challenge);
  const entitled = usePremium((s) => s.entitled);
  const entitlement = usePremium((s) => s.entitlement);
  const markResultSeen = usePremium((s) => s.markResultSeen);
  const [result, setResult] = useState<ChallengeResult | null>(null);
  const [howTo, setHowTo] = useState<ChallengeUnlock | null>(null);
  const hasApps = useUsage((s) => s.apps.some((a) => a.selected));
  const needsUsageAccess = useNeedsUsageAccess();

  useFocusEffect(
    useCallback(() => {
      void fillEmptyChallenge();
    }, []),
  );

  useFocusEffect(
    useCallback(() => {
      if (!challenge) return;
      const over = isChallengeOver(challenge, new Date());
      void systemUsage.completeDays(challengeDaysToRead(challenge, new Date())).then((days) => {
        const r = challengeResult(challenge, days);
        setResult(r);
        // After a week that went well, Google's own review card, rarely.
        if (over) void maybeRequestReview(r);
      });
      if (over) void markResultSeen();
    }, [challenge, markResultSeen]),
  );

  if (!challenge) {
    return (
      <SettingsScreen help="challenge" backLabel={tr('Back')} title={tr('7-day challenge')} subtitle={tr('Seven days of winning time back, measured against your week before ScreenLimit.')}>
        {needsUsageAccess ? <UsageAccessNotice what={tr('your challenge')} /> : null}
        {hasApps ? (
          <PrimaryButton label={tr('Start a 7-day challenge')} disabled={needsUsageAccess} onPress={() => void startMyChallenge({})} />
        ) : (
          <>
            <Text style={[t.body, { fontSize: 15, color: c.textSecondary }]}>
              {tr('The challenge measures the apps you chose. Choose them first.')}
            </Text>
            <PrimaryButton label={tr('Choose apps')} onPress={() => router.push('/settings/apps')} />
          </>
        )}
      </SettingsScreen>
    );
  }

  const now = new Date();
  const day = shownDay(challenge, now);
  const over = isChallengeOver(challenge, now);
  const back = result?.minutesBack ?? 0;
  const trialRunning = challenge.withTrial && !over && entitlement.kind === 'trial';

  return (
    <SettingsScreen help="challenge"
      backLabel={tr('Back')}
      title={over ? tr('Your week is done') : tr('Day {day} of {total}', { day, total: CHALLENGE_DAYS })}
      subtitle={
        over
          ? tr('Here is what you won back, against the week before ScreenLimit.')
          : tr('Every day under your “before” counts. A day over is just a day, not a debt.')
      }
    >
      {!over ? (
        <>
          <Text style={[t.body, { fontSize: 15, color: c.textSecondary }]}>
            {entitled
              ? tr('Everything is on. Each day puts one feature forward: tap it to see how it works.')
              : tr('Each day puts one Premium feature forward: tap it to see how it works.')}
          </Text>
          <UnlockGrid day={day} onPick={setHowTo} />
          <UnlockSheet unlock={howTo} onClose={() => setHowTo(null)} />
        </>
      ) : null}

      <GlassCard style={[styles.card, { borderColor: c.accentBorder }]}>
        <Text style={[t.label, { color: c.textSecondary }]}>{over ? tr('Won back this week') : tr('Won back so far')}</Text>
        <Text style={[t.numeric, { color: c.accent }]}>{formatDuration(back)}</Text>
        {result && result.daysMeasured > 0 ? (
          <Text style={[t.body, { fontSize: 15, color: c.textSecondary }]}>
            {trCount(
              result.daysMeasured,
              '{under} of {n} day under your “before” of {before} a day. This week: {average} a day.',
              '{under} of {n} days under your “before” of {before} a day. This week: {average} a day.',
              {
                under: result.daysUnder,
                before: formatDuration(challenge.baselineDaily),
                average: formatDuration(result.averageDaily),
              },
            )}
          </Text>
        ) : (
          <Text style={[t.body, { fontSize: 15, color: c.textSecondary }]}>
            {over
              ? tr('Your phone has no screen time for these days, so there is nothing to compare.')
              : challenge.baselineDaily > 0
              ? tr('Your first full day counts from tomorrow. Your “before”: {baselineDaily} a day.', { baselineDaily: formatDuration(challenge.baselineDaily) })
              : tr('There is no week before ScreenLimit to compare with yet, so this week sets your starting point.')}
          </Text>
        )}
      </GlassCard>

      {!over && challenge.packages.length === 0 ? (
        <GlassCard style={styles.card}>
          <Text style={[t.body, { fontSize: 15, color: c.textSecondary }]}>
            {tr('The challenge measures the apps you chose. Choose them first.')}
          </Text>
          <PrimaryButton label={tr('Choose apps')} onPress={() => router.push('/settings/apps')} />
        </GlassCard>
      ) : null}
      {!over ? <NotificationsNotice /> : null}

      {trialRunning ? (
        <GlassCard style={styles.card}>
          <Text style={[t.heading, { color: c.textPrimary }]}>{tr('Your free week')}</Text>
          <Text style={[t.body, { fontSize: 15, color: c.textSecondary }]}>
            {entitlement.willRenew
              ? tr('Premium is free until {endsAt}. We remind you on {reminder}. Don’t want to continue? Cancel in Google Play before then and you pay nothing.', {
                  endsAt: formatDay(challenge.endsAt),
                  reminder: formatDay(challenge.endsAt - TRIAL_REMINDER_MS),
                })
              : tr('You canceled, so you pay nothing. Premium stays on until {endsAt}.', { endsAt: formatDay(challenge.endsAt) })}
          </Text>
          <TextButton label={tr('Manage in Settings')} onPress={() => router.push('/settings/subscription')} />
        </GlassCard>
      ) : null}

      {result && (over || result.daysMeasured > 0) ? (
        <GlassButton
          label={over ? tr('Share my result') : tr('Share my progress')}
          onPress={() => void Share.share({ message: challengeShareText(result, over) })}
        />
      ) : null}

      {over ? (
        <View style={styles.actions}>
          {!entitled ? (
            <PrimaryButton
              label={tr('Keep everything with Premium')}
              onPress={() => router.push({ pathname: '/paywall', params: { source: 'challenge' } })}
            />
          ) : null}
          <TextButton label={tr('Start another 7-day challenge')} onPress={() => void startMyChallenge({})} />
        </View>
      ) : null}
      {over ? <NewsletterCard source="app-challenge" /> : null}
    </SettingsScreen>
  );
}

const styles = StyleSheet.create({
  card: { gap: space.sm, borderRadius: 24 },
  actions: { gap: space.sm },
});
