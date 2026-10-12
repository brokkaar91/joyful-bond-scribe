import React, { useEffect, useRef } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Redirect, router } from 'expo-router';

import { BADGE_META, DetoxShareCard, GlassButton, GlassCard, PrimaryButton, SettingsScreen, shareCard } from '@/components';
import { setSetting } from '@/db/repositories';
import { dayKey } from '@/lib/day';
import { badges, finaleWeek, isGroupDay, ranking, shiftDay, wagerOutcome, weekDays, weekScores, weekStartOf, weekWinners } from '@/lib/detox';
import { useDetox } from '@/store/detox';
import { space, useTheme } from '@/theme';
import { tr, trCount } from '@/i18n';

/**
 * The weekly finale (shown on Monday for the week that just ended): the
 * winner with the crown, the top three, the group days, the badges earned
 * that week, and how the wager came out. Then everything starts at zero.
 */
export default function Finale() {
  const { c, t } = useTheme();
  const league = useDetox((s) => s.league);
  const loaded = useDetox((s) => s.loaded);
  const card = useRef<View>(null);
  const today = dayKey(new Date());
  const monday = finaleWeek(today) ?? shiftDay(weekStartOf(today), -7);

  useEffect(() => {
    void setSetting('detoxFinaleSeen', monday);
  }, [monday]);
  // Opened straight from a notification or a link: read the league first.
  useEffect(() => {
    if (!loaded) void useDetox.getState().load();
  }, [loaded]);

  if (!loaded) return null;
  if (!league) return <Redirect href="/detox" />;
  const sunday = shiftDay(monday, 7);
  const scores = weekScores(league.members, monday, sunday);
  const ranked = ranking(scores);
  const winners = weekWinners(scores).map((id) => league.members.find((m) => m.id === id)?.name ?? '');
  const groupDays = weekDays(monday).filter((d) => isGroupDay(league.members, d)).length;
  const newBadges = league.members.flatMap((m) => {
    const before = new Set(badges(m, league.members, monday));
    return badges(m, league.members, sunday)
      .filter((b) => !before.has(b))
      .map((b) => ({ name: m.name, badge: b }));
  });
  const wager = league.lastWager ? wagerOutcome(league.lastWager, scores) : null;
  const wagerNames = wager ? wager.ids.map((id) => league.members.find((m) => m.id === id)?.name ?? '').join(' & ') : '';
  const headline = winners.length > 0 ? tr('{names} won the week', { names: winners.join(' & ') }) : tr('A quiet week');

  const content = (
    <>
      <Text style={[t.display, { fontSize: 34, lineHeight: 40, color: c.textPrimary }]}>{winners.length > 0 ? `👑 ${headline}` : headline}</Text>
      <View style={{ gap: 6 }}>
        {ranked.slice(0, 3).map((s) => (
          <Text key={s.id} style={[t.heading, { color: c.textPrimary }]}>
            {s.place}. {s.name} · {trCount(s.points, '{n} point', '{n} points')}
          </Text>
        ))}
      </View>
      <Text style={[t.body, { color: c.textSecondary }]}>
        {groupDays > 0 ? trCount(groupDays, '{n} group day: everyone kept it.', '{n} group days: everyone kept it.') : tr('No group day this week. Next week, together?')}
      </Text>
    </>
  );

  return (
    <SettingsScreen backLabel={tr('Back')} title={tr('The weekly finale')}>
      <GlassCard style={[styles.card, { borderColor: 'rgba(251,191,36,0.45)' }]}>{content}</GlassCard>

      {newBadges.length > 0 ? (
        <GlassCard style={styles.card}>
          <Text style={[t.label, { color: c.textMuted }]}>{tr('New badges')}</Text>
          {newBadges.map((b) => (
            <Text key={`${b.name}${b.badge}`} style={[t.body, { color: c.textPrimary }]}>
              {BADGE_META[b.badge].emoji} {b.name}: {BADGE_META[b.badge].title()}
            </Text>
          ))}
        </GlassCard>
      ) : null}

      {wager ? (
        <GlassCard style={styles.card}>
          <Text style={[t.label, { color: c.textMuted }]}>{tr('The wager')}</Text>
          <Text style={[t.heading, { color: c.textPrimary }]}>{tr('{names} {does}.', { names: wagerNames, does: wager.does })}</Text>
        </GlassCard>
      ) : null}

      <PrimaryButton label={tr('New week, all at zero')} onPress={() => router.replace('/detox')} />
      <GlassButton
        label={tr('Share the finale')}
        onPress={() => void shareCard(card, `${headline}. ${tr('Detox Together on ScreenLimit: each on our own goal.')} ${league.link}`, tr('Share the finale'))}
      />

      <View style={styles.offscreen} pointerEvents="none">
        <View ref={card} collapsable={false}>
          <DetoxShareCard range={league.name}>{content}</DetoxShareCard>
        </View>
      </View>
    </SettingsScreen>
  );
}

const styles = StyleSheet.create({
  card: { gap: space.md },
  offscreen: { position: 'absolute', left: -10000, top: 0 },
});
