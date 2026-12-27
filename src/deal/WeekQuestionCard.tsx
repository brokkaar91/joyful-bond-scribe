import React, { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';

import { AppIcon, GlassButton, GlassCard, PrimaryButton, TextButton } from '@/components';
import { tr } from '@/i18n';
import type { WeekQuestion } from '@/lib/checkIn';
import { dealsChanged } from '@/services/deal';
import { useCheckIn } from '@/store/checkIn';
import { useDeal } from '@/store/deal';
import { space, useTheme } from '@/theme';

import { useExample } from './example';
import { useWeekQuestion } from './useLookBack';
import { minutesWord } from './words';

function words(q: WeekQuestion, app: string): { ask: string; yes: string; no: string; after: string } {
  const now = minutesWord(q.deal.day ?? 0);
  const no = tr('No, {time} is fine', { time: now });
  switch (q.kind) {
    case 'less':
      return {
        ask:
          q.enough === 0
            ? tr('This past week you hardly used {app}. Shall we make it {time} a day?', { app, time: minutesWord(q.day) })
            : tr('This past week {enough} of your {now} was enough for {app}. Shall we make it {time}?', { enough: q.enough, now, app, time: q.day }),
        yes: tr('Yes, {time}', { time: minutesWord(q.day) }),
        no,
        after: tr('From tomorrow {time} a day. You were doing that already.', { time: minutesWord(q.day) }),
      };
    case 'more':
      return {
        ask: tr('This past week {now} of {app} was tight: on {hard} days you needed something extra. {then}', { now, app, hard: q.hard, then: q.lock ? tr('What helps you most?') : tr('Shall we make it {time}?', { time: q.day }) }),
        yes: tr('Yes, {time}', { time: minutesWord(q.day) }),
        no,
        after: tr('From tomorrow {time} a day. An agreement you keep helps more than one you break.', { time: minutesWord(q.day) }),
      };
    case 'fits':
      return {
        ask: tr('{now} a day suits you well with {app}. Shall we keep it that way?', { now, app }),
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
  async function answer(said: 'yes' | 'no' | 'lock') {
    if (!question || !sunday) return;
    const { pkg, deal } = question;
    if (question.kind === 'fits' && said === 'no') router.push({ pathname: '/deal', params: { pkg } });
    setSaid(said === 'lock' ? tr('From tomorrow used up is used up. You can always take that rule out again.') : said === 'yes' || question.kind === 'fits' ? text.after : tr('Good, it stays as it is. Until next Sunday.'));
    // Looking at made-up weeks changes nothing.
    if (useExample.getState().on) return;
    if (said !== 'no' && question.kind !== 'fits') {
      await useDeal.getState().changeTomorrow(pkg, said === 'lock' ? { ...deal, lock: true } : { ...deal, day: question.day });
      await dealsChanged([pkg]);
    }
    await useCheckIn.getState().answer(question, sunday, said !== 'no');
  }
  return (
    <GlassCard style={[styles.card, { borderColor: 'rgba(196,181,253,0.5)', backgroundColor: 'rgba(139,123,255,0.12)' }]}>
      <View style={styles.head}>
        <AppIcon packageName={question.pkg} label={label} size={30} />
        <Text accessibilityRole="header" style={[t.label, { flex: 1, color: '#C4B5FD' }]}>{tr('One question about your week')}</Text>
      </View>
      <Text style={[t.bodyMedium, { fontSize: 17, lineHeight: 24, color: c.textPrimary }]}>{text.ask}</Text>
      <View style={styles.buttons}>
        <PrimaryButton label={text.yes} onPress={() => void answer('yes')} style={styles.button} />
        {question.kind === 'more' && question.lock ? (
          <GlassButton label={tr('Used up is used up')} onPress={() => void answer('lock')} style={styles.button} />
        ) : (
          <GlassButton label={text.no} onPress={() => void answer('no')} style={styles.button} />
        )}
      </View>
      {question.kind === 'more' && question.lock ? <TextButton label={text.no} onPress={() => void answer('no')} /> : null}
    </GlassCard>
  );
}

const styles = StyleSheet.create({
  card: { gap: space.md, borderRadius: 24 },
  head: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  buttons: { flexDirection: 'row', gap: space.sm },
  button: { flex: 1, paddingHorizontal: space.sm },
});
