import React, { useCallback, useState } from 'react';
import { FEATURES } from '@/config/features';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import {
  FactCard,
  GlassButton,
  GlassCard,
  Icon,
  MoreInYourWeek,
  PrimaryButton,
  ScreenBackground,
  TAB_BAR_HEIGHT,
  UsageAccessNotice,
  useNeedsUsageAccess,
  useOnShow,
} from '@/components';
import { categoryFor } from '@/data/apps';
import { FACTS } from '@/data/facts';
import { getDb } from '@/db';
import { insightsDays, lastCompleteDays } from '@/lib/day';
import { factOfTheDay } from '@/lib/facts';
import { formatDelta, formatDuration } from '@/lib/format';
import { daysUnder, resistRate, thinkFirstRate, tipFor } from '@/lib/insights';
import { averageDaily, fullDaysSince, sumPackages, timeBack, type DayUsage } from '@/lib/usage';
import { bandLabel, BANDS, buildHeatmap, busiestBand, dayInitials, formatWeekRange } from '@/lib/week';
import { keyStart } from '@/lib/weekStory';
import { formatYears, yearsAtPace } from '@/lib/years';
import * as systemUsage from '@/services/usage';
import { useSettings } from '@/store/settings';
import { useUsage } from '@/store/usage';
import DealWeekCard from '@/deal/DealWeekCard';
import MonthCard from '@/deal/MonthCard';
import WeekQuestionCard from '@/deal/WeekQuestionCard';
import { useCounted } from '@/simple/useCounted';
import { usePremium } from '@/store/premium';
import { space, useTheme } from '@/theme';
import { tr, trCount } from '@/i18n';

type Row = { ts: number; package: string; outcome: string | null; alternative: string | null };

/** Sequential sky ramp for the heatmap: more tries, brighter. */
const RAMP = ['rgba(255,255,255,0.05)', '#075985', '#0284C7', '#38BDF8', '#BAE6FD'];

const CHART_H = 140;

/** Facts about AI only where Think first is part of the app. */
const DAILY_FACTS = FACTS.filter((f) => FEATURES.ai || f.theme !== 'ai');

/**
 * A5 — Your week (v2). The week's story from real numbers only: Android's
 * usage log for minutes, measured against the "before" baseline, and
 * ScreenLimit's own records for urges and Think first. Whole for everyone:
 * about the free app without Premium, about all apps with it (Geoff, 2026-12-25).
 */
