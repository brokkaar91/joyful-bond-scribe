import React, { useCallback, useState } from 'react';
import { Alert, Modal, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Redirect, router, useFocusEffect } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import {
  BADGE_META,
  DetoxField,
  GlassButton,
  GlassCard,
  HelpButton,
  Icon,
  MemberRow,
  PrimaryButton,
  ScreenBackground,
  TextButton,
  detoxErrorText,
  phaseLabel,
  wagerSentence,
} from '@/components';
import { getSetting } from '@/db/repositories';
import { dayKey } from '@/lib/day';
import {
  badges,
  clampGoal,
  crownHolders,
  detoxPhase,
  finaleWeek,
  groupStreak,
  ranking,
  shiftDay,
  weekScores,
  weekStartOf,
  type Wager,
} from '@/lib/detox';
import { formatDuration } from '@/lib/format';
import { newRound, setGoal, setWager, wave } from '@/services/detox';
import { useDetox } from '@/store/detox';
import { MIN_TOUCH, space, useTheme } from '@/theme';
import { dateLocale, tr, trCount } from '@/i18n';

/** "13–19 Oct" for the week that starts on `monday`. */
function weekRange(monday: string): string {
  const from = new Date(`${monday}T12:00:00`);
  const to = new Date(`${shiftDay(monday, 6)}T12:00:00`);
  const month = to.toLocaleDateString(dateLocale(), { month: 'short' });
  return `${from.getDate()}–${to.getDate()} ${month}`;
}

/**
 * DT4 — the league: this week's ranking on points, everyone's dots, streaks,
 * the group streak, the wager and waves. The group sees names, days and
 * dots; never minutes or apps.
 */
