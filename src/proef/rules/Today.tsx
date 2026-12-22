import React, { useCallback, useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppIcon, GlassButton, GlassCard, Icon, Logo, PremiumDiamond, PrimaryButton, ScreenBackground, TAB_BAR_HEIGHT, Toggle, useNeedsUsageAccess } from '@/components';
import { Sparkline } from '@/components/TodayDashboard';
import { tr, trCount } from '@/i18n';
import { formatClock, formatMinutes, numberSize } from '@/lib/format';
import { activeSchedules, canFocusFor } from '@/lib/premium';
import { protectionStatus } from '@/lib/protection';
import { dayLeft, nextLine } from '@/lib/rules';
import { durationLabel } from '@/lib/slider';
import { wonBackSeries } from '@/lib/todayDashboard';
import { PauseLoopNative } from '@/native/PauseLoopNative';
import { endFocus, startFocus } from '@/services/focus';
import { rememberFocusLength } from '@/services/focusTile';
import { usePermissions } from '@/store/permissions';
import { requirePremium } from '@/store/premium';
import { MIN_TOUCH, space, useTheme } from '@/theme';

import { HeadsUpCard, useHeadsUp } from '../permissions/HeadsUp';
import { SuggestionCard, useSuggestion } from '../Suggestion';
import { LILAC } from '../ui/colors';
import Toast from '../ui/Toast';
import { useNow } from '../useNow';

const LENGTHS = [15, 30, 60, 120];
const COLORS = ['#A855F7', '#38BDF8', '#34D399', '#F3B37A'];

