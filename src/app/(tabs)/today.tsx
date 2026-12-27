import React, { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import {
  AppIcon, BottomSheet, ClosedSign, DrainShield, FreeAppCard, GlassButton, GlassCard, Icon, Logo, PremiumDiamond, PrimaryButton,
  ScreenBackground, StatusLight, TAB_BAR_HEIGHT, TextButton, type IconName,
} from '@/components';
import NewHere from '@/deal/NewHere';
import WeekQuestionCard from '@/deal/WeekQuestionCard';
import { useDeals, type DealRow } from '@/deal/useDeals';
import { WORD_COLOR, allLeft, leftText, minutesWord, shortDeal, timeText } from '@/deal/words';
import { tr, trCount } from '@/i18n';
import { isUsedUp, leftMs } from '@/lib/deal';
import { formatClock, formatMinutes, numberSize } from '@/lib/format';
import { listed } from '@/lib/plan';
import { restingApps } from '@/lib/premium';
import { protectionStatus } from '@/lib/protection';
import { durationLabel } from '@/lib/slider';
import { lockFocus, startFocus } from '@/services/focus';
import { openAgain } from '@/services/plans';
import { maybeRequestReviewAfterWeek } from '@/services/review';
import RealAppCard from '@/simple/RealAppCard';
import { usePermissions } from '@/store/permissions';
import { requirePremium } from '@/store/premium';
import { useSettings } from '@/store/settings';
import { useStart } from '@/store/start';
import { useUsage } from '@/store/usage';
import { MIN_TOUCH, space, useTheme } from '@/theme';

const LENGTHS = [15, 30, 60, 120];
const BLUE = WORD_COLOR.from;

/**
 * Today (docs/AFSPRAAK.md): what is left of what you agreed with yourself, one
 * tap to close everything for a while, and what comes next. There is no page
 * with rules: a tap on an app is its sentence. Figures live in Insights.
 */
export default function Today() {
  // Started for an app that was opened: its shield comes first (src/store/start.ts).
  return useStart((s) => s.waiting) ? null : <TodayScreen />;
}

function TodayScreen() {
  const { c, t } = useTheme();
  const insets = useSafeAreaInsets();
  const apps = useDeals();
  const perms = usePermissions();
  const all = useUsage((s) => s.apps);
  const freeApp = useSettings((s) => s.freeApp);
  const startedAt = useSettings((s) => s.startedAt);
  const [sure, setSure] = useState(false);
  const [more, setMore] = useState(false);
  const status = protectionStatus(perms);
  const small = useWindowDimensions().height < 700;
  const { deals, quiet, resting, now, session, next } = apps;
  const room = small ? 3 : 4;
  const shown = more || deals.length <= room ? deals : deals.slice(0, room - 1);

  useEffect(() => {
    const review = setTimeout(() => void maybeRequestReviewAfterWeek(startedAt || null), 2500);
    return () => clearTimeout(review);
  }, [startedAt]);

  const active = new Set(apps.counting.map((a) => a.pkg));
  const free = all.find((a) => active.has(a.package) && a.category !== 'ai');

  async function close(minutes: number) {
    await startFocus(minutes, apps.counting.map((a) => a.pkg));
    await apps.reload();
  }
  async function open() {
    await openAgain();
    await apps.reload();
  }
  async function lock() {
    setSure(false);
    if (session) await lockFocus(session);
    await apps.reload();
  }

  const agreements = (
    <GlassCard padded={false} style={styles.card}>
      <Left deals={deals} now={now} small={small} />
      {shown.map((d) => (
        <Row key={d.pkg} row={d} now={now.getTime()} />
      ))}
      {shown.length < deals.length ? (
        <Pressable accessibilityRole="button" onPress={() => setMore(true)} style={[styles.row, { borderTopColor: c.hairline }]}>
          <Text style={[t.button, { flex: 1, fontSize: 15, color: c.link }]}>{trCount(deals.length - shown.length, 'And {n} more app', 'And {n} more apps')}</Text>
          <Icon name="chevDown" size={18} color={c.link} />
        </Pressable>
      ) : null}
      {resting.length > 0 && !(freeApp === null && free) ? (
        <Pressable accessibilityRole="button" onPress={() => requirePremium('apps')} style={[styles.row, { borderTopColor: c.hairline }]}>
          <Icon name="lock" size={20} color={c.violetText} />
          <Text style={[t.body, { flex: 1, fontSize: 15, lineHeight: 20, color: c.textSecondary }]}>
            {resting.length === 1
              ? tr('{app} has no agreement yet · Premium', { app: resting[0]!.label })
              : trCount(resting.length - 1, '{app} and {n} other app have no agreement yet · Premium', '{app} and {n} other apps have no agreement yet · Premium', { app: resting[0]!.label })}
          </Text>
          <Icon name="chev" size={18} color={c.textSecondary} />
        </Pressable>
      ) : null}
    </GlassCard>
  );

  const until = quiet ? formatClock(new Date(quiet.until)) : '';
  const names = quiet?.apps.map((a) => a.label) ?? [];
  const who = names.length > 1 && names.length === deals.length ? tr('All your apps') : names.length > 2 ? trCount(names.length, '{n} app', '{n} apps') : names.length > 0 ? listed(names) : '';
  const quietCard = quiet ? (
    <GlassCard style={[styles.quiet, { borderColor: 'rgba(125,211,252,0.45)', backgroundColor: 'rgba(56,189,248,0.10)' }]}>
      <View style={styles.kicker}>
        {quiet.strict ? <Icon name="lock" size={17} color={BLUE} strokeWidth={2.2} /> : null}
        <Text accessibilityRole="header" style={[t.heading, { color: BLUE }]}>{quiet.plan ? quiet.plan.label : tr('Shield up')}</Text>
      </View>
      <Text style={[t.title, { fontSize: 27, lineHeight: 33, color: c.textPrimary }]}>{tr('Closed until {time}', { time: until })}</Text>
      <Text style={[t.body, { fontSize: 15, lineHeight: 21, color: c.textSecondary }]}>
        {`${who}. ${quiet.strict ? tr('It is locked, so it ends by itself. Calls and chats still work.') : tr('Calls and chats still work.')}`}
      </Text>
      {quiet.strict ? null : (
        <>
          <GlassButton label={quiet.plan ? trCount(quiet.apps.length, 'Open my app again', 'Open my apps again') : tr('Shield down')} onPress={() => void open()} />
          {session && !quiet.plan ? <TextButton label={tr('Put a lock on it')} onPress={() => setSure(true)} /> : null}
        </>
      )}
    </GlassCard>
  ) : (
    <GlassCard padded={false} style={styles.card}>
      <View style={styles.quietHead}>
        <View style={{ gap: 2 }}>
          <Text accessibilityRole="header" style={[t.heading, { fontSize: 18, lineHeight: 24, color: c.textPrimary }]}>{tr('Shield up')}</Text>
          <Text style={[t.body, { fontSize: 15, lineHeight: 21, color: c.textSecondary }]}>{trCount(deals.length, 'Tap how long your app stays closed.', 'Tap how long all your apps stay closed.')}</Text>
        </View>
        <View style={styles.lengths}>
          {LENGTHS.map((m) => (
            <Pressable
              key={m}
              accessibilityRole="button"
              accessibilityLabel={tr('Shield up, for {time}', { time: durationLabel(m) })}
              onPress={() => void close(m)}
              style={({ pressed }) => [styles.length, { borderColor: 'rgba(125,211,252,0.45)', backgroundColor: 'rgba(56,189,248,0.14)', opacity: pressed ? 0.7 : 1 }]}
            >
              <Text style={[t.button, { fontSize: 16, color: c.textPrimary }]}>{durationLabel(m)}</Text>
            </Pressable>
          ))}
        </View>
      </View>
      {/* The same, by itself: what comes next, or a first one to make. */}
      <Pressable
        accessibilityRole="button"
        accessibilityHint={tr('Your set times')}
        onPress={() => router.push(apps.plans.length > 0 ? '/plans' : '/plan')}
        style={({ pressed }) => [styles.link, { borderTopWidth: 1, borderTopColor: c.hairline, opacity: pressed ? 0.7 : 1 }]}
      >
        <Icon name="cal" size={20} color={BLUE} />
        <Text style={[t.body, { flex: 1, fontSize: 15, lineHeight: 20, color: c.textPrimary }]}>
          {next ? (
            <>
              <Text style={{ fontWeight: '700' }}>{next.plan.label}</Text>
              {` ${next.when}`}
            </>
          ) : apps.plans.length > 0 ? (
            tr('Your set times')
          ) : (
            tr('Or at a set time, like while you study')
          )}
        </Text>
        <Icon name="chev" size={16} color={c.textMuted} />
      </Pressable>
    </GlassCard>
  );

  return (
    <ScreenBackground>
      <View style={[styles.header, { paddingTop: insets.top + space.md }]}>
        <Logo height={28} />
        <View style={{ flex: 1, flexDirection: 'row' }}>{perms.checked ? <StatusLight status={status} /> : null}</View>
        <PremiumDiamond />
        <Pressable accessibilityRole="button" accessibilityLabel={tr('Settings')} onPress={() => router.push('/more')} style={[styles.gear, { backgroundColor: c.glass, borderColor: c.glassBorder }]}>
          <Icon name="gear" size={20} color={c.textPrimary} />
        </Pressable>
      </View>
      <ScrollView contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + TAB_BAR_HEIGHT + space.lg }]}>
        <RealAppCard />
        {/* What is wrong and where to fix it, next to the light above; nothing while everything works. */}
        {(status === 'off' || status === 'backup') && perms.checked ? (
          <Pressable accessibilityRole="button" onPress={() => router.push('/health')} style={[styles.alert, { backgroundColor: c.amberTint, borderColor: 'rgba(243,179,122,0.45)' }]}>
            <Icon name="alert" size={20} color={c.amber} />
            <Text style={[t.bodyMedium, { flex: 1, fontSize: 15, color: c.textPrimary }]}>
              {status === 'off' ? tr('ScreenLimit is off. Tap to switch it on.') : tr('ScreenLimit reacts slower now. Tap to fix it.')}
            </Text>
            <Icon name="chev" size={18} color={c.amber} />
          </Pressable>
        ) : null}
        {!apps.ready ? null : apps.rows.length === 0 ? (
          <GlassCard style={styles.quiet}>
            <Text style={[t.title, { fontSize: 24, lineHeight: 30, color: c.textPrimary }]}>{tr('Which app takes your time?')}</Text>
            <Text style={[t.body, { color: c.textSecondary }]}>{tr('Choose it, and make one agreement with yourself.')}</Text>
            <PrimaryButton label={tr('Choose apps')} onPress={() => router.push('/settings/apps')} />
          </GlassCard>
        ) : (
          <>
            {quiet ? quietCard : null}
            {deals.length > 0 ? <NewHere /> : null}
            <WeekQuestionCard />
            {deals.length > 0 ? agreements : null}
            {!apps.entitled && freeApp === null && free && resting.length > 0 ? <FreeAppCard active={free} resting={restingApps(all, active, apps.usual)} /> : null}
            {!quiet && deals.length > 0 ? quietCard : null}
            <GlassCard padded={false} style={styles.links}>
              <Link icon="plus" text={tr('Add or remove apps')} onPress={() => router.push('/settings/apps')} first />
              {/* While something is closed the card above has no line for them. */}
              {quiet ? <Link icon="cal" text={tr('Your set times')} onPress={() => router.push('/plans')} /> : null}
              <Link icon="globe" text={tr('Websites that stay closed')} onPress={() => router.push('/settings/sites')} />
            </GlassCard>
          </>
        )}
      </ScrollView>
      <BottomSheet
        visible={sure}
        onClose={() => setSure(false)}
        footer={
          <>
            <PrimaryButton icon="lock" label={tr('Yes, lock it')} onPress={() => void lock()} />
            <TextButton label={tr('Not now')} onPress={() => setSure(false)} />
          </>
        }
      >
        <Text accessibilityRole="header" style={[t.title, { color: c.textPrimary }]}>{session ? tr('Lock your apps until {time}?', { time: formatClock(new Date(session.endsAt)) }) : ''}</Text>
        <Text style={[t.body, { color: c.textSecondary }]}>{tr('You can’t stop it halfway. Calls and chats still work, and once a day there is an emergency button.')}</Text>
      </BottomSheet>
    </ScreenBackground>
  );
}

