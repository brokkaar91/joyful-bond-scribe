import React, { useCallback, useState } from 'react';
import { ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { GlassCard, Hero, ListRow, MoreInYourWeek, PrimaryButton, Reveal, ScreenBackground, TAB_BAR_HEIGHT, ThingTile, UsageAccessNotice, useNeedsUsageAccess, useOnShow } from '@/components';
import { getDb } from '@/db';
import MonthCard from '@/deal/MonthCard';
import WeekQuestionCard from '@/deal/WeekQuestionCard';
import { GameHeader } from '@/game/parts';
import { usePlay } from '@/game/usePlay';
import { tr } from '@/i18n';
import { insightsDays, lastCompleteDays } from '@/lib/day';
import { minutesOver, stopsOn } from '@/lib/deal';
import { formatDuration, formatHour, formatMinutes, sizeToFit } from '@/lib/format';
import { resistRate } from '@/lib/insights';
import { averageDaily, fullDaysSince, sumPackages, timeBack, type DayUsage } from '@/lib/usage';
import { dayInitials, formatWeekRange } from '@/lib/week';
import { keyStart } from '@/lib/weekStory';
import * as systemUsage from '@/services/usage';
import { useCounted } from '@/simple/useCounted';
import { useDeal } from '@/store/deal';
import { usePremium } from '@/store/premium';
import { useSettings } from '@/store/settings';
import { useUsage } from '@/store/usage';
import { space, useTheme } from '@/theme';
import type { Tone } from '@/theme/colors';
import { Turtle, type ThingName } from '@/turtle';

type Row = { ts: number; package: string; outcome: string | null; alternative: string | null };

const CHART_H = 150;

/** "20% less": which way is good needs no thinking about. */
function against(now: number, before: number): string {
  const pct = Math.round(((now - before) / before) * 100);
  return pct === 0 ? tr('The same') : pct < 0 ? tr('{n}% less', { n: -pct }) : tr('{n}% more', { n: pct });
}

/**
 * The week (docs/TURTLE.md): the time that came back, day by day, and the month in
 * shields. Real numbers only: Android's own log, against what these apps took in
 * the week before. The report has everything else.
 */
export default function Week() {
  const { c, t } = useTheme();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const needsUsage = useNeedsUsageAccess();
  const play = usePlay();
  const usage = useUsage();
  const settings = useSettings();
  const chosen = useCounted();
  const entitled = usePremium((s) => s.entitled);
  const { saved, apps, log } = useDeal();
  const [rows, setRows] = useState<Row[]>([]);
  /** The last fourteen full days from Android's log, oldest first. */
  const [fourteen, setFourteen] = useState<DayUsage[]>([]);

  // Read again every time the screen comes into view: a tab stays mounted, and
  // the numbers from this morning are not the ones of tonight.
  useOnShow(
    useCallback(() => {
      const first = lastCompleteDays(7)[0];
      if (!first) return;
      void useUsage.getState().show().catch(() => undefined);
      void systemUsage.completeDays(14).then(setFourteen).catch(() => undefined);
      void getDb().getAllAsync<Row>('SELECT ts, package, outcome, alternative FROM pauses WHERE day_key >= ?', [first.key]).then(setRows).catch(() => undefined);
    }, []),
  );

  const recent = fourteen.slice(-7);
  const frame = (children: React.ReactNode) => (
    <ScreenBackground>
      <ScrollView contentContainerStyle={[styles.content, { paddingTop: insets.top + space.sm, paddingBottom: insets.bottom + TAB_BAR_HEIGHT + space.xl }]}>
        <GameHeader play={play} />
        <View>
          <Text accessibilityRole="header" style={[t.display, { color: c.textPrimary }]}>{tr('Your week')}</Text>
          {recent[0] ? <Text style={[t.body, { fontSize: 15, lineHeight: 21, color: c.textSecondary }]}>{formatWeekRange(new Date(keyStart(recent[0].key)))}</Text> : null}
        </View>
        {children}
      </ScrollView>
    </ScreenBackground>
  );
  if (needsUsage) return frame(<UsageAccessNotice what={tr('your week')} />);
  // Everything here is about the chosen apps: without any, one clear next step.
  if (usage.apps.length > 0 && chosen.size === 0) {
    return frame(
      <GlassCard style={{ gap: space.md, alignItems: 'center' }}>
        <Turtle pose="hello" height={130} move="hop" />
        <Text style={[t.title, { textAlign: 'center', color: c.textPrimary }]}>{tr('No apps chosen yet')}</Text>
        <Text style={[t.body, { textAlign: 'center', color: c.textSecondary }]}>{tr('Choose the apps that pull you in, and your week shows up here.')}</Text>
        <PrimaryButton label={tr('Choose apps')} onPress={() => router.push('/settings/apps')} style={{ alignSelf: 'stretch' }} />
      </GlassCard>,
    );
  }

  // "Before": what the chosen apps took a day in the week before.
  const before = settings.baseline ? [...chosen].reduce((sum, p) => sum + (settings.baseline?.perAppDailyMinutes[p] ?? 0), 0) : 0;
  // Only full days with the app can win time back; the ones before it are the comparison.
  const ours = new Set(fullDaysSince(recent, settings.startedAt).filter((d) => d.total > 0).map((d) => d.key));
  const initials = dayInitials(recent.map((d) => d.key));
  const days = recent.map((d, i) => ({ key: d.key, initial: initials[i] ?? '', minutes: sumPackages(d, chosen), ours: ours.has(d.key) }));
  const back = timeBack(before, recent.filter((d) => ours.has(d.key)), chosen);
  const now = averageDaily(recent, chosen);
  const earlier = averageDaily(fourteen.slice(0, 7), chosen);

  // One week for the whole screen: the days in its title.
  const shown = insightsDays(ours.size > 0);
  const inWeek = rows.filter((r) => r.ts < shown[shown.length - 1]!.end.getTime());
  const resist = resistRate(inWeek);
  const hours = Array.from({ length: 24 }, (_, h) => inWeek.filter((r) => new Date(r.ts).getHours() === h).length);
  const most = Math.max(...hours);
  const hardest = most >= 3 ? hours.indexOf(most) : null;
  const agreed = saved ? minutesOver(log, saved, apps, shown.map((d) => d.key)) : null;
  const won = before > 0 && back.days > 0;
  const big = won ? formatDuration(back.totalMinutes) : before > 0 ? tr('Almost') : formatDuration(days.reduce((sum, d) => sum + d.minutes, 0));

  const facts: { thing: ThingName; tone: Tone; title: string; value: string }[] = [
    { thing: 'footsteps', tone: 'mint', title: tr('Times you walked away'), value: String(resist.resisted + stopsOn(log, shown.map((d) => d.key))) },
    ...(hardest === null ? [] : [{ thing: 'clock' as const, tone: 'gold' as const, title: tr('Hardest hour'), value: tr('{from} – {to}', { from: formatHour(hardest), to: formatHour((hardest + 1) % 24) }) }]),
    ...(agreed && agreed.agreed !== null && agreed.days > 0 ? [{ thing: 'deal' as const, tone: 'gold' as const, title: tr('Used of your agreement'), value: tr('{used} of {agreed}', { used: formatMinutes(agreed.used), agreed: formatMinutes(agreed.agreed) }) }] : []),
    ...(earlier.days >= 4 && earlier.minutes > 0 ? [{ thing: 'week' as const, tone: 'sky' as const, title: tr('In your apps, against the week before'), value: against(now.minutes, earlier.minutes) }] : []),
  ];

  return frame(
    <>
      <Hero tone="gold" art={<Turtle pose={won ? 'trophy' : 'read'} height={width < 350 ? 112 : 138} move="idle" style={{ marginBottom: -6 }} />}>
        <Text numberOfLines={1} adjustsFontSizeToFit style={[t.numeric, { fontSize: sizeToFit(big, 46, width - 2 * space.lg - 44 - (width < 350 ? 108 : 132)), lineHeight: 52, color: c.textPrimary }]}>{big}</Text>
        <Text style={[t.bodyMedium, { fontSize: 16, lineHeight: 21, color: c.textPrimary }]}>{won ? tr('Time back') : before > 0 ? tr('Your time back shows up tomorrow') : tr('In your apps this week')}</Text>
        {won ? <Text style={[t.caption, { color: c.textSecondary }]}>{tr('Before, it was {before} a day', { before: formatMinutes(before) })}</Text> : null}
      </Hero>

      {/* On the first day there is nothing to draw yet. */}
      {days.length > 0 && (before === 0 || ours.size > 0) ? <Days days={days} before={before} /> : null}

      <GlassCard padded={false} style={{ paddingHorizontal: space.md, paddingVertical: 2 }}>
        {facts.map((f, i) => (
          <View key={f.title} accessible style={[styles.fact, i > 0 && { borderTopWidth: 2, borderTopColor: c.hairline }]}>
            <ThingTile name={f.thing} tone={f.tone} size={40} />
            <Text style={[t.bodyMedium, { flex: 1, fontSize: 15, lineHeight: 20, color: c.textPrimary }]}>{f.title}</Text>
            <Text style={[t.button, { fontSize: 17, lineHeight: 23, color: c.textPrimary }]}>{f.value}</Text>
          </View>
        ))}
      </GlassCard>
      <PrimaryButton label={tr('View report')} onPress={() => router.push('/week-story')} />

      <WeekQuestionCard />
      <MonthCard />

      <GlassCard padded={false} style={{ paddingHorizontal: space.base }}>
        <ListRow first icon="bars" title={tr('Today in numbers')} detail={tr('Where your time went, hour by hour')} onPress={() => router.push('/day')} />
        <ListRow icon="clock" title={tr('All your time back')} detail={tr('Since the first day')} onPress={() => router.push('/settings/time-back')} />
        {won ? <ListRow icon="star" title={tr('Worth it?')} detail={tr('What it brings you, in time and money')} onPress={() => router.push('/value')} /> : null}
      </GlassCard>
      {!entitled && usage.apps.some((x) => x.selected && !chosen.has(x.package)) ? <MoreInYourWeek text={tr('This is the week of your free app. With Premium you see all your apps together.')} /> : null}
      <Text style={[t.caption, { textAlign: 'center', color: c.textMuted }]}>{tr('Measured on this phone, from Android’s own screen-time log. Nothing leaves it.')}</Text>
    </>,
  );
}

/** What came back each day, the best one in lime. Without a "before" it is what was used. */
function Days({ days, before }: { days: { key: string; initial: string; minutes: number; ours: boolean }[]; before: number }) {
  const { c, t } = useTheme();
  const value = (d: { minutes: number; ours: boolean }) => (before > 0 ? (d.ours ? Math.max(0, before - d.minutes) : 0) : d.minutes);
  const top = Math.max(1, ...days.map(value));
  const best = before > 0 && days.some((d) => value(d) > 0) ? days.findIndex((d) => value(d) === top) : -1;
  return (
    <View
      accessible
      accessibilityLabel={`${before > 0 ? tr('Time back per day') : tr('Used per day')}. ${days.map((d) => `${d.initial}: ${before > 0 && !d.ours ? tr('not measured') : formatMinutes(value(d))}`).join(', ')}`}
      style={{ gap: 6 }}
    >
      <View style={[styles.chart, { height: CHART_H + 24 }]}>
        {days.map((d, i) => {
          const high = Math.max(10, (value(d) / top) * CHART_H);
          const on = i === best;
          const none = before > 0 && !d.ours;
          return (
            <View key={d.key} style={styles.column}>
              {on ? <Text allowFontScaling={false} numberOfLines={1} style={[t.button, styles.best, { fontSize: 13, lineHeight: 18, color: c.textPrimary }]}>{formatMinutes(value(d))}</Text> : null}
              <Reveal play kind="growY" delay={150 + i * 70} style={[styles.bar, { height: none ? 10 : high, backgroundColor: none ? c.track : on ? c.lime : '#48D3BC', borderColor: none ? 'transparent' : on ? c.limeEdge : 'transparent' }]}>
                {none ? null : <View style={styles.light} />}
              </Reveal>
            </View>
          );
        })}
      </View>
      <View style={styles.chart}>
        {days.map((d) => <Text key={d.key} style={[t.button, styles.column, { fontSize: 14, lineHeight: 19, textAlign: 'center', color: c.textSecondary }]}>{d.initial}</Text>)}
      </View>
      <Text style={[t.caption, { textAlign: 'center', color: c.textSecondary }]}>{before > 0 ? tr('Time back per day') : tr('Used per day')}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: space.lg, gap: space.md },
  chart: { flexDirection: 'row', alignItems: 'flex-end', gap: 8 },
  column: { flex: 1, alignItems: 'center' },
  bar: { alignSelf: 'stretch', borderRadius: 14, borderWidth: 0, overflow: 'hidden', alignItems: 'center' },
  light: { width: '50%', height: 5, marginTop: 6, borderRadius: 3, backgroundColor: 'rgba(255,255,255,0.35)' },
  best: { width: 64, textAlign: 'center', marginBottom: 2 },
  fact: { minHeight: 58, flexDirection: 'row', alignItems: 'center', gap: space.md, paddingVertical: 8 },
});
