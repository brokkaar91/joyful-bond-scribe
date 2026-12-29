import React, { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppIcon, Bar, FreeAppCard, GlassCard, Hero, Icon, Part, PrimaryButton, ScreenBackground, StatusLight, TAB_BAR_HEIGHT } from '@/components';
import AppSheet from '@/deal/AppSheet';
import NewHere from '@/deal/NewHere';
import ShieldUpSheet from '@/deal/ShieldUpSheet';
import WeekQuestionCard from '@/deal/WeekQuestionCard';
import { usePact, type DealRow, type PactNow } from '@/deal/usePact';
import { minutesWord, timeText } from '@/deal/words';
import MorningSheet from '@/game/MorningSheet';
import { GameHeader, QuestCard, RaceStrip, Reward } from '@/game/parts';
import { usePlay } from '@/game/usePlay';
import { tr, trCount } from '@/i18n';
import { isNight, isUsedUp, opensAt, ownMax } from '@/lib/deal';
import { formatClock, sizeToFit } from '@/lib/format';
import { restingApps } from '@/lib/premium';
import { protectionStatus, type Protection } from '@/lib/protection';
import { openAgain } from '@/services/plans';
import { maybeRequestReviewAfterWeek } from '@/services/review';
import RealAppCard from '@/simple/RealAppCard';
import { usePermissions } from '@/store/permissions';
import { requirePremium } from '@/store/premium';
import { useSettings } from '@/store/settings';
import { useStart } from '@/store/start';
import { useUsage } from '@/store/usage';
import { space, useTheme } from '@/theme';
import type { Tone } from '@/theme/colors';
import { Turtle, type Move, type Pose } from '@/turtle';

/**
 * Today (docs/TURTLE.md): what is left of what you agreed with yourself, in the
 * turtle's shield; how the apps used it; and one button that closes them all.
 * Under it is what there is to win today.
 */
export default function Today() {
  // Started for an app that was opened: its shield comes first (src/store/start.ts).
  return useStart((s) => s.waiting) ? null : <TodayScreen />;
}

function greeting(hour: number): string {
  return hour < 6 ? tr('Still awake?') : hour < 12 ? tr('Good morning!') : hour < 18 ? tr('Good afternoon!') : tr('Good evening!');
}

function TodayScreen() {
  const { c, t } = useTheme();
  const insets = useSafeAreaInsets();
  const pact = usePact();
  const play = usePlay();
  const perms = usePermissions();
  const all = useUsage((s) => s.apps);
  const freeApp = useSettings((s) => s.freeApp);
  const startedAt = useSettings((s) => s.startedAt);
  const [sheet, setSheet] = useState(false);
  const [app, setApp] = useState<string | null>(null);
  const [more, setMore] = useState(false);
  const status = protectionStatus(perms);
  const { height, width } = useWindowDimensions();
  const small = height < 700;
  const { deals, quiet, resting, now } = pact;
  const hello = greeting(now.getHours());
  const room = small ? 3 : 4;
  const shown = more || deals.length <= room ? deals : deals.slice(0, room - 1);

  useEffect(() => {
    const review = setTimeout(() => void maybeRequestReviewAfterWeek(startedAt || null), 2500);
    return () => clearTimeout(review);
  }, [startedAt]);

  const active = new Set(pact.mine.map((a) => a.pkg));
  const free = all.find((a) => active.has(a.package) && a.category !== 'ai');
  const night = pact.deal !== null && isNight(pact.deal, now);

  async function open() {
    await openAgain();
    await pact.reload();
  }

  return (
    <ScreenBackground>
      <ScrollView contentContainerStyle={[styles.content, { paddingTop: insets.top + space.sm, paddingBottom: insets.bottom + TAB_BAR_HEIGHT + space.xl }]}>
        <GameHeader play={play} />
        <View style={styles.hello}>
          <Text accessibilityRole="header" numberOfLines={1} adjustsFontSizeToFit style={[t.display, { flex: 1, fontSize: sizeToFit(hello, small ? 28 : 33, width - 2 * space.lg - 118), lineHeight: small ? 34 : 40, color: c.textPrimary }]}>{hello}</Text>
          {perms.checked ? <StatusLight status={status} /> : null}
        </View>
        <RealAppCard />

        {!pact.ready ? null : pact.rows.length === 0 ? (
          <GlassCard style={{ gap: space.md, alignItems: 'center' }}>
            <Turtle pose="hello" height={130} move="hop" />
            <Text style={[t.title, { textAlign: 'center', color: c.textPrimary }]}>{tr('Which apps take your time?')}</Text>
            <Text style={[t.body, { textAlign: 'center', color: c.textSecondary }]}>{tr('Choose them, and make one agreement with yourself.')}</Text>
            <PrimaryButton label={tr('Choose apps')} onPress={() => router.push('/settings/apps')} style={{ alignSelf: 'stretch' }} />
          </GlassCard>
        ) : (
          <>
            <Now pact={pact} status={perms.checked ? status : 'protected'} small={small} />
            {deals.length > 0 ? (
              <>
                <Part title={tr('Today')} right={play && play.score.total > 0 ? <Reward shells={play.score.total} size={16} /> : undefined} style={styles.part} />
                <View style={{ gap: small ? 10 : 12 }}>
                  {shown.map((d) => <Row key={d.pkg} row={d} pact={pact} onPress={() => setApp(d.pkg)} />)}
                  {shown.length < deals.length ? (
                    <Pressable accessibilityRole="button" onPress={() => setMore(true)} hitSlop={8} style={styles.more}>
                      <Text style={[t.bodyMedium, { fontSize: 15, color: c.link }]}>{trCount(deals.length - shown.length, 'And {n} more app', 'And {n} more apps')}</Text>
                      <Icon name="chevDown" size={18} color={c.link} strokeWidth={2.4} />
                    </Pressable>
                  ) : null}
                </View>
                {quiet && !quiet.strict ? (
                  <PrimaryButton label={quiet.plan ? trCount(quiet.apps.length, 'Open my app again', 'Open my apps again') : tr('Shield down')} onPress={() => void open()} style={styles.main} />
                ) : !quiet && !night ? (
                  <PrimaryButton label={tr('Shield up')} onPress={() => setSheet(true)} style={styles.main} />
                ) : null}
              </>
            ) : null}
            {resting.length > 0 && !(freeApp === null && free) ? <Resting rows={resting.map((r) => r.label)} /> : null}
            {!pact.entitled && freeApp === null && free && resting.length > 0 ? <FreeAppCard active={free} resting={restingApps(all, active, pact.usual)} /> : null}
            <NewHere />
            <WeekQuestionCard />
            {play ? <QuestCard quests={play.quests} /> : null}
            {play ? <RaceStrip play={play} /> : null}
          </>
        )}
      </ScrollView>
      <MorningSheet />
      <ShieldUpSheet visible={sheet} onClose={() => setSheet(false)} packages={pact.mine.map((a) => a.pkg)} next={pact.next} onStarted={() => void pact.reload()} />
      <AppSheet pkg={app} pact={pact} onClose={() => setApp(null)} />
    </ScreenBackground>
  );
}

