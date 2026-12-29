import React from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { GlassCard, Part, SettingsScreen } from '@/components';
import { APP_NAME } from '@/config/brand';
import HowItGoes from '@/deal/HowItGoes';
import { usePact } from '@/deal/usePact';
import { DAYS_A_SPARE, SHELLS } from '@/game/rules';
import { tr } from '@/i18n';
import { EXTRA_MIN, newDayAt } from '@/lib/deal';
import { EMERGENCY_OPEN_MIN } from '@/lib/emergency';
import { formatClock } from '@/lib/format';
import { space, useTheme } from '@/theme';

type Question = { q: string; a: string };

/** The whole manual: four pictures, and the questions people ask. */
export default function How() {
  const { mine } = usePact();
  const shield: Question[] = [
    { q: tr('Which time counts?'), a: tr('Only the time you are really in your apps. Leave them, or switch your screen off, and it stands still. So stopping early never costs you anything.') },
    { q: tr('When does my shield come up?'), a: tr('Every time you open one of your apps, and when you have been in them for as long as you agreed in one go. Back within a minute? Then it stays away.') },
    { q: tr('What if my minutes are used up?'), a: tr('Then you can take {n} more, after waiting for a moment. That wait gets longer every time. Rather not? Add the rule “used up is used up”.', { n: EXTRA_MIN }) },
    { q: tr('What does the + do?'), a: tr('There are rules you can add to your agreement, like “TikTok at most 20 of those” or “open at most 8 times”. The cross takes one out again.') },
    { q: tr('When do I have all my minutes again?'), a: tr('Every morning at {time}. Not at midnight, or you would get new ones in bed.', { time: formatClock(newDayAt(new Date())) }) },
    { q: tr('Can I change my agreement?'), a: tr('Always: tap a word in it. Stricter holds at once. More room starts tomorrow, if you used your apps today.') },
    { q: tr('What if I really need an app?'), a: tr('Every shield has an emergency button. Once a day it opens an app for {n} minutes.', { n: EMERGENCY_OPEN_MIN }) },
    { q: tr('What is turtle mode?'), a: tr('It closes all your apps for a while, however many minutes you have left. You keep those minutes. With a set time it goes by itself, like every weekday while you study.') },
  ];
  const game: Question[] = [
    { q: tr('How do I win shells?'), a: tr('{walked} each time you do something else at your shield, {kept} for a day you keep your agreement, and more for your quests, for time in turtle mode and for minutes you have left.', { walked: SHELLS.walked, kept: SHELLS.kept }) },
    { q: tr('Can I lose them?'), a: tr('No. Shells only add up, and a rank stays yours. On a hard day you just win less.') },
    { q: tr('When does my row of days end?'), a: tr('Only after a day far over your agreement. Took extra minutes, or used the emergency button? Then your row waits for a day. And every {n} days you win a spare shield, which saves your row once.', { n: DAYS_A_SPARE }) },
    { q: tr('Who is in the race?'), a: tr('Animals, not people. The hare runs about as fast as you did in the weeks before, so it stays a real race. From your second week you also race yourself, one week ago.') },
    { q: tr('Who can see how I’m doing?'), a: tr('Nobody. Everything stays on this phone.') },
  ];
  return (
    <SettingsScreen title={tr('How {app} works', { app: APP_NAME })} subtitle={tr('You make one agreement with yourself. Your turtle keeps an eye on it.')}>
      <HowItGoes app={mine[0]?.label ?? 'Instagram'} />
      <Part title={tr('Your shield')} />
      <Questions of={shield} />
      <Part title={tr('The game')} />
      <Questions of={game} />
    </SettingsScreen>
  );
}

function Questions({ of }: { of: Question[] }) {
  const { c, t } = useTheme();
  return (
    <GlassCard padded={false} style={styles.card}>
      {of.map(({ q, a }, i) => (
        <View key={q} style={[styles.row, i > 0 && { borderTopWidth: 2, borderTopColor: c.hairline }]}>
          <Text style={[t.heading, { color: c.textPrimary }]}>{q}</Text>
          <Text style={[t.body, { fontSize: 15, lineHeight: 22, color: c.textSecondary }]}>{a}</Text>
        </View>
      ))}
    </GlassCard>
  );
}

const styles = StyleSheet.create({
  card: { paddingHorizontal: space.base },
  row: { gap: 4, paddingVertical: space.md },
});