/** Version Regels (docs/PROEF.md §4): Today on about one screen. */
export default function RulesToday({ greeting, pill }: { greeting: string; pill: (status: ReturnType<typeof protectionStatus>) => React.ReactNode }) {
  const { c, t } = useTheme();
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{ suggest?: string }>();
  const now = useNow();
  const perms = usePermissions();
  const needsUsage = useNeedsUsageAccess();
  const [strict, setStrict] = useState(false);
  const [toast, setToast] = useState<{ text: string } | null>(null);
  const say = useCallback((text: string) => setToast({ text }), []);
  const suggestion = useSuggestion(now, say);
  const headsUp = useHeadsUp(now, say);

  const { example } = suggestion;
  const { ready } = now;
  useEffect(() => {
    if (!params.suggest || !ready) return;
    router.setParams({ suggest: undefined });
    example();
  }, [params.suggest, ready, example]);

  const { ring, rows } = now;
  const locked = ring.kind === 'locked' ? ring : null;
  const status = protectionStatus(perms);
  const counted = rows.filter((r) => !r.resting);
  const { left, total } = dayLeft(rows);
  const used = [...rows].sort((a, b) => b.usedMin - a.usedMin).filter((r) => r.usedMin > 0);
  const usedTotal = used.reduce((sum, r) => sum + r.usedMin, 0);
  const chosen = new Set(now.chosen.map((a) => a.package));
  const series = wonBackSeries(now.days, chosen, now.before);
  const until = locked?.until ? formatClock(new Date(locked.until)) : null;

  const next = nextLine(activeSchedules(now.schedules, now.entitled), now.now);

  async function focus(minutes: number) {
    if (!canFocusFor(minutes, now.entitled) && !requirePremium('focus')) return;
    await rememberFocusLength(minutes);
    await startFocus(minutes, undefined, strict);
    setStrict(false);
    await now.reload();
  }
  async function stop() {
    if (!now.focus) return;
    await endFocus(now.focus);
    await now.reload();
    say(tr('Your apps are open again.'));
  }

  const where = (
    <GlassCard padded={false} style={styles.card}>
      <View style={styles.whereHead}>
        <Text style={[t.label, { flex: 1, color: c.textSecondary }]}>{tr('Where your time went')}</Text>
        <Text style={[t.numeric, { fontSize: 20, lineHeight: 24, color: c.textPrimary }]}>{durationLabel(usedTotal)}</Text>
      </View>
      {used.length === 0 ? (
        <Text style={[t.body, { fontSize: 15, paddingTop: 4, paddingBottom: 6, color: c.textSecondary }]}>{tr('Hardly any time in your apps yet.')}</Text>
      ) : (
        used.slice(0, 4).map((r, i) => (
          <View key={r.packageName} accessible accessibilityLabel={tr('{app}: {time}', { app: r.label, time: formatMinutes(r.usedMin) })} style={styles.used}>
            <AppIcon packageName={r.packageName} label={r.label} size={30} />
            <View style={{ flex: 1, gap: 4 }}>
              <Text numberOfLines={1} style={[t.heading, { lineHeight: 20, color: c.textPrimary }]}>{r.label}</Text>
              <View style={{ height: 5, borderRadius: 3, width: `${Math.max(3, (r.usedMin / used[0]!.usedMin) * 100)}%`, backgroundColor: COLORS[i] }} />
            </View>
            <Text style={[t.heading, { color: c.textPrimary }]}>{formatMinutes(r.usedMin)}</Text>
          </View>
        ))
      )}
    </GlassCard>
  );

  const focusCard = locked ? (
    <GlassCard style={[styles.card, styles.focus, { borderColor: 'rgba(168,85,247,0.5)' }]}>
      <Text style={[t.label, { color: LILAC }]}>{locked.why === 'focus' ? tr('Focus on') : locked.label}</Text>
      <Text style={[t.title, { fontSize: 25, lineHeight: 31, color: c.textPrimary }]}>{until ? tr('Closed until {time}', { time: until }) : tr('Closed all day, every day')}</Text>
      <Text style={[t.body, { fontSize: 14, lineHeight: 20, color: c.textSecondary }]}>
        {locked.strict ? tr('Strict: it stops by itself, not earlier.') : trCount(counted.length, 'Your app stays closed.', 'Your {n} apps stay closed.')}
      </Text>
      {now.focus && !now.focus.unbreakable ? <GlassButton label={tr('Stop earlier')} onPress={() => void stop()} /> : null}
    </GlassCard>
  ) : (
    <GlassCard style={[styles.card, styles.focus, { borderColor: c.accentBorder }]}>
      <View>
        <Text style={[t.label, { color: c.accent }]}>Focus</Text>
        <Text style={[t.heading, { color: c.textPrimary }]}>{trCount(counted.length, 'Your app closed now, for:', 'Your {n} apps closed now, for:')}</Text>
      </View>
      <View style={styles.chips}>
        {LENGTHS.map((m) => (
          <Pressable
            key={m}
            accessibilityRole="button"
            accessibilityLabel={tr('Start Focus · {length}', { length: durationLabel(m) })}
            onPress={() => void focus(m)}
            style={({ pressed }) => [styles.chip, { borderColor: c.glassBorder, opacity: pressed ? 0.6 : 1 }]}
          >
            <Text numberOfLines={1} style={[t.button, { fontSize: 15, color: c.textPrimary }]}>{durationLabel(m)}</Text>
          </Pressable>
        ))}
      </View>
      <View style={styles.row}>
        <View style={{ flex: 1 }}>
          <Text style={[t.heading, { lineHeight: 20, color: c.textPrimary }]}>{tr('Strict')}</Text>
          <Text style={[t.body, { fontSize: 14, lineHeight: 18, color: c.textSecondary }]}>{tr('Can’t be stopped early')}</Text>
        </View>
        <Toggle
          value={strict}
          label={tr('Strict')}
          onChange={(on) => {
            if (on && !requirePremium('strict')) return;
            setStrict(on);
          }}
        />
      </View>
    </GlassCard>
  );

  function dayLine() {
    if (needsUsage) return tr('Allow usage access to see your time');
    if (total === 0) return tr('{time} in your apps today', { time: durationLabel(usedTotal) });
    if (left === 0) return tr('Your time for today is up. Tomorrow you start again.');
    return tr('{left} left of your {total}', { left: durationLabel(left), total: durationLabel(total) });
  }

  return (
    <ScreenBackground>
      <View style={[styles.header, { paddingTop: insets.top + space.md }]}>
        <Logo height={28} />
        <View style={styles.headerRight}>
          {pill(status)}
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
      </View>
      <ScrollView contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + TAB_BAR_HEIGHT + space.lg }]}>
        <Text accessibilityRole="header" style={[t.title, { fontSize: 28, lineHeight: 33, color: c.textPrimary }]}>{greeting}</Text>
        {!now.ready ? null : counted.length === 0 ? (
          <>
            <Text style={[t.body, { color: c.textSecondary }]}>{tr('Which app takes your time? Choose it, and ScreenLimit does the rest.')}</Text>
            <PrimaryButton label={tr('Choose apps')} onPress={() => router.push('/settings/apps')} />
          </>
        ) : (
          <>
            <Pressable disabled={!needsUsage} accessibilityRole={needsUsage ? 'button' : 'text'} onPress={() => void PauseLoopNative.openUsageAccessSettings()} style={{ gap: 10, minHeight: needsUsage ? MIN_TOUCH : 0 }}>
              <Text style={[t.heading, { color: needsUsage || (total > 0 && left === 0) ? c.amber : c.textPrimary }]}>{dayLine()}</Text>
              {total > 0 && !needsUsage ? (
                <View style={styles.bar} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
                  <View style={{ height: '100%', borderRadius: 5, width: `${Math.min(100, (left / total) * 100)}%`, backgroundColor: c.accent }} />
                </View>
              ) : null}
            </Pressable>
            {status === 'off' && perms.checked ? (
              <GlassCard style={[styles.card, styles.focus, { borderColor: 'rgba(243,179,122,0.45)' }]}>
                <View style={styles.row}>
                  <Icon name="alert" size={22} color={c.amber} />
                  <Text style={[t.heading, { flex: 1, color: c.textPrimary }]}>{tr('Your apps don’t close right now')}</Text>
                </View>
                <PrimaryButton label={tr('Switch it on')} onPress={() => router.push('/health')} />
              </GlassCard>
            ) : null}
            {suggestion.shown && !locked ? <SuggestionCard now={now} shown={suggestion.shown} onAnswer={(yes) => void suggestion.answer(yes)} /> : headsUp.shown && !locked && status !== 'off' ? <HeadsUpCard onAnswer={(yes) => void headsUp.answer(yes)} /> : null}
            {needsUsage ? null : (
              <Pressable accessibilityRole="button" onPress={() => router.navigate('/week')}>
                <GlassCard style={[styles.card, styles.back]}>
                  <View style={{ flex: 1 }}>
                    <Text style={[t.label, { color: c.textSecondary }]}>{tr('Time back this week')}</Text>
                    {now.back && now.back.days > 0 && now.before > 0 ? (
                      <Text numberOfLines={1} style={[t.numeric, { fontSize: numberSize(durationLabel(now.back.totalMinutes), 34), lineHeight: 40, color: '#6EE7B7' }]}>
                        {durationLabel(now.back.totalMinutes)}
                      </Text>
                    ) : (
                      <Text style={[t.body, { fontSize: 15, color: c.textSecondary }]}>{tr('From tomorrow you see your time back here')}</Text>
                    )}
                  </View>
                  {series.length > 1 ? <Sparkline values={series} color="#34D399" width={100} height={40} fill /> : null}
                </GlassCard>
              </Pressable>
            )}
            {focusCard}
            {needsUsage ? null : where}
            <Pressable accessibilityRole="button" onPress={() => router.navigate('/blocks')} style={styles.next}>
              <Icon name={next ? 'moon' : 'plus'} size={18} color={c.textSecondary} />
              <Text style={[t.body, { flex: 1, fontSize: 15, color: c.textSecondary }]}>{next ?? tr('No block planned. Make one in Rules')}</Text>
            </Pressable>
          </>
        )}
      </ScrollView>
      <Toast say={toast} bottom={insets.bottom + TAB_BAR_HEIGHT + space.md} onGone={() => setToast(null)} />
    </ScreenBackground>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: space.lg, paddingBottom: space.sm },
  headerRight: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  gear: { width: MIN_TOUCH, height: MIN_TOUCH, borderRadius: MIN_TOUCH / 2, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  content: { paddingHorizontal: space.lg, gap: space.md },
  bar: { height: 9, borderRadius: 5, overflow: 'hidden', backgroundColor: 'rgba(255,255,255,0.12)' },
  card: { borderRadius: 22, paddingHorizontal: space.base, paddingVertical: space.md },
  back: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  focus: { gap: space.md },
  chips: { flexDirection: 'row', gap: space.sm },
  chip: { flex: 1, minHeight: MIN_TOUCH, borderRadius: 14, borderWidth: 1, backgroundColor: 'rgba(255,255,255,0.05)', alignItems: 'center', justifyContent: 'center' },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  whereHead: { flexDirection: 'row', alignItems: 'baseline', gap: space.sm },
  used: { minHeight: 46, flexDirection: 'row', alignItems: 'center', gap: space.md },
  next: { minHeight: MIN_TOUCH, flexDirection: 'row', alignItems: 'center', gap: space.sm, paddingHorizontal: space.xs },
});