/** The number of the day, with the shield that empties along with it (Geoff, 2026-12-25: "ik wil dat hij leegloopt"). */
function Left({ deals, now, small }: { deals: DealRow[]; now: Date; small: boolean }) {
  const { c, t } = useTheme();
  const at = now.getTime();
  const counted = deals.filter((d) => d.deal.day !== null && d.deal.day > 0);
  const agreed = counted.reduce((n, d) => n + (d.deal.day ?? 0), 0);
  const left = allLeft(counted, at);
  /** At night nothing is left to use, but this is what they did not need. */
  const unused = counted.reduce((n, d) => n + (leftMs(d, at) ?? 0), 0);
  const shut = deals.flatMap((d) => (d.state.kind === 'closed' && (d.state.why === 'late' || d.state.why === 'never') ? [d.state.until ?? 0] : []));
  const night = shut.length === deals.length && Math.max(...shut) > 0;
  const morning = tr('Your apps are closed until {time}.', { time: formatClock(new Date(Math.max(...shut))) });

  const { kicker, big, under } = night
    ? { kicker: tr('Today'), big: tr('Done'), under: unused > 0 ? `${tr('You had {time} left.', { time: timeText(unused) })} ${morning}` : morning }
    : agreed === 0
      ? { kicker: tr('Today'), big: tr('No maximum'), under: tr('The shield asks every time.') }
      : {
          kicker: tr('Left for today'),
          big: timeText(left),
          under: left === 0 ? tr('Tomorrow you start fresh.') : counted.length < deals.filter((d) => d.deal.day !== 0).length ? tr('in the apps with a maximum') : tr('of the {time} you agreed on', { time: formatMinutes(agreed) }),
        };
  const size = small ? 38 : 50;
  return (
    <View style={styles.head} accessible accessibilityRole="header" accessibilityLabel={`${kicker}: ${big}. ${under}`}>
      <View style={{ flex: 1, gap: 2 }}>
        <Text style={[t.body, { fontSize: 15, lineHeight: 20, color: c.textSecondary }]}>{kicker}</Text>
        <Text numberOfLines={1} adjustsFontSizeToFit style={[t.numeric, { fontSize: numberSize(big, size, 8), lineHeight: size + 6, color: c.textPrimary }]}>{big}</Text>
        <Text style={[t.body, { fontSize: 15, lineHeight: 20, color: c.textSecondary }]}>{under}</Text>
      </View>
      {agreed > 0 && left === 0 && !night && counted.every((d) => isUsedUp(d.state)) ? (
        <ClosedSign play={false} width={small ? 104 : 124} />
      ) : agreed > 0 ? <DrainShield share={Math.min(1, (night ? unused : left) / 60_000 / agreed)} color={left === 0 ? c.textMuted : WORD_COLOR.day} height={small ? 76 : 98} /> : null}
    </View>
  );
}

