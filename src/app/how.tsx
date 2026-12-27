import React from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { GlassCard, SettingsScreen } from '@/components';
import DealMoves from '@/deal/DealMoves';
import { useDeals } from '@/deal/useDeals';
import { tr } from '@/i18n';
import { EXTRA_MIN, newDayAt } from '@/lib/deal';
import { formatClock } from '@/lib/format';
import { EMERGENCY_OPEN_MIN } from '@/lib/emergency';
import { space, useTheme } from '@/theme';

/** The whole manual of one agreement per app: three moments and a few questions. */
export default function How() {
  const { c, t } = useTheme();
  const { deals } = useDeals();
  const questions = [
    { q: tr('Which time counts?'), a: tr('Only the time you are really in the app. Leave it, or switch your screen off, and it stands still. So stopping early never costs you anything.') },
    { q: tr('When does my shield come up?'), a: tr('Every time you open the app, and when you have been in it for as long as you agreed in one go. Back within a minute? Then it stays away.') },
    { q: tr('What if my minutes are used up?'), a: tr('Then you can take {n} more, after waiting for a moment. That wait gets longer every time. Rather not? Add the rule “used up is used up”.', { n: EXTRA_MIN }) },
    { q: tr('What does the + do?'), a: tr('There are rules you can add to your agreement, like “not after 22:30” or “at most 5 times a day”. The cross takes one out again.') },
    { q: tr('When do I have all my minutes again?'), a: tr('Every morning at {time}. Not at midnight, or you would get new ones in bed.', { time: formatClock(newDayAt(new Date())) }) },
    { q: tr('What is “Then I’ll …”?'), a: tr('What you do instead. Tick a few things: your shield shows one at a time, one that suits the moment, and your month counts how often you chose one.') },
    { q: tr('Can I change my agreement?'), a: tr('Always: tap the app on Today, and then the word. Stricter holds at once. More room starts tomorrow, if you used the app today.') },
    { q: tr('What if I really need an app?'), a: tr('Every shield has an emergency button. Once a day it opens an app for {n} minutes.', { n: EMERGENCY_OPEN_MIN }) },
    { q: tr('What is Shield up?'), a: tr('It closes all your apps for a while, however many minutes you have left. You keep those minutes. With a set time it goes by itself, like every weekday while you study.') },
  ];
  return (
    <SettingsScreen backLabel={tr('Settings')} title={tr('How ScreenLimit works')} subtitle={tr('You make one agreement per app. Your shield keeps an eye on it.')}>
      <DealMoves play={false} app={deals[0]?.label ?? 'Instagram'} />
      <GlassCard padded={false} style={styles.card}>
        {questions.map(({ q, a }, i) => (
          <View key={q} style={[styles.row, i > 0 && { borderTopWidth: 1, borderTopColor: c.hairline }]}>
            <Text style={[t.heading, { color: c.textPrimary }]}>{q}</Text>
            <Text style={[t.body, { fontSize: 15, lineHeight: 22, color: c.textSecondary }]}>{a}</Text>
          </View>
        ))}
      </GlassCard>
    </SettingsScreen>
  );
}

const styles = StyleSheet.create({
  card: { paddingHorizontal: space.base, borderRadius: 24 },
  row: { gap: 4, paddingVertical: space.md },
});
