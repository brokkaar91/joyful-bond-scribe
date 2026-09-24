import React, { useCallback, useState } from 'react';
import { Share, StyleSheet, Text, View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';

import { GlassButton, GlassCard, PrimaryButton, SettingsScreen, TextButton } from '@/components';
import {
  CHALLENGE_DAYS,
  TRIAL_REMINDER_MS,
  challengeDay,
  challengeResult,
  isChallengeOver,
  type ChallengeResult,
} from '@/lib/challenge';
import { challengeShareText } from '@/lib/feedback';
import { formatDuration } from '@/lib/format';
import { maybeRequestReview } from '@/services/review';
import * as systemUsage from '@/services/usage';
import { startMyChallenge } from '@/services/challenge';
import { usePremium } from '@/store/premium';
import { space, useTheme } from '@/theme';

function formatDay(ms: number): string {
  return new Date(ms).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' });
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

  useFocusEffect(
    useCallback(() => {
      if (!challenge) return;
      const over = isChallengeOver(challenge, new Date());
      void systemUsage.completeDays(CHALLENGE_DAYS + 1).then((days) => {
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
      <SettingsScreen backLabel="Back" title="7-day challenge" subtitle="Seven days of winning time back, measured against your week before ScreenLimit.">
        <PrimaryButton label="Start a 7-day challenge" onPress={() => void startMyChallenge({})} />
      </SettingsScreen>
    );
  }

  const now = new Date();
  const day = challengeDay(challenge, now);
  const over = isChallengeOver(challenge, now);
  const back = result?.minutesBack ?? 0;
  const trialRunning = challenge.withTrial && !over && entitlement.kind === 'trial';

  return (
    <SettingsScreen
      backLabel="Back"
      title={over ? 'Your week is done' : `Day ${day} of ${CHALLENGE_DAYS}`}
      subtitle={
        over
          ? 'Here is what you won back, against the week before ScreenLimit.'
          : 'Every day under your “before” counts. A day over is just a day, not a debt.'
      }
    >
      <View accessible accessibilityLabel={`Day ${day} of ${CHALLENGE_DAYS}`} style={styles.days}>
        {Array.from({ length: CHALLENGE_DAYS }, (_, i) => i + 1).map((d) => (
          <View
            key={d}
            style={[
              styles.day,
              { backgroundColor: d <= day ? c.accent : c.glass, borderColor: d <= day ? c.accent : c.glassBorder },
            ]}
          >
            <Text style={[t.caption, { fontWeight: '700', color: d <= day ? c.textOnAccent : c.textSecondary }]}>{d}</Text>
          </View>
        ))}
      </View>

      <GlassCard style={[styles.card, { borderColor: c.accentBorder }]}>
        <Text style={[t.label, { color: c.textSecondary }]}>{over ? 'Won back this week' : 'Won back so far'}</Text>
        <Text style={[t.numeric, { color: c.accent }]}>{formatDuration(back)}</Text>
        {result && result.daysMeasured > 0 ? (
          <Text style={[t.body, { fontSize: 15, color: c.textSecondary }]}>
            {result.daysUnder} of {result.daysMeasured} {result.daysMeasured === 1 ? 'day' : 'days'} under your “before” of{' '}
            {formatDuration(challenge.baselineDaily)} a day. This week: {formatDuration(result.averageDaily)} a day.
          </Text>
        ) : (
          <Text style={[t.body, { fontSize: 15, color: c.textSecondary }]}>
            {challenge.baselineDaily > 0
              ? `Your first full day counts from tomorrow. Your “before”: ${formatDuration(challenge.baselineDaily)} a day.`
              : 'There is no week before ScreenLimit to compare with yet, so this week sets your starting point.'}
          </Text>
        )}
      </GlassCard>

      {trialRunning ? (
        <GlassCard style={styles.card}>
          <Text style={[t.heading, { color: c.textPrimary }]}>Your free week</Text>
          <Text style={[t.body, { fontSize: 15, color: c.textSecondary }]}>
            Premium is free until {formatDay(challenge.endsAt)}. We remind you on {formatDay(challenge.endsAt - TRIAL_REMINDER_MS)}.
            Don’t want to continue? Cancel in Google Play before then and you pay nothing.
          </Text>
          <TextButton label="Manage in Settings" onPress={() => router.push('/settings/subscription')} />
        </GlassCard>
      ) : null}

      {result && (over || result.daysMeasured > 0) ? (
        <GlassButton
          label={over ? 'Share my result' : 'Share my progress'}
          onPress={() => void Share.share({ message: challengeShareText(result, over) })}
        />
      ) : null}

      {over ? (
        <View style={styles.actions}>
          {!entitled ? (
            <PrimaryButton
              label="Keep everything with Premium"
              onPress={() => router.push({ pathname: '/paywall', params: { source: 'challenge' } })}
            />
          ) : null}
          <TextButton label="Start another 7-day challenge" onPress={() => void startMyChallenge({})} />
        </View>
      ) : null}
    </SettingsScreen>
  );
}

const styles = StyleSheet.create({
  days: { flexDirection: 'row', gap: space.sm, justifyContent: 'space-between' },
  day: { flex: 1, aspectRatio: 1, maxWidth: 44, borderRadius: 12, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  card: { gap: space.sm, borderRadius: 24 },
  actions: { gap: space.sm },
});