type Look = { tone: Tone; label: string; big: string; sub: string; pose: Pose; drain?: number; move: Move };

/** What the large card says: the first of these that is true. */
function lookOf({ deal, total, quiet, session, now, mine }: PactNow, status: Protection): Look | null {
  if (!deal || !total) return null;
  if (status === 'off') return { tone: 'coral', label: tr('Your shield is off'), big: tr('Help!'), sub: tr('Tap here to switch it on.'), pose: 'oops', move: 'idle' };
  if (quiet) {
    const from = session && !quiet.plan ? session.startedAt : null;
    const left = quiet.until - now.getTime();
    return {
      tone: 'sky',
      label: quiet.plan ? quiet.plan.label : tr('Shield up'),
      big: timeText(left),
      sub: quiet.strict ? tr('Locked until {time}', { time: formatClock(new Date(quiet.until)) }) : tr('Closed until {time}', { time: formatClock(new Date(quiet.until)) }),
      pose: 'guard',
      drain: from === null ? 1 : left / Math.max(1, quiet.until - from),
      move: 'idle',
    };
  }
  if (isNight(deal, now)) return { tone: 'sky', label: tr('Good night'), big: formatClock(opensAt(deal, now)), sub: tr('Then your apps wake up again.'), pose: 'sleep', move: 'breathe' };
  const together = mine.length > 1;
  if (deal.day === null || total.left === null) return { tone: 'mint', label: tr('Used today'), big: timeText(total.spent), sub: tr('Without a maximum. Your shield asks every time.'), pose: 'guard', move: 'idle' };
  const often = deal.times !== null && total.opens >= deal.times;
  if (total.left < 30_000 || often) {
    return { tone: 'gold', label: often ? trCount(deal.times!, 'Opened once', 'Opened {n} times') : tr('Used up for today'), big: tr('Done!'), sub: tr('Tomorrow you have {time} again.', { time: minutesWord(deal.day) }), pose: 'hidden', drain: 0, move: 'idle' };
  }
  const share = total.left / (deal.day * 60_000);
  return {
    tone: 'mint',
    label: tr('Left for today'),
    big: timeText(total.left),
    sub: together ? tr('of your {time} together', { time: minutesWord(deal.day) }) : tr('of your {time}', { time: minutesWord(deal.day) }),
    // Nothing used yet: he waves, with his whole shield still on his back.
    pose: total.spent === 0 ? 'hello' : 'guard',
    ...(total.spent === 0 ? {} : { drain: Math.min(1, share) }),
    move: 'idle',
  };
}