/** One app: its sentence in a few words, and what is left of it. A tap opens the sentence. */
function Row({ row, now }: { row: DealRow; now: number }) {
  const { c, t } = useTheme();
  const { deal, state, saved } = row;
  const left = leftMs(row, now);
  const text = leftText(row, now);
  const up = isUsedUp(state) || state.kind === 'extra';
  const closed = state.kind === 'closed' && !up;
  const color = closed ? (state.why === 'never' ? WORD_COLOR.day : BLUE) : up ? c.textSecondary : c.textPrimary;
  const waits = saved.next?.deal;
  const under = waits && waits !== deal ? (waits.day !== deal.day ? tr('From tomorrow: {time}', { time: waits.day === null ? tr('no maximum') : waits.day === 0 ? tr('closed') : minutesWord(waits.day) }) : tr('Changes tomorrow')) : shortDeal(deal);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${row.label}. ${text}. ${under}`}
      accessibilityHint={tr('Tap to change your agreement')}
      onPress={() => router.push({ pathname: '/deal', params: { pkg: row.pkg } })}
      style={({ pressed }) => [styles.row, { borderTopColor: c.hairline, opacity: pressed ? 0.7 : 1 }]}
    >
      <AppIcon packageName={row.pkg} label={row.label} size={40} />
      <View style={{ flex: 1, gap: 1 }}>
        <Text numberOfLines={1} style={[t.heading, { color: c.textPrimary }]}>{row.label}</Text>
        <Text style={[t.caption, { color: c.textSecondary }]}>{under}</Text>
      </View>
      <View style={{ alignItems: 'flex-end', gap: 5 }}>
        {deal.day && !closed ? (
          <View style={[styles.track, { backgroundColor: 'rgba(196,181,253,0.22)' }]}>
            <View style={[styles.fill, { width: `${up ? 0 : Math.min(100, ((left ?? 0) / 600) / deal.day)}%`, backgroundColor: WORD_COLOR.day }]} />
          </View>
        ) : null}
        <Text style={[t.bodyMedium, { fontSize: 14, lineHeight: 18, color }]}>{text}</Text>
      </View>
      <Icon name="chev" size={16} color={c.textMuted} />
    </Pressable>
  );
}

function Link({ icon, text, onPress, first = false }: { icon: IconName; text: string; onPress: () => void; first?: boolean }) {
  const { c, t } = useTheme();
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => [styles.link, !first && { borderTopWidth: 1, borderTopColor: c.hairline }, { opacity: pressed ? 0.7 : 1 }]}>
      <Icon name={icon} size={20} color={c.link} />
      <Text style={[t.bodyMedium, { flex: 1, fontSize: 15, lineHeight: 20, color: c.textPrimary }]}>{text}</Text>
      <Icon name="chev" size={16} color={c.textMuted} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', gap: space.sm, paddingHorizontal: space.lg, paddingBottom: space.sm },
  gear: { width: MIN_TOUCH, height: MIN_TOUCH, borderRadius: MIN_TOUCH / 2, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  content: { paddingHorizontal: space.lg, paddingTop: space.xs, gap: space.md },
  alert: { minHeight: 52, flexDirection: 'row', alignItems: 'center', gap: space.md, paddingHorizontal: space.base, paddingVertical: space.sm, borderRadius: 18, borderWidth: 1 },
  card: { borderRadius: 26, paddingHorizontal: space.base, paddingTop: space.md, paddingBottom: space.xs },
  head: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingBottom: space.md },
  row: { minHeight: 64, flexDirection: 'row', alignItems: 'center', gap: space.md, borderTopWidth: 1, paddingVertical: space.sm },
  track: { width: 72, height: 8, borderRadius: 4, overflow: 'hidden' },
  fill: { height: '100%', borderRadius: 4 },
  quiet: { gap: space.md, borderRadius: 26 },
  quietHead: { gap: space.md, paddingBottom: space.md },
  kicker: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  lengths: { flexDirection: 'row', gap: space.sm },
  length: { flex: 1, minHeight: 52, borderRadius: 17, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center' },
  links: { borderRadius: 22, paddingHorizontal: space.base },
  link: { minHeight: 54, flexDirection: 'row', alignItems: 'center', gap: space.md, paddingVertical: space.sm },
});