export default function Week() {
  const needsUsage = useNeedsUsageAccess();
  const { c, t } = useTheme();
  const insets = useSafeAreaInsets();
  const usage = useUsage();
  const settings = useSettings();
  const chosen = useCounted();
  const entitled = usePremium((s) => s.entitled);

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
      void getDb()
        .getAllAsync<Row>('SELECT ts, package, outcome, alternative FROM pauses WHERE day_key >= ?', [first.key])
        .then(setRows)
        .catch(() => undefined);
    }, []),
  );

  if (needsUsage) {
    return (
      <ScreenBackground>
        <ScrollView style={{ marginTop: insets.top }} contentContainerStyle={[styles.content, { paddingTop: space.lg }]}>
          <Text style={[t.title, { fontSize: 30, lineHeight: 34, color: c.textPrimary }]}>{tr('Your week')}</Text>
          <UsageAccessNotice what={tr('your week')} />
        </ScrollView>
      </ScreenBackground>
    );
  }

  // "Before" = the chosen apps' daily average in the 7 days before install.
  const before = settings.baseline
    ? [...chosen].reduce((sum, p) => sum + (settings.baseline?.perAppDailyMinutes[p] ?? 0), 0)
    : 0;
  const recent = fourteen.slice(-7);
  // Only full days with ScreenLimit can win time back; the ones before it are the comparison.
  const ours = new Set(fullDaysSince(recent, settings.startedAt).filter((d) => d.total > 0).map((d) => d.key));
  const initialOf = dayInitials(recent.map((d) => d.key));
  const days = recent.map((d, i) => ({ key: d.key, initial: initialOf[i] ?? '', minutes: sumPackages(d, chosen), ours: ours.has(d.key) }));
  const back = timeBack(before, recent.filter((d) => ours.has(d.key)), chosen);
  const now = averageDaily(recent, chosen);
  const earlier = averageDaily(fourteen.slice(0, 7), chosen);
  const under = daysUnder(days.filter((d) => d.ours).map((d) => d.minutes), before);
  const years = yearsAtPace(back.perDayMinutes, settings.age, back.days);

  // Everything here is about the chosen apps: without any, one clear next step.
  if (usage.apps.length > 0 && chosen.size === 0) {
    return (
      <ScreenBackground>
        <ScrollView style={{ marginTop: insets.top }} contentContainerStyle={[styles.content, { paddingTop: space.lg }]}>
          <Text accessibilityRole="header" style={[t.title, { fontSize: 30, lineHeight: 34, color: c.textPrimary }]}>{tr('Your week')}</Text>
          <GlassCard style={styles.card}>
            <Text style={[t.heading, { color: c.textPrimary }]}>{tr('No apps chosen yet')}</Text>
            <Text style={[t.body, { fontSize: 15, lineHeight: 22, color: c.textSecondary }]}>
              {tr('Choose the apps that pull you in, and your week shows up here.')}
            </Text>
            <PrimaryButton label={tr('Choose apps')} onPress={() => router.push('/settings/apps')} />
          </GlassCard>
        </ScrollView>
      </ScreenBackground>
    );
  }

  // One week for the whole screen: the days in its title.
  const shown = insightsDays(ours.size > 0);
  const lastShown = shown[shown.length - 1]!;
  const inWeek = rows.filter((r) => r.ts < lastShown.end.getTime());
  const resist = resistRate(inWeek);
  const think = thinkFirstRate(inWeek, (p) => categoryFor(p) === 'ai');
  const heat = buildHeatmap(inWeek, 7, lastShown.start);
  const busiest = busiestBand(heat.cells);
  const tip = tipFor(busiest?.band ?? null);
  const initials = dayInitials(heat.days);

  const max = Math.max(1, before, ...days.map((d) => d.minutes));
  const fact = factOfTheDay(DAILY_FACTS, new Date());
  const hasBefore = before > 0;

  return (
    <ScreenBackground>
      <ScrollView
        style={{ marginTop: insets.top }}
        contentContainerStyle={[
          styles.content,
          { paddingTop: space.lg, paddingBottom: insets.bottom + TAB_BAR_HEIGHT + space.xl },
        ]}
      >
        <View style={styles.titleRow}>
          <View style={{ flex: 1, gap: 2 }}>
            <Text style={[t.caption, { fontWeight: '600', color: c.textSecondary }]}>
              {recent[0] ? formatWeekRange(new Date(keyStart(recent[0].key))) : ' '}
            </Text>
            <Text accessibilityRole="header" style={[t.title, { fontSize: 30, lineHeight: 34, color: c.textPrimary }]}>
              {tr('Your week')}
            </Text>
          </View>
        </View>

        <GlassCard style={styles.hero}>
          <Text style={[t.label, { color: c.textSecondary }]}>{hasBefore ? tr('Time back this week') : tr('In your chosen apps')}</Text>
          <Text style={[t.display, { fontSize: 44, lineHeight: 48, color: hasBefore ? c.accent : c.textPrimary }]}>
            {hasBefore && back.days === 0 ? '—' : formatDuration(hasBefore ? back.totalMinutes : days.reduce((sum, d) => sum + d.minutes, 0))}
          </Text>
          <Text style={[t.body, { fontSize: 15, lineHeight: 22, color: c.textSecondary }]}>
            {(hasBefore ? back.days : now.days) === 0
              ? tr('Time back shows up here after your first full day.')
              : hasBefore
              ? trCount(back.days, 'Against your {before} a day before ScreenLimit, over the last full day.', 'Against your {before} a day before ScreenLimit, over the last {n} full days.', { before: formatDuration(before) })
              : trCount(now.days, 'Over the last full day, measured on this phone.', 'Over the last {n} full days, measured on this phone.')}
          </Text>
          <View style={styles.pills}>
            {earlier.days >= 4 && earlier.minutes > 0 ? (
              <View style={[styles.pill, { backgroundColor: c.glass, borderColor: c.glassBorder }]}>
                <Icon name="wave" size={14} color={c.link} />
                <Text style={[t.caption, { flexShrink: 1, fontWeight: '700', color: c.textPrimary }]}>
                  {tr('{currentAvg} a day vs the week before', { currentAvg: formatDelta(now.minutes, earlier.minutes) })}
                </Text>
              </View>
            ) : null}
            {years !== null ? (
              <View style={[styles.pill, { backgroundColor: c.accentTint, borderColor: c.accentBorder }]}>
                <Text style={[t.caption, { flexShrink: 1, fontWeight: '700', color: c.accent }]}>
                  {tr('≈ {years} years back by 80 at this pace', { years: formatYears(years) })}
                </Text>
              </View>
            ) : null}
          </View>
        </GlassCard>

        <WeekQuestionCard />
        <MonthCard />

        <Pressable
          accessibilityRole="button"
          onPress={() => router.push('/day')}
          style={({ pressed }) => [styles.worth, { borderColor: c.glassBorder, backgroundColor: c.glass, opacity: pressed ? 0.85 : 1 }]}
        >
          <Icon name="bars" size={22} color={c.link} />
          <View style={{ flex: 1, gap: 2 }}>
            <Text style={[t.heading, { color: c.textPrimary }]}>{tr('Today in numbers')}</Text>
            <Text style={[t.caption, { color: c.textSecondary }]}>{tr('Where your time went, and how often you opened your apps')}</Text>
          </View>
          <Icon name="chev" size={16} color={c.textMuted} />
        </Pressable>

        <DealWeekCard days={shown.map((d) => d.key)} />

        {hasBefore && back.totalMinutes > 0 ? (
          <Pressable
            accessibilityRole="button"
            onPress={() => router.push('/value')}
            style={({ pressed }) => [styles.worth, { borderColor: c.accentBorder, backgroundColor: c.glass, opacity: pressed ? 0.85 : 1 }]}
          >
            <Icon name="star" size={22} color={c.accent} />
            <View style={{ flex: 1, gap: 2 }}>
              <Text style={[t.heading, { color: c.textPrimary }]}>{tr('Worth it?')}</Text>
              <Text style={[t.caption, { color: c.textSecondary }]}>{tr('What ScreenLimit brings you, in time and money')}</Text>
            </View>
            <Icon name="chev" size={16} color={c.textMuted} />
          </Pressable>
        ) : null}

        {days.length > 0 ? (
          <GlassCard style={styles.card}>
            <Text style={[t.heading, { color: c.textPrimary }]}>
              {!hasBefore || back.days === 0
                ? tr('Day by day')
                : under === back.days
                  ? tr('Every day under your “before”')
                  : trCount(back.days, '{under} of {n} day under your “before”', '{under} of {n} days under your “before”', { under })}
            </Text>
            <View
              accessible
              accessibilityLabel={days.map((d) => `${d.initial}: ${formatDuration(d.minutes)}`).join(', ')}
              // Room for "Before" above its line, or it runs through the title.
              style={[styles.chart, { height: CHART_H, marginTop: hasBefore ? 16 : 0 }]}
            >
              {hasBefore ? (
                <View style={[styles.beforeLine, { bottom: (before / max) * CHART_H, borderColor: c.textSecondary }]}>
                  <Text style={[t.caption, styles.beforeText, { color: c.textSecondary }]}>{tr('Before · {before}', { before: formatDuration(before) })}</Text>
                </View>
              ) : null}
              {days.map((d) => (
                <View key={d.key} style={styles.barCol}>
                  <View
                    style={[
                      styles.barFill,
                      {
                        height: Math.max(4, (d.minutes / max) * CHART_H),
                        // Days before ScreenLimit are only there to compare with.
                        backgroundColor: hasBefore && !d.ours ? c.glassBorder : !hasBefore || d.minutes < before ? c.accent : c.amber,
                      },
                    ]}
                  />
                </View>
              ))}
            </View>
            <View style={styles.dayRow} importantForAccessibility="no-hide-descendants">
              {days.map((d) => (
                <Text key={d.key} style={[t.caption, styles.dayLabel, { color: c.textSecondary }]}>{d.initial}</Text>
              ))}
            </View>
          </GlassCard>
        ) : null}

        <View style={styles.tiles}>
          <GlassCard style={styles.tile}>
            <Text style={[t.caption, { fontWeight: '600', color: c.textSecondary }]}>{tr('Urges resisted')}</Text>
            <Text style={[t.numeric, { color: c.textPrimary }]}>{resist.total === 0 ? '—' : tr('{pct}%', { pct: resist.pct })}</Text>
            <Text style={[t.caption, { color: c.textSecondary }]}>
              {resist.total === 0 ? tr('Your shield has not come up yet') : trCount(resist.total, '{resisted} of {n} time you didn’t open it', '{resisted} of {n} times you didn’t open it', { resisted: resist.resisted })}
            </Text>
          </GlassCard>
          {FEATURES.ai ? (
          <GlassCard style={[styles.tile, { backgroundColor: c.violetTint, borderColor: c.violetBorder }]}>
            <Text style={[t.caption, { fontWeight: '600', color: c.violetText }]}>{tr('Think first')}</Text>
            <Text style={[t.numeric, { color: c.textPrimary }]}>{think.total === 0 ? '—' : tr('{thought}/{total}', { thought: think.thought, total: think.total })}</Text>
            <Text style={[t.caption, { color: c.violetText }]}>
              {think.total === 0 ? tr('No AI opens this week') : tr('times you tried it yourself first')}
            </Text>
          </GlassCard>
          ) : null}
        </View>

        <GlassCard style={styles.card}>
          <Text style={[t.heading, { color: c.textPrimary }]}>{tr('When the pull is strongest')}</Text>
          <Text style={[t.caption, { color: c.textSecondary }]}>{tr('Every time you opened one of your apps this week.')}</Text>
          <View style={styles.heatRow}>
            <View style={styles.bandLabel} />
            {initials.map((d, i) => (
              <Text key={`${d}-${i}`} style={[t.caption, styles.heatCol, { color: c.textSecondary }]}>{d}</Text>
            ))}
          </View>
          {BANDS.map((band) => (
            <View key={band} style={styles.heatRow}>
              <Text style={[t.caption, styles.bandLabel, { color: c.textSecondary }]}>{bandLabel(band)}</Text>
              {heat.days.map((day) => {
                const count = heat.cells.find((x) => x.day === day && x.band === band)?.count ?? 0;
                const level = heat.max === 0 || count === 0 ? 0 : Math.min(4, Math.ceil((count / heat.max) * 4));
                return (
                  <View
                    key={`${day}-${band}`}
                    accessible
                    accessibilityLabel={trCount(count, '{band}: {n} try', '{band}: {n} tries', { band: bandLabel(band) })}
                    style={[styles.heatCell, { backgroundColor: RAMP[level] }]}
                  />
                );
              })}
            </View>
          ))}
          {busiest ? (
            <Text style={[t.body, { fontSize: 15, color: c.textPrimary }]}>
              {trCount(busiest.count, 'Most often: {band}, {n} time this week.', 'Most often: {band}, {n} times this week.', {
                band: bandLabel(busiest.band).toLowerCase(),
              })}
            </Text>
          ) : null}
        </GlassCard>

        {tip ? (
          <GlassCard style={[styles.card, { backgroundColor: c.accentTint, borderColor: c.accentBorder }]}>
            <View style={styles.tipHead}>
              <Icon name="bulb" size={20} color={c.accent} />
              <Text style={[t.label, { color: c.accent }]}>{tr('Try this next week')}</Text>
            </View>
            <Text style={[t.body, { fontSize: 15, lineHeight: 22, color: c.textPrimary }]}>{tip.text}</Text>
            <Pressable accessibilityRole="button" onPress={() => router.push(tip.from === null ? '/today' : { pathname: '/plan', params: { from: String(tip.from) } })} style={styles.tipBtn}>
              <Text style={[t.button, { color: c.link }]}>{tip.action}</Text>
              <Icon name="chev" size={16} color={c.link} />
            </Pressable>
          </GlassCard>
        ) : null}

        <PrimaryButton
          label={tr('Open your week report')}
          onPress={() => router.push('/week-story')}
        />
        <GlassButton
          label={tr('See all your time back')}
          onPress={() => router.push('/settings/time-back')}
        />
        {!entitled && usage.apps.some((x) => x.selected && !chosen.has(x.package)) ? (
          <MoreInYourWeek text={tr('This is the week of your free app. With Premium you see all your apps together.')} />
        ) : null}
        {/* Here there is time to read it; the pause is for breathing (Geoff, 2026-12-24). */}
        {fact ? (
          <Pressable accessibilityRole="button" accessibilityHint={tr('All facts, with their sources')} onPress={() => router.push('/settings/library')}>
            <FactCard fact={fact} />
          </Pressable>
        ) : null}
        <Text style={[t.caption, { color: c.textMuted }]}>
          {tr('Measured on this phone from Android’s screen-time log and ScreenLimit’s own counts. “Before” is your daily average in the 7 days before you started. Nothing leaves your phone.')}
        </Text>
      </ScrollView>
    </ScreenBackground>
  );
}