/** The number of the day, and the turtle with what is left of it in his shield (Geoff, 2026-12-25: "ik wil dat hij leegloopt"). */
function Now({ pact, status, small }: { pact: PactNow; status: Protection; small: boolean }) {
  const { c, t } = useTheme();
  const { width } = useWindowDimensions();
  const look = lookOf(pact, status);
  if (!look) return null;
  const { tone, label, big, sub, pose, drain, move } = look;
  // On a narrow phone he is a bit smaller, and the number takes what is left.
  const k = width < 350 ? 0.82 : 1;
  const size = sizeToFit(big, small ? 40 : 48, width - 2 * space.lg - 44 - 128 * k);
  const lying = pose === 'sleep';
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${label}: ${big}. ${sub}`}
      accessibilityHint={status === 'off' ? undefined : tr('Your agreement')}
      onPress={() => (status === 'off' ? router.push('/health') : router.navigate('/deal'))}
      style={({ pressed }) => ({ opacity: pressed ? 0.85 : 1 })}
    >
      <Hero tone={tone} art={<Turtle pose={pose} height={k * (lying ? 104 : pose === 'hidden' ? 126 : 142)} move={move} {...(drain === undefined ? {} : { drain })} style={{ marginBottom: lying ? 14 : pose === 'hidden' ? 8 : -8, marginRight: 4 }} />}>
        <Text style={[t.bodyMedium, { fontSize: 16, lineHeight: 21, color: c.textPrimary }]}>{label}</Text>
        <Text numberOfLines={1} adjustsFontSizeToFit style={[t.numeric, { fontSize: size, lineHeight: size + 8, color: c.textPrimary }]}>{big}</Text>
        <Text style={[t.caption, { fontSize: 14, lineHeight: 18, color: c.textSecondary }]}>{sub}</Text>
      </Hero>
    </Pressable>
  );
}

/** One app: how much of the day went there. All the bars together are what was used. */
function Row({ row, pact, onPress }: { row: DealRow; pact: PactNow; onPress: () => void }) {
  const { c, t } = useTheme();
  const { deal, state, record, since } = row;
  const spent = record.spent + (since === null ? 0 : pact.now.getTime() - since);
  const own = ownMax(deal, row.pkg);
  const largest = Math.max(...pact.deals.map((d) => d.record.spent), 15 * 60_000);
  const share = own ? spent / (own * 60_000) : spent / (deal.day === null ? largest : deal.day * 60_000);
  const over = isUsedUp(state) && state.kind === 'closed' && state.why === 'own';
  const shut = state.kind === 'closed' && (state.why === 'never' || state.why === 'done');
  const text = shut ? tr('closed') : own ? tr('{used} of {agreed}', { used: Math.floor(spent / 60_000), agreed: timeText(own * 60_000) }) : timeText(Math.floor(spent / 60_000) * 60_000);
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={`${row.label}: ${text}`} accessibilityHint={tr('Tap for more about this app')} onPress={onPress} style={({ pressed }) => [styles.row, { opacity: pressed ? 0.7 : 1 }]}>
      <AppIcon packageName={row.pkg} label={row.label} size={42} />
      <View style={{ flex: 1, gap: 5 }}>
        <View style={styles.words}>
          <Text numberOfLines={1} style={[t.bodyMedium, { flex: 1, fontSize: 16, lineHeight: 21, color: c.textPrimary }]}>{row.label}</Text>
          {shut || over ? <Icon name="lock" size={14} color={c.textSecondary} strokeWidth={2.6} /> : null}
          <Text style={[t.bodyMedium, { fontSize: 16, lineHeight: 21, color: shut ? c.textSecondary : c.textPrimary }]}>{text}</Text>
        </View>
        <Bar share={shut ? 0 : share} height={13} color={over ? c.gold : c.bar} />
      </View>
    </Pressable>
  );
}

/** On the free version: the chosen apps that wait for Premium. */
function Resting({ rows }: { rows: string[] }) {
  const { c, t } = useTheme();
  return (
    <Pressable accessibilityRole="button" onPress={() => requirePremium('apps')} style={({ pressed }) => [styles.resting, { backgroundColor: c.goldTint, borderColor: c.goldBorder, opacity: pressed ? 0.75 : 1 }]}>
      <Icon name="lock" size={19} color={c.goldText} strokeWidth={2.4} />
      <Text style={[t.bodyMedium, { flex: 1, fontSize: 15, lineHeight: 20, color: c.textPrimary }]}>
        {rows.length === 1
          ? tr('{app} opens without a shield. Premium guards it too.', { app: rows[0]! })
          : trCount(rows.length - 1, '{app} and {n} other app open without a shield. Premium guards them too.', '{app} and {n} other apps open without a shield. Premium guards them too.', { app: rows[0]! })}
      </Text>
      <Icon name="chev" size={18} color={c.goldText} strokeWidth={2.4} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: space.lg, gap: space.md },
  hello: { flexDirection: 'row', alignItems: 'center', gap: space.sm, marginBottom: -2 },
  part: { marginTop: 2, marginBottom: -4 },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  words: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  more: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 4, minHeight: 34 },
  main: { marginTop: 4 },
  resting: { minHeight: 56, flexDirection: 'row', alignItems: 'center', gap: space.md, borderRadius: 20, borderWidth: 2, paddingHorizontal: space.base, paddingVertical: space.sm },
});
