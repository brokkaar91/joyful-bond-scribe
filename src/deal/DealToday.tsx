import React, { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import {
  AppIcon, BottomSheet, DrainShield, FreeAppCard, GlassButton, GlassCard, Icon, Logo, NotificationsSheet, PremiumDiamond, PrimaryButton,
  ScreenBackground, StatusLight, TAB_BAR_HEIGHT, TextButton, type IconName,
} from '@/components';
import { tr, trCount } from '@/i18n';
import { turnsLeft } from '@/lib/deal';
import { formatClock } from '@/lib/format';
import { restingApps } from '@/lib/premium';
import { protectionStatus } from '@/lib/protection';
import { durationLabel } from '@/lib/slider';
import { endFocus, lockFocus, startFocus } from '@/services/focus';
import { maybeRequestReviewAfterWeek } from '@/services/review';
import RealAppCard from '@/simple/RealAppCard';
import { usePermissions } from '@/store/permissions';
import { requirePremium } from '@/store/premium';
import { useSettings } from '@/store/settings';
import { useUsage } from '@/store/usage';
import { MIN_TOUCH, space, useTheme } from '@/theme';

import NewHere from './NewHere';
import { useDeals, type DealRow } from './useDeals';
import { WORD_COLOR, leftText, shortDeal, timesWord } from './words';

const LENGTHS = [15, 30, 60, 120];
const BLUE = WORD_COLOR.from;
/** More dots than this say less than the number next to them. */
const MAX_DOTS = 6;

/**
 * Today with one agreement per app (docs/AFSPRAAK.md): what you agreed and what
 * is left of it, and one button to close everything for a while. There is no
 * page with rules: a tap on an app is the sentence itself.
 */
export default function DealToday() {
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
  const { deals, focus, resting } = apps;
  const room = small ? 3 : 4;
  const shown = more || deals.length <= room ? deals : deals.slice(0, room - 1);

  useEffect(() => {
    const review = setTimeout(() => void maybeRequestReviewAfterWeek(startedAt || null), 2500);
    return () => clearTimeout(review);
  }, [startedAt]);

  // Turns of the apps with a maximum, together: what the shield empties with.
  const counted = deals.filter((d) => d.deal.times !== null && d.deal.times > 0);
  const agreed = counted.reduce((n, d) => n + (d.deal.times ?? 0), 0);
  const left = counted.reduce((n, d) => n + (turnsLeft(d.deal, d.record) ?? 0), 0);
  const active = new Set(apps.counting.map((a) => a.pkg));
  const free = all.find((a) => active.has(a.package) && a.category !== 'ai');

  async function quiet(minutes: number) {
    await startFocus(minutes, apps.counting.map((a) => a.pkg));
    await apps.reload();
  }
  async function stop() {
    if (apps.canEnd) await endFocus(apps.canEnd);
    await apps.reload();
  }
  async function lock() {
    setSure(false);
    if (focus) await lockFocus(focus);
    await apps.reload();
  }

  const agreements = (
    <GlassCard padded={false} style={styles.card}>
      <View style={styles.head}>
        <View style={{ flex: 1, gap: 2 }}>
          <Text accessibilityRole="header" style={[t.title, { fontSize: small ? 22 : 25, lineHeight: small ? 27 : 31, color: c.textPrimary }]}>
            {trCount(deals.length, 'My agreement', 'My agreements')}
          </Text>
          <Text style={[t.body, { fontSize: 15, lineHeight: 21, color: c.textSecondary }]}>
            {agreed === 0
              ? tr('The shield asks every time.')
              : left === 0
                ? tr('Used up for today. Tomorrow you start fresh.')
                : trCount(left, 'You have {n} time left today', 'You have {n} times left today')}
          </Text>
        </View>
        {agreed > 0 ? <DrainShield share={left / agreed} color={left === 0 ? c.textMuted : WORD_COLOR.times} height={small ? 54 : 66} /> : null}
      </View>
      {shown.map((d) => (
        <Row key={d.pkg} row={d} now={apps.now.getTime()} />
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

  const quietCard = focus ? (
    <GlassCard style={[styles.quiet, { borderColor: 'rgba(125,211,252,0.45)', backgroundColor: 'rgba(56,189,248,0.10)' }]}>
      <View style={styles.kicker}>
        {focus.unbreakable ? <Icon name="lock" size={17} color={BLUE} strokeWidth={2.2} /> : null}
        <Text style={[t.heading, { color: BLUE }]}>{tr('Quiet time')}</Text>
      </View>
      <Text style={[t.title, { fontSize: 25, lineHeight: 31, color: c.textPrimary }]}>{tr('Your apps are closed until {time}', { time: formatClock(new Date(focus.endsAt)) })}</Text>
      <Text style={[t.body, { fontSize: 15, lineHeight: 21, color: c.textSecondary }]}>
        {focus.unbreakable ? tr('It is locked, so it ends by itself. Calls and chats still work.') : tr('Calls and chats still work.')}
      </Text>
      {focus.unbreakable ? null : (
        <>
          <GlassButton label={tr('Open my apps again')} onPress={() => void stop()} />
          <TextButton label={tr('Put a lock on it')} onPress={() => setSure(true)} />
        </>
      )}
    </GlassCard>
  ) : (
    <GlassCard style={styles.quiet}>
      <View style={{ gap: 2 }}>
        <Text accessibilityRole="header" style={[t.heading, { fontSize: 18, lineHeight: 24, color: c.textPrimary }]}>{tr('Quiet time')}</Text>
        <Text style={[t.body, { fontSize: 15, lineHeight: 21, color: c.textSecondary }]}>{trCount(deals.length, 'Need some quiet? Tap how long your app stays closed.', 'Need some quiet? Tap how long all your apps stay closed.')}</Text>
      </View>
      <View style={styles.lengths}>
        {LENGTHS.map((m) => (
          <Pressable
            key={m}
            accessibilityRole="button"
            accessibilityLabel={tr('Quiet time, for {time}', { time: durationLabel(m) })}
            onPress={() => void quiet(m)}
            style={({ pressed }) => [styles.length, { borderColor: 'rgba(125,211,252,0.45)', backgroundColor: 'rgba(56,189,248,0.14)', opacity: pressed ? 0.7 : 1 }]}
          >
            <Text style={[t.button, { fontSize: 16, color: c.textPrimary }]}>{durationLabel(m)}</Text>
          </Pressable>
        ))}
      </View>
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
            {focus ? quietCard : null}
            {deals.length > 0 ? <NewHere /> : null}
            {deals.length > 0 ? agreements : null}
            {!apps.entitled && freeApp === null && free && resting.length > 0 ? <FreeAppCard active={free} resting={restingApps(all, active, apps.usual)} /> : null}
            {!focus && deals.length > 0 ? quietCard : null}
            <GlassCard padded={false} style={styles.links}>
              <Link icon="plus" text={tr('Add or remove apps')} onPress={() => router.push('/settings/apps')} first />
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
        <Text accessibilityRole="header" style={[t.title, { color: c.textPrimary }]}>{focus ? tr('Lock your apps until {time}?', { time: formatClock(new Date(focus.endsAt)) }) : ''}</Text>
        <Text style={[t.body, { color: c.textSecondary }]}>{tr('You can’t stop it halfway. Calls and chats still work, and once a day there is an emergency button.')}</Text>
      </BottomSheet>
      {/* First things first: not while ScreenLimit itself is off. */}
      {status === 'off' ? null : <NotificationsSheet />}
    </ScreenBackground>
  );
}

/** One app: its sentence in a few words, and what is left of it. A tap opens the sentence. */
function Row({ row, now }: { row: DealRow; now: number }) {
  const { c, t } = useTheme();
  const { deal, record, state, saved } = row;
  const left = turnsLeft(deal, record);
  const text = leftText(row, now);
  const closed = state.kind === 'closed' && state.why !== 'used';
  const color = state.kind === 'open' ? WORD_COLOR.minutes : closed ? (state.why === 'never' ? WORD_COLOR.times : BLUE) : left === 0 ? c.textSecondary : c.textPrimary;
  const waits = saved.next?.deal;
  const under = waits && waits !== deal ? (waits.times !== deal.times ? tr('From tomorrow: {times}', { times: waits.times === null ? tr('no maximum') : waits.times === 0 ? tr('closed') : timesWord(waits.times) }) : tr('Changes tomorrow')) : shortDeal(deal);
  const dots = deal.times !== null && deal.times > 0 && deal.times <= MAX_DOTS && !closed && state.kind !== 'open';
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
        {dots ? (
          <View style={styles.dots}>
            {Array.from({ length: deal.times! }, (_, i) => (
              <View key={i} style={[styles.dot, { borderColor: i < left! ? WORD_COLOR.times : 'rgba(196,181,253,0.4)', backgroundColor: i < left! ? WORD_COLOR.times : 'transparent' }]} />
            ))}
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
  dots: { flexDirection: 'row', gap: 5 },
  dot: { width: 12, height: 12, borderRadius: 6, borderWidth: 2 },
  quiet: { gap: space.md, borderRadius: 26 },
  kicker: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  lengths: { flexDirection: 'row', gap: space.sm },
  length: { flex: 1, minHeight: 52, borderRadius: 17, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center' },
  links: { borderRadius: 22, paddingHorizontal: space.base },
  link: { minHeight: 54, flexDirection: 'row', alignItems: 'center', gap: space.md, paddingVertical: space.sm },
});