export default function League() {
  const { c, t } = useTheme();
  const insets = useSafeAreaInsets();
  const { loaded, league, mine, refresh, set, leave } = useDetox();
  const [refreshing, setRefreshing] = useState(false);
  const [waved, setWaved] = useState<Set<string>>(new Set());
  const [wagerOpen, setWagerOpen] = useState(false);
  const [notice, setNotice] = useState<{ done: boolean; finale: boolean }>({ done: false, finale: false });

  useFocusEffect(
    useCallback(() => {
      void refresh();
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []),
  );

  const today = dayKey(new Date());
  const me = league?.members.find((m) => m.id === league.you);
  const roundStart = me?.rounds[me.rounds.length - 1];

  useFocusEffect(
    useCallback(() => {
      if (!me || !roundStart) return;
      void Promise.all([getSetting<string | null>('detoxDoneSeen', null), getSetting<string | null>('detoxFinaleSeen', null)]).then(([doneSeen, finaleSeen]) => {
        const keeping = detoxPhase(me, today).kind === 'keeping';
        const finale = finaleWeek(today);
        setNotice({ done: keeping && doneSeen !== roundStart, finale: !!finale && finaleSeen !== finale });
      });
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [league?.code, roundStart, today]),
  );

  if (loaded && !mine) return <Redirect href="/detox/start" />;
  if (!league || !me) return <ScreenBackground>{null}</ScreenBackground>;

  const monday = weekStartOf(today);
  const scores = ranking(weekScores(league.members, monday, today));
  const crown = new Set(crownHolders(league.members, today));
  const group = groupStreak(league.members, today);
  const myBadges = badges(me, league.members, today);
  const wavesForMe = league.waves.filter((w) => w.day === today);
  const nameOf = (id: string) => league.members.find((m) => m.id === id)?.name ?? '';

  async function sendWave(id: string) {
    setWaved((s) => new Set(s).add(id));
    await wave(id);
  }

  function confirmLeave() {
    Alert.alert(tr('Leave {league}?', { league: league!.name }), tr('You leave quietly: nobody is told. Your dots and points are deleted at once.'), [
      { text: tr('Stay'), style: 'cancel' },
      {
        text: tr('Leave'),
        style: 'destructive',
        onPress: () => {
          void leave().then(() => router.replace('/today'));
        },
      },
    ]);
  }

  return (
    <ScreenBackground>
      <ScrollView
        contentContainerStyle={[styles.content, { paddingTop: insets.top + space.md, paddingBottom: insets.bottom + space.xl }]}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            tintColor={c.accent}
            onRefresh={() => {
              setRefreshing(true);
              void refresh().finally(() => setRefreshing(false));
            }}
          />
        }
      >
        <View style={styles.head}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={tr('Back')}
            onPress={() => (router.canGoBack() ? router.back() : router.replace('/today'))}
            style={[styles.back, { backgroundColor: c.glass, borderColor: c.glassBorder }]}
          >
            <Icon name="back" size={20} color={c.textPrimary} />
          </Pressable>
          <View style={{ flex: 1 }}>
            <Text style={[t.caption, { color: c.textSecondary }]}>{tr('Week of {range}', { range: weekRange(monday) })}</Text>
            <Text accessibilityRole="header" style={[t.title, { color: c.textPrimary }]}>{league.name}</Text>
          </View>
          <HelpButton spot="detox" />
        </View>

        {notice.finale ? (
          <Pressable accessibilityRole="button" onPress={() => router.push('/detox/finale')}>
            <GlassCard style={[styles.banner, { borderColor: 'rgba(251,191,36,0.5)' }]}>
              <Text style={[t.heading, { color: c.textPrimary }]}>👑 {tr('Last week’s finale is in')}</Text>
              <Icon name="chev" size={16} color={c.textSecondary} />
            </GlassCard>
          </Pressable>
        ) : null}
        {notice.done ? (
          <Pressable accessibilityRole="button" onPress={() => router.push('/detox/done')}>
            <GlassCard style={[styles.banner, { borderColor: c.accentBorder }]}>
              <Text style={[t.heading, { color: c.textPrimary }]}>🎉 {tr('Your 7 days are done: see how it went')}</Text>
              <Icon name="chev" size={16} color={c.textSecondary} />
            </GlassCard>
          </Pressable>
        ) : null}

        {wavesForMe.length > 0 ? (
          <Text style={[t.body, { color: c.textPrimary }]}>
            👋 {tr('{names} waved at you today.', { names: [...new Set(wavesForMe.map((w) => nameOf(w.from)))].join(', ') })}
          </Text>
        ) : null}

        <GlassCard padded={false} style={styles.list}>
          <View style={styles.listHead}>
            <Text style={[t.label, { color: c.textMuted }]}>{tr('This week')}</Text>
            <Text style={[t.caption, { color: c.textMuted }]}>{scores.every((s) => s.points === 0) ? tr('A new week: everyone at zero') : tr('points')}</Text>
          </View>
          {scores.map((s, _, all) => {
            const m = league.members.find((x) => x.id === s.id)!;
            return (
              <MemberRow
                key={s.id}
                member={m}
                members={league.members}
                me={s.id === league.you}
                today={today}
                // Before anyone has a point (a Monday), nobody has a place yet.
                place={all.some((o) => o.points > 0) ? s.place : 0}
                points={s.points}
                crowned={crown.has(s.id)}
                waved={waved.has(s.id)}
                onWave={() => void sendWave(s.id)}
              />
            );
          })}
          <Text style={[t.caption, styles.legend, { color: c.textMuted }]}>
            {tr('A point for every day kept, and one more for everyone on a group day.')}
          </Text>
        </GlassCard>

        <GlassCard style={styles.card}>
          <Text style={[t.label, { color: c.textMuted }]}>{tr('Together')}</Text>
          <Text style={[t.heading, { color: c.textPrimary }]}>
            {group > 0 ? trCount(group, '{n} group day in a row', '{n} group days in a row') : tr('No group day yet: a day everyone keeps it.')}
          </Text>
        </GlassCard>

        <GlassCard style={styles.card}>
          <View style={styles.between}>
            <Text style={[t.label, { color: c.textMuted }]}>{tr('This week’s wager')}</Text>
            <Pressable accessibilityRole="button" onPress={() => setWagerOpen(true)} style={styles.link}>
              <Text style={[t.button, { fontSize: 14, color: c.link }]}>{league.wager ? tr('Change') : tr('Set a wager')}</Text>
            </Pressable>
          </View>
          <Text style={[t.body, { color: league.wager ? c.textPrimary : c.textSecondary }]}>
            {league.wager ? wagerSentence(league.wager) : tr('Agree on something fun, like “Last place buys the coffee”. Never money.')}
          </Text>
        </GlassCard>

        <GlassCard style={styles.card}>
          <Text style={[t.label, { color: c.textMuted }]}>{tr('You')}</Text>
          <Text style={[t.heading, { color: c.textPrimary }]}>{phaseLabel(detoxPhase(me, today))}</Text>
          {mine ? (
            <View style={styles.between}>
              <Text style={[t.body, { color: c.textSecondary }]}>{tr('Your goal: {goal} a day', { goal: formatDuration(mine.goal) })}</Text>
              <View style={styles.places}>
                {([-15, 15] as const).map((d) => (
                  <Pressable
                    key={d}
                    accessibilityRole="button"
                    accessibilityLabel={d < 0 ? tr('15 minutes less') : tr('15 minutes more')}
                    onPress={() => void setGoal(clampGoal(mine.goal + d, mine.usualDaily)).then(() => set(league))}
                    style={[styles.step, { borderColor: c.glassBorder }]}
                  >
                    <Text style={[t.title, { color: c.textPrimary }]}>{d < 0 ? '−' : '+'}</Text>
                  </Pressable>
                ))}
              </View>
            </View>
          ) : null}
          <View style={styles.badges}>
            {myBadges.length === 0 ? (
              <Text style={[t.caption, { color: c.textSecondary }]}>{tr('Your first badge comes with your first day kept.')}</Text>
            ) : (
              myBadges.map((b) => (
                <View key={b} style={[styles.badge, { backgroundColor: c.glass, borderColor: c.glassBorder }]}>
                  <Text style={[t.caption, { color: c.textPrimary }]}>
                    {BADGE_META[b].emoji} {BADGE_META[b].title()}
                  </Text>
                </View>
              ))
            )}
          </View>
        </GlassCard>

        <PrimaryButton label={tr('Invite your people')} onPress={() => router.push('/detox/invite')} />
        <GlassButton
          label={tr('Start a new round')}
          onPress={() => {
            void newRound().then((r) => {
              if (r.ok) {
                void set(r.value);
                Alert.alert(tr('A new round'), tr('Your next 7 days start tomorrow. Your league stays.'));
              }
            });
          }}
        />
        <TextButton label={tr('Leave quietly')} onPress={confirmLeave} />
      </ScrollView>

      <WagerSheet
        open={wagerOpen}
        current={league.wager ?? null}
        onClose={() => setWagerOpen(false)}
        onSaved={() => {
          setWagerOpen(false);
          void refresh();
        }}
      />
    </ScreenBackground>
  );
}

function WagerSheet({ open, current, onClose, onSaved }: { open: boolean; current: Wager | null; onClose: () => void; onSaved: () => void }) {
  const { c, t } = useTheme();
  const insets = useSafeAreaInsets();
  const [place, setPlace] = useState<Wager['place']>(current?.place ?? 'last');
  const [does, setDoes] = useState(current?.does ?? '');
  const [error, setError] = useState<string | null>(null);

  async function save(clear = false) {
    const r = await setWager(clear ? null : { place, does });
    if (!r.ok) {
      setError(detoxErrorText(r.error));
      return;
    }
    setError(null);
    onSaved();
  }

  return (
    <Modal visible={open} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable accessibilityRole="button" accessibilityLabel={tr('Close')} style={styles.scrim} onPress={onClose} />
      <View style={[styles.sheet, { backgroundColor: c.sheet, paddingBottom: insets.bottom + space.lg }]}>
        <Text accessibilityRole="header" style={[t.title, { color: c.textPrimary }]}>{tr('This week’s wager')}</Text>
        <Text style={[t.caption, { color: c.textSecondary }]}>{tr('Something fun the group agrees on. ScreenLimit only shows it at the finale: never money, never a payment.')}</Text>
        <View style={styles.places}>
          {(['last', 'first'] as const).map((p) => (
            <Pressable
              key={p}
              accessibilityRole="radio"
              accessibilityState={{ checked: place === p }}
              onPress={() => setPlace(p)}
              style={[styles.place, { borderColor: place === p ? c.accent : c.glassBorder, backgroundColor: place === p ? c.accentTint : 'transparent' }]}
            >
              <Text style={[t.button, { color: c.textPrimary }]}>{p === 'last' ? tr('Last place') : tr('First place')}</Text>
            </Pressable>
          ))}
        </View>
        <DetoxField label={tr('…does what?')} value={does} onChange={setDoes} placeholder={tr('buys the coffee')} max={60} />
        {error ? <Text style={[t.caption, { color: c.amber }]}>{error}</Text> : null}
        <PrimaryButton label={tr('Save the wager')} disabled={!does.trim()} onPress={() => void save()} />
        {current ? <TextButton label={tr('No wager this week')} onPress={() => void save(true)} /> : null}
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: space.lg, gap: space.base },
  head: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  back: { width: MIN_TOUCH, height: MIN_TOUCH, borderRadius: MIN_TOUCH / 2, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  banner: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space.md },
  list: { paddingHorizontal: space.base, borderRadius: 24 },
  listHead: { flexDirection: 'row', justifyContent: 'space-between', paddingTop: space.md, paddingBottom: space.xs },
  legend: { paddingBottom: space.md },
  card: { gap: space.sm },
  between: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  link: { minHeight: MIN_TOUCH, justifyContent: 'center' },
  badges: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  badge: { paddingHorizontal: 10, paddingVertical: 6, borderRadius: 14, borderWidth: 1 },
  scrim: { flex: 1, backgroundColor: 'rgba(3,5,10,0.6)' },
  sheet: { borderTopLeftRadius: 28, borderTopRightRadius: 28, padding: space.lg, gap: space.md },
  places: { flexDirection: 'row', gap: space.sm },
  step: { width: MIN_TOUCH, height: MIN_TOUCH, borderRadius: MIN_TOUCH / 2, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  place: { flex: 1, minHeight: MIN_TOUCH, borderRadius: 16, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center' },
});
