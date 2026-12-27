import React, { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';

import { AppIcon, GlassButton, GlassCard, PrimaryButton } from '@/components';
import { tr, trCount } from '@/i18n';
import type { WeekQuestion } from '@/lib/checkIn';
import { dealsChanged } from '@/services/deal';
import { useCheckIn } from '@/store/checkIn';
import { useDeal } from '@/store/deal';
import { space, useTheme } from '@/theme';

import { useExample } from './example';
import { useWeekQuestion } from './useLookBack';
import { timesWord } from './words';

function words(q: WeekQuestion, app: string): { ask: string; yes: string; no: string; after: string } {
  const now = q.deal.times ?? 1;
  const no = tr('No, {n} is fine', { n: now });
  switch (q.kind) {
    case 'fewer':
      return {
        ask:
          q.enough === 0
            ? trCount(q.times, 'This past week you hardly opened {app}. Shall we make it once a day?', 'This past week you hardly opened {app}. Shall we make it {n} times a day?', { app })
            : tr('This past week {enough} of your {n} times was enough for {app}. Shall we make it {times}?', { enough: q.enough, n: now, app, times: q.times }),
        yes: trCount(q.times, 'Yes, once', 'Yes, {n} times'),
        no,
        after: tr('From tomorrow {times} a day. You were doing that already.', { times: timesWord(q.times) }),
      };
    case 'more':
      return {
        ask: tr('This past week {now} of {app} was tight: on {hard} days you needed something extra. Shall we make it {times}? An agreement you keep helps more than one you break.', { now: timesWord(now), app, hard: q.hard, times: q.times }),
        yes: trCount(q.times, 'Yes, once', 'Yes, {n} times'),
        no,
        after: tr('From tomorrow {times} a day. A fresh start.', { times: timesWord(q.times) }),
      };
    case 'fits':
      return {
        ask: tr('{times} a day suits you well with {app}. Shall we keep it that way?', { times: timesWord(now).replace(/^./, (x) => x.toUpperCase()), app }),
        yes: tr('Yes, keep it'),
        no: tr('Change it'),
        after: tr('Good, it stays as it is. Until next Sunday.'),
      };
  }
}

/**
 * One question every Sunday (Geoff, 2026-12-27; src/lib/checkIn.ts), on Today
 * and in Insights: answered on one, it is gone on the other. What it changes
 * starts tomorrow, so an evening is never cut short by an answer.
 */
export default function WeekQuestionCard() {
  const { c, t } = useTheme();
  const { question, sunday, label } = useWeekQuestion();
  const [said, setSaid] = useState<string | null>(null);
  if (said) {
    return (
      <GlassCard style={[styles.card, { borderColor: c.accentBorder, backgroundColor: c.accentTint }]}>
        <Text accessibilityLiveRegion="polite" style={[t.bodyMedium, { fontSize: 16, lineHeight: 22, color: c.textPrimary }]}>{said}</Text>
      </GlassCard>
    );
  }
  if (!question || !sunday) return null;
  const text = words(question, label);
  async function answer(yes: boolean) {
    if (!question || !sunday) return;
    const { pkg, deal } = question;
    if (question.kind === 'fits' && !yes) router.push({ pathname: '/deal', params: { pkg } });
    setSaid(yes || question.kind === 'fits' ? text.after : tr('Good, it stays as it is. Until next Sunday.'));
    // Looking at made-up weeks changes nothing.
    if (useExample.getState().on) return;
    if (yes && question.kind !== 'fits') {
      await useDeal.getState().changeTomorrow(pkg, { ...deal, times: question.times });
      await dealsChanged([pkg]);
    }
    await useCheckIn.getState().answer(question, sunday, yes);
  }
  return (
    <GlassCard style={[styles.card, { borderColor: 'rgba(196,181,253,0.5)', backgroundColor: 'rgba(139,123,255,0.12)' }]}>
      <View style={styles.head}>
        <AppIcon packageName={question.pkg} label={label} size={30} />
        <Text accessibilityRole="header" style={[t.label, { flex: 1, color: '#C4B5FD' }]}>{tr('One question about your week')}</Text>
      </View>
      <Text style={[t.bodyMedium, { fontSize: 17, lineHeight: 24, color: c.textPrimary }]}>{text.ask}</Text>
      <View style={styles.buttons}>
        <PrimaryButton label={text.yes} onPress={() => void answer(true)} style={styles.button} />
        <GlassButton label={text.no} onPress={() => void answer(false)} style={styles.button} />
      </View>
    </GlassCard>
  );
}

const styles = StyleSheet.create({
  card: { gap: space.md, borderRadius: 24 },
  head: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  buttons: { flexDirection: 'row', gap: space.sm },
  button: { flex: 1, paddingHorizontal: space.sm },
});
