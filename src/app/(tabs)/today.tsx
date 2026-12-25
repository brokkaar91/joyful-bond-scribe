import React, { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import {
  AppIcon, FreeAppCard, GlassButton, GlassCard, Icon, Logo, NotificationsSheet, PremiumDiamond, PrimaryButton,
  ScreenBackground, TAB_BAR_HEIGHT, useNeedsUsageAccess,
} from '@/components';
import { tr, trCount } from '@/i18n';
import { formatClock, formatMinutes, numberSize } from '@/lib/format';
import { restingApps } from '@/lib/premium';
import { protectionStatus } from '@/lib/protection';
import { comingUp } from '@/lib/rulesView';
import { durationLabel } from '@/lib/slider';
import type { Tone } from '@/lib/timeLeft';
import { PauseLoopNative } from '@/native/PauseLoopNative';
import { endFocus, startFocus } from '@/services/focus';
import { maybeRequestReviewAfterWeek } from '@/services/review';
import RealAppCard from '@/simple/RealAppCard';
import { useApps } from '@/simple/useApps';
import { usePermissions } from '@/store/permissions';
import { useSettings } from '@/store/settings';
import { useUsage } from '@/store/usage';
import { MIN_TOUCH, space, useTheme } from '@/theme';

const LENGTHS = [15, 30, 60, 120];
/** The blue of the shield on a pause by Focus or a block. */
const BLUE = '#7DD3FC';

/**
 * Today (docs/EENVOUDIG.md): three things and nothing else. How much time is
 * left, one Focus button, and what comes next. Figures live in Insights, and
 * everything you can set in Rules.
 */
export default function Today() {
  const { c, t } = useTheme();
  const insets = useSafeAreaInsets();
  const apps = useApps();
  const perms = usePermissions();
  const all = useUsage((s) => s.apps);
  const freeApp = useSettings((s) => s.freeApp);
  const startedAt = useSettings((s) => s.startedAt);
  const needsUsage = useNeedsUsageAccess();
  const [minutes, setMinutes] = useState(30);
  const status = protectionStatus(perms);
  // How many apps fit without scrolling to the Focus button; the rest is one tap away.
  const small = useWindowDimensions().height < 700;
  const shown = small ? (apps.counting.length > 2 ? 1 : 2) : 4;
  const { counting, left, focus } = apps;

  useEffect(() => {
    const review = setTimeout(() => void maybeRequestReviewAfterWeek(startedAt || null), 2500);
    return () => clearTimeout(review);
  }, [startedAt]);

  const toneColor: Record<Tone, string> = { ok: c.accent, low: c.amber, out: c.textMuted };
  const leftOf = (pkg: string) => left?.apps.find((a) => a.pkg === pkg);
  // On a small phone the app that runs out first; else their own fixed order.
  const soonest = small ? [...counting].sort((a, b) => (leftOf(a.pkg)?.left || Infinity) - (leftOf(b.pkg)?.left || Infinity)) : counting;
  const next = comingUp(apps.running, apps.now);
  const used = counting.reduce((sum, a) => sum + a.used, 0);
  const total = left ? Math.round(left.share > 0 ? left.left / left.share : counting.reduce((sum, a) => sum + a.limit, 0)) : 0;
  const active = new Set(counting.map((a) => a.pkg));
  const resting = restingApps(all, active, apps.usual);
  const free = all.find((a) => active.has(a.package) && a.category !== 'ai');

  async function start() {
    await startFocus(minutes, counting.map((a) => a.pkg));
    await apps.reload();
  }
  async function stop() {
    if (apps.canEnd) await endFocus(apps.canEnd);
    await apps.reload();
  }

  const timeCard = (
    <GlassCard padded={false} style={styles.time}>
      <View style={styles.timeHead}>
        {left ? (
          <>
            <Text style={[t.body, { color: c.textSecondary }]}>{left.left > 0 ? tr('Left for today') : tr('Your time for today is up')}</Text>
            <Text numberOfLines={1} style={[t.numeric, { fontSize: numberSize(durationLabel(left.left), small ? 40 : 52), lineHeight: small ? 46 : 58, color: left.tone === 'low' ? c.amber : c.textPrimary }]}>
              {durationLabel(left.left)}
            </Text>
            <View style={[styles.track, { backgroundColor: c.track }]} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
              <View style={{ height: '100%', borderRadius: 4, width: `${Math.round(left.share * 100)}%`, backgroundColor: toneColor[left.tone] }} />
            </View>
            <Text style={[t.caption, { fontSize: 14, color: c.textSecondary }]}>
              {left.left > 0 ? tr('of the {total} you gave yourself', { total: durationLabel(total) }) : tr('Tomorrow you start fresh.')}
            </Text>
          </>
        ) : (
          <>
            <Text style={[t.body, { color: c.textSecondary }]}>{tr('Today in your apps')}</Text>
            <Text numberOfLines={1} style={[t.numeric, { fontSize: numberSize(durationLabel(used), 52), lineHeight: 58, color: c.textPrimary }]}>{durationLabel(used)}</Text>
            <Text style={[t.caption, { fontSize: 14, color: c.textSecondary }]}>{tr('Tap an app to choose how long you want in it.')}</Text>
          </>
        )}
      </View>
      {soonest.slice(0, shown).map((a) => {
        const own = leftOf(a.pkg);
        const text = a.doneUntil
          ? tr('until {time}', { time: formatClock(new Date(a.doneUntil)) })
          : own ? (own.left > 0 ? tr('{time} left', { time: formatMinutes(own.left) }) : tr('used up')) : formatMinutes(a.used);
        return (
          <Pressable
            key={a.pkg}
            accessibilityRole="button"
            accessibilityLabel={`${a.label}, ${text}`}
            onPress={() => router.push({ pathname: '/settings/app', params: { pkg: a.pkg } })}
            style={({ pressed }) => [styles.app, { borderTopColor: c.hairline, opacity: pressed ? 0.7 : 1 }]}
          >
            <AppIcon packageName={a.pkg} label={a.label} size={32} />
            <View style={{ flex: 1, gap: 5 }}>
              <Text numberOfLines={1} style={[t.bodyMedium, { fontSize: 15, lineHeight: 19, color: c.textPrimary }]}>{a.label}</Text>
              {own && !a.doneUntil ? (
                <View style={[styles.thin, { backgroundColor: c.track }]}>
                  <View style={{ height: '100%', borderRadius: 2, width: `${Math.round(own.share * 100)}%`, backgroundColor: toneColor[own.tone] }} />
                </View>
              ) : null}
            </View>
            <Text style={[t.bodyMedium, { fontSize: 15, color: a.doneUntil ? c.violetText : own?.tone === 'low' ? c.amber : c.textSecondary }]}>{text}</Text>
          </Pressable>
        );
      })}
      {counting.length > shown ? (
        <Pressable accessibilityRole="button" onPress={() => router.navigate('/blocks')} style={[styles.app, { borderTopColor: c.hairline }]}>
          <Text style={[t.button, { flex: 1, fontSize: 15, color: c.link }]}>
            {trCount(counting.length - shown, 'And {n} more app', 'And {n} more apps')}
          </Text>
          <Icon name="chev" size={18} color={c.link} />
        </Pressable>
      ) : null}
    </GlassCard>
  );

  const focusCard = focus ? (
    <GlassCard style={[styles.card, { borderColor: 'rgba(125,211,252,0.45)', backgroundColor: 'rgba(56,189,248,0.10)' }]}>
      <Text style={[t.heading, { color: BLUE }]}>{focus.unbreakable ? tr('Strict mode is on') : tr('Focus is on')}</Text>
      <Text style={[t.title, { fontSize: 26, lineHeight: 32, color: c.textPrimary }]}>{tr('Your apps are closed until {time}', { time: formatClock(new Date(focus.endsAt)) })}</Text>
      <Text style={[t.body, { fontSize: 15, lineHeight: 21, color: c.textSecondary }]}>
        {focus.unbreakable ? tr('It ends by itself, not earlier.') : tr('Calls and chats still work.')}
      </Text>
      {apps.canEnd ? <GlassButton label={focus.unbreakable ? tr('End the Focus (strict keeps going)') : tr('Stop Focus')} onPress={() => void stop()} /> : null}
    </GlassCard>
  ) : (
    <GlassCard style={styles.card}>
      <View style={styles.focusHead}>
        <Text accessibilityRole="header" style={[t.heading, { flex: 1, color: c.textPrimary }]}>{tr('Need some quiet?')}</Text>
        <Text style={[t.caption, { color: c.textSecondary }]}>{trCount(counting.length, 'closes your app', 'closes your {n} apps')}</Text>
      </View>
      <View style={styles.lengths}>
        {LENGTHS.map((m) => {
          const on = m === minutes;
          return (
            <Pressable
              key={m}
              accessibilityRole="radio"
              accessibilityState={{ checked: on }}
              onPress={() => setMinutes(m)}
              style={[styles.length, { borderColor: on ? BLUE : c.glassBorder, backgroundColor: on ? 'rgba(56,189,248,0.18)' : c.glass }]}
            >
              <Text style={[t.button, { fontSize: 15, color: on ? c.textPrimary : c.textSecondary }]}>{durationLabel(m)}</Text>
            </Pressable>
          );
        })}
      </View>
      <PrimaryButton label={tr('Start Focus')} onPress={() => void start()} />
    </GlassCard>
  );

  return (
    <ScreenBackground>
      <View style={[styles.header, { paddingTop: insets.top + space.md }]}>
        <Logo height={28} />
        <Text accessibilityRole="header" numberOfLines={1} style={[t.title, { flex: 1, fontSize: 24, lineHeight: 30, color: c.textPrimary }]}>{tr('Today')}</Text>
        <PremiumDiamond />
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={tr('Settings')}
          onPress={() => router.push('/more')}
          style={[styles.gear, { backgroundColor: c.glass, borderColor: c.glassBorder }]}
        >
          <Icon name="gear" size={20} color={c.textPrimary} />
        </Pressable>
      </View>
      <ScrollView contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + TAB_BAR_HEIGHT + space.lg }]}>
        <RealAppCard />
        {/* One line when something is wrong; nothing at all while everything works. */}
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
          <GlassCard style={styles.card}>
            <Text style={[t.title, { fontSize: 24, lineHeight: 30, color: c.textPrimary }]}>{tr('Which app takes your time?')}</Text>
            <Text style={[t.body, { color: c.textSecondary }]}>{tr('Choose it, and ScreenLimit asks you first each time you open it.')}</Text>
            <PrimaryButton label={tr('Choose apps')} onPress={() => router.push('/settings/apps')} />
          </GlassCard>
        ) : (
          <>
            {needsUsage ? (
              <GlassCard style={styles.card}>
                <Text style={[t.heading, { color: c.textPrimary }]}>{tr('How much time is left?')}</Text>
                <Text style={[t.body, { fontSize: 15, lineHeight: 21, color: c.textSecondary }]}>{tr('Allow usage access and you see it here.')}</Text>
                <GlassButton label={tr('Allow usage access')} onPress={() => void PauseLoopNative.openUsageAccessSettings()} />
              </GlassCard>
            ) : focus ? null : (
              timeCard
            )}
            {!apps.entitled && freeApp === null && free && resting.length > 0 ? <FreeAppCard active={free} resting={resting} /> : null}
            {counting.length > 0 ? focusCard : null}
            {focus && !needsUsage ? timeCard : null}
            <Pressable
              accessibilityRole="button"
              onPress={() => router.navigate('/blocks')}
              style={({ pressed }) => [styles.next, { backgroundColor: c.glass, borderColor: c.glassBorder, opacity: pressed ? 0.8 : 1 }]}
            >
              <Icon name={next ? 'moon' : 'plus'} size={20} color={BLUE} />
              <Text style={[t.body, { flex: 1, fontSize: 15, lineHeight: 20, color: c.textPrimary }]}>
                {next ? (
                  <>
                    <Text style={{ fontWeight: '700' }}>{next.label}</Text>
                    {` ${next.when}`}
                  </>
                ) : (
                  tr('Close your apps at a set time, like at night')
                )}
              </Text>
              <Icon name="chev" size={18} color={c.textSecondary} />
            </Pressable>
          </>
        )}
      </ScrollView>
      <NotificationsSheet />
    </ScreenBackground>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', gap: space.sm, paddingHorizontal: space.lg, paddingBottom: space.sm },
  gear: { width: MIN_TOUCH, height: MIN_TOUCH, borderRadius: MIN_TOUCH / 2, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  content: { paddingHorizontal: space.lg, paddingTop: space.xs, gap: space.md },
  alert: { minHeight: 52, flexDirection: 'row', alignItems: 'center', gap: space.md, paddingHorizontal: space.base, paddingVertical: space.sm, borderRadius: 18, borderWidth: 1 },
  time: { borderRadius: 26, paddingHorizontal: space.base, paddingTop: space.base, paddingBottom: space.xs },
  timeHead: { gap: 4, paddingBottom: space.md },
  track: { height: 8, borderRadius: 4, overflow: 'hidden', marginVertical: 4 },
  thin: { height: 4, borderRadius: 2, overflow: 'hidden' },
  app: { minHeight: 52, flexDirection: 'row', alignItems: 'center', gap: space.md, borderTopWidth: 1 },
  card: { gap: space.md, borderRadius: 26 },
  focusHead: { flexDirection: 'row', alignItems: 'baseline', flexWrap: 'wrap', gap: space.sm },
  lengths: { flexDirection: 'row', gap: space.sm },
  length: { flex: 1, minHeight: MIN_TOUCH, borderRadius: 16, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center' },
  next: { minHeight: 56, flexDirection: 'row', alignItems: 'center', gap: space.md, paddingHorizontal: space.base, paddingVertical: space.sm, borderRadius: 20, borderWidth: 1 },
});
