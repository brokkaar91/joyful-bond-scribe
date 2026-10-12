import React, { useEffect, useRef, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Redirect, router } from 'expo-router';

import { DetoxShareCard, DotView, GlassButton, GlassCard, PrimaryButton, SettingsScreen, TextButton, shareCard } from '@/components';
import { setSetting } from '@/db/repositories';
import { dayKey } from '@/lib/day';
import { DETOX_DAYS, roundResult, shiftDay, timersAtLevel } from '@/lib/detox';
import { newRound } from '@/services/detox';
import * as systemUsage from '@/services/usage';
import { useDetox } from '@/store/detox';
import { useSettings } from '@/store/settings';
import { useUsage } from '@/store/usage';
import { space, useTheme } from '@/theme';
import { tr } from '@/i18n';

/**
 * DT5 — after your day 7: your result in days (never minutes), a card to
 * share, and what next: keep going at this level (app timers set to what the
 * apps took during the detox), or start a new round. The league stays.
 */
export default function DetoxDone() {
  const { c, t } = useTheme();
  const { loaded, load, league, set } = useDetox();
  const usage = useUsage();
  const settings = useSettings();
  const card = useRef<View>(null);
  const [kept, setKept] = useState(false);

  const me = league?.members.find((m) => m.id === league.you);
  const start = me?.rounds[me.rounds.length - 1];
  useEffect(() => {
    if (start) void setSetting('detoxDoneSeen', start);
  }, [start]);
  // Opened straight from a notification or a link: read the league first.
  useEffect(() => {
    if (!loaded) void load();
  }, [loaded, load]);

  if (!loaded) return null;
  if (!league || !me || !start) return <Redirect href="/detox" />;
  const today = dayKey(new Date());
  const result = roundResult(me, start, today);
  const days = Array.from({ length: DETOX_DAYS }, (_, i) => shiftDay(start, i));

  async function keepGoing() {
    // What each chosen app took on the seven detox days, from Android's own log.
    const all = await systemUsage.completeDays(14);
    const perDay = all.filter((d) => days.includes(d.key)).map((d) => d.perPackage);
    const chosen = usage.apps.filter((a) => a.selected).map((a) => a.package);
    await settings.setAppTimers(timersAtLevel(chosen, perDay, settings.appTimers));
    setKept(true);
  }

  const title = tr('7 days done, {kept} kept', { kept: result.kept });
  const share = `${title}. ${tr('Detox Together on ScreenLimit: each on our own goal, no minutes shared.')} ${league.link}`;

  return (
    <SettingsScreen backLabel={tr('Back')} title={title} subtitle={tr('Your league stays. Your goal stays at the new level.')}>
      <GlassCard style={styles.card}>
        <View style={styles.dots}>
          {days.map((d) => (
            <DotView key={d} dot={me.results[d] ?? 'resting'} size={22} />
          ))}
        </View>
        <Text style={[t.body, { color: c.textSecondary }]}>
          {result.kept >= 5
            ? tr('That is a habit forming. Keep it at this level.')
            : result.kept >= 1
              ? tr('Every kept day counts. The next round starts from here.')
              : tr('A week is just a week. A new round can start tomorrow.')}
        </Text>
      </GlassCard>

      <PrimaryButton label={kept ? tr('Your app timers are set') : tr('Keep going at this level')} disabled={kept} onPress={() => void keepGoing()} />
      <GlassButton
        label={tr('Start a new round')}
        onPress={() => {
          void newRound().then((r) => {
            if (r.ok) void set(r.value).then(() => router.replace('/detox'));
          });
        }}
      />
      <GlassButton label={tr('Share your result')} onPress={() => void shareCard(card, share, tr('Share your result'))} />
      <TextButton label={tr('Back to your league')} onPress={() => router.replace('/detox')} />

      <View style={styles.offscreen} pointerEvents="none">
        <View ref={card} collapsable={false}>
          <DetoxShareCard range={league.name}>
            <Text style={[t.display, { fontSize: 40, lineHeight: 46, color: '#FFFFFF' }]}>{title}</Text>
            <View style={styles.dots}>
              {days.map((d) => (
                <DotView key={d} dot={me.results[d] ?? 'resting'} size={30} />
              ))}
            </View>
            <Text style={[t.body, { color: '#C9D0E0' }]}>{tr('Detox Together: each on our own goal. No minutes, no apps, just days kept.')}</Text>
          </DetoxShareCard>
        </View>
      </View>
    </SettingsScreen>
  );
}

const styles = StyleSheet.create({
  card: { gap: space.md },
  dots: { flexDirection: 'row', justifyContent: 'space-between' },
  offscreen: { position: 'absolute', left: -10000, top: 0 },
});