const styles = StyleSheet.create({
  worth: { flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: 64, padding: space.md, borderRadius: 20, borderWidth: 1 },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  content: { paddingHorizontal: space.lg, gap: space.base },
  hero: { gap: space.sm, borderRadius: 28 },
  pills: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  pill: { maxWidth: '100%', flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 10, paddingVertical: 6, borderRadius: 12, borderWidth: 1 },
  card: { gap: space.md, borderRadius: 24 },
  chart: { flexDirection: 'row', alignItems: 'flex-end', gap: 8 },
  barCol: { flex: 1, height: '100%', justifyContent: 'flex-end' },
  barFill: { borderRadius: 6 },
  beforeLine: { position: 'absolute', left: 0, right: 0, borderTopWidth: 1.5, borderStyle: 'dashed' },
  beforeText: { position: 'absolute', right: 0, top: -18, fontSize: 11 },
  dayRow: { flexDirection: 'row', gap: 8 },
  dayLabel: { flex: 1, textAlign: 'center' },
  tiles: { flexDirection: 'row', gap: 10 },
  tile: { flex: 1, gap: 4, borderRadius: 22 },
  heatRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  bandLabel: { width: 76 },
  heatCol: { flex: 1, textAlign: 'center' },
  heatCell: { flex: 1, height: 22, borderRadius: 6 },
  tipHead: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  tipBtn: { minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: 4 },
});
