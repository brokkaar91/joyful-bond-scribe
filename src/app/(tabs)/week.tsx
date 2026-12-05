import React, { useEffect, useState } from 'react';
import { FEATURES } from '@/config/features';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import {
  DoomscrollCard,
  GlassButton,
  GlassCard,
  Icon,
  PrimaryButton,
  ScreenBackground,
  TAB_BAR_HEIGHT,
  UsageAccessNotice,
  useNeedsUsageAccess,
  HelpButton,
} from '@/components';
import { categoryFor } from '@/data/apps';
import { getDb } from '@/db';
import { lastDays, startOfWeek } from '@/lib/day';
import { formatDelta, formatDuration } from '@/lib/format';
import { daysUnder, resistRate, savedByDay, thinkFirstRate, tipFor } from '@/lib/insights';
import { averageDaily, sumPackages } from '@/lib/usage';
import { bandLabel, BANDS, buildHeatmap, busiestBand, dayInitials, formatWeekRange } from '@/lib/week';
import { formatYears, yearsWonBack } from '@/lib/years';
import * as systemUsage from '@/services/usage';
import { useSettings } from '@/store/settings';
import { useUsage } from '@/store/usage';
import { requirePremium } from '@/store/premium';
import { space, useTheme } from '@/theme';
import { tr, trCount } from '@/i18n';

type Row = { ts: number; package: string; outcome: string | null; alternative: string | null };
type Day = { key: string; initial: string; minutes: number };

/** Sequential sky ramp for the heatmap: more tries, brighter. */
const RAMP = ['rgba(255,255,255,0.05)', '#075985', '#0284C7', '#38BDF8', '#BAE6FD'];

const CHART_H = 140;

/**
 * A5 — Your week (v2). The week's story from real numbers only: Android's
 * usage log for minutes, measured against the "before" baseline, and
 * ScreenLimit's own records for urges and Think first.
 */
export default function Week() {
  const needsUsage = useNeedsUsageAccess();
  const { c, t } = useTheme();
  const insets = useSafeAreaInsets();
  const usage = useUsage();
  const settings = useSettings();

  const [rows, setRows] = useState<Row[]>([]);
  const [days, setDays] = useState<Day[]>([]);
  const [previousAvg, setPreviousAvg] = useState(0);

  useFocusEffect(
    React.useCallback(() => {
      void usage.refresh();
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []),
  );

  useEffect(() => {
    void (async () => {
      const first = lastDays(7)[0];
      if (!first) return;
      setRows(
        await getDb().getAllAsync<Row>(
          'SELECT ts, package, outcome, alternative FROM pauses WHERE day_key >= ?',
          [first.key],
        ),
      );

      // Like with like: two full weeks of complete days from Android's log.
      const fourteen = await systemUsage.completeDays(14);
      const chosen = new Set(useUsage.getState().apps.filter((a) => a.selected).map((a) => a.package));
      const recent = fourteen.slice(7);
      const initials = dayInitials(recent.map((d) => d.key));
      setDays(recent.map((d, i) => ({ key: d.key, initial: initials[i] ?? '', minutes: sumPackages(d, chosen) })));
      setPreviousAvg(averageDaily(fourteen.slice(0, 7), chosen).minutes);
    })();
  }, []);

  if (needsUsage) {
    return (
      <ScreenBackground>
        <ScrollView contentContainerStyle={[styles.content, { paddingTop: insets.top + space.lg }]}>
          <Text style={[t.title, { fontSize: 30, lineHeight: 34, color: c.textPrimary }]}>{tr('Your week')}</Text>
          <UsageAccessNotice what={tr('your week')} />
        </ScrollView>
      </ScreenBackground>
    );
  }

  // "Before" = the chosen apps' daily average in the 7 days before install.
  const chosen = usage.apps.filter((a) => a.selected).map((a) => a.package);
  const before = settings.baseline
    ? chosen.reduce((sum, p) => sum + (settings.baseline?.perAppDailyMinutes[p] ?? 0), 0)
    : 0;
  const minutes = days.map((d) => d.minutes);
  const saved = savedByDay(minutes, before);
  const savedTotal = saved.reduce((a, b) => a + b, 0);
  const weekTotal = minutes.reduce((a, b) => a + b, 0);
  const currentAvg = days.length ? Math.round(weekTotal / days.length) : 0;
  const under = daysUnder(minutes, before);
  const years = savedTotal > 0 ? yearsWonBack(savedTotal / 7 / 60, settings.age) : 0;

  const resist = resistRate(rows);
  const think = thinkFirstRate(rows, (p) => categoryFor(p) === 'ai');
  const heat = buildHeatmap(rows);
  const busiest = busiestBand(heat.cells);
  const tip = tipFor(busiest?.band ?? null);
  const initials = dayInitials(heat.days);

  const max = Math.max(1, before, ...minutes);
  const hasBefore = before > 0;

  return (
    <ScreenBackground>
      <ScrollView
        contentContainerStyle={[
          styles.content,
          { paddingTop: insets.top + space.lg, paddingBottom: insets.bottom + TAB_BAR_HEIGHT + space.xl },
        ]}
      >
        <View style={styles.titleRow}>
          <View style={{ flex: 1, gap: 2 }}>
            <Text style={[t.caption, { fontWeight: '600', color: c.textSecondary }]}>
              {formatWeekRange(startOfWeek(new Date()))}
            </Text>
            <Text accessibilityRole="header" style={[t.title, { fontSize: 30, lineHeight: 34, color: c.textPrimary }]}>
              {tr('Your week')}
            </Text>
          </View>
          <HelpButton spot="insights" />
        </View>

        <GlassCard style={styles.hero}>
          <Text style={[t.label, { color: c.textSecondary }]}>{hasBefore ? tr('Time back this week') : tr('In your chosen apps')}</Text>
          <Text style={[t.display, { fontSize: 44, lineHeight: 48, color: hasBefore ? c.accent : c.textPrimary }]}>
            {formatDuration(hasBefore ? savedTotal : weekTotal)}
          </Text>
          <Text style={[t.body, { fontSize: 15, lineHeight: 22, color: c.textSecondary }]}>
            {hasBefore
              ? trCount(days.length, 'Against your {before} a day before ScreenLimit, over the last full day.', 'Against your {before} a day before ScreenLimit, over the last {n} full days.', { before: formatDuration(before) })
              : trCount(days.length, 'Over the last full day, measured on this phone.', 'Over the last {n} full days, measured on this phone.')}
          </Text>
          <View style={styles.pills}>
            {previousAvg > 0 ? (
              <View style={[styles.pill, { backgroundColor: c.glass, borderColor: c.glassBorder }]}>
                <Icon name="wave" size={14} color={c.link} />
                <Text style={[t.caption, { fontWeight: '700', color: c.textPrimary }]}>
                  {tr('{currentAvg} a day vs the week before', { currentAvg: formatDelta(currentAvg, previousAvg) })}
                </Text>
              </View>
            ) : null}
            {years > 0 ? (
              <View style={[styles.pill, { backgroundColor: c.accentTint, borderColor: c.accentBorder }]}>
                <Text style={[t.caption, { fontWeight: '700', color: c.accent }]}>
                  {tr('≈ {years} years back by 80 at this pace', { years: formatYears(years) })}
                </Text>
              </View>
            ) : null}
          </View>
        </GlassCard>

        {hasBefore && savedTotal > 0 ? (
          <Pressable
            accessibilityRole="button"
            onPress={() => router.push('/value')}
            style={({ pressed }) => [styles.worth, { borderColor: c.accentBorder, backgroundColor: c.glass, opacity: pressed ? 0.85 : 1 }]}
          >
            <Icon name="star" size={22} color={c.accent} />
            <View style={{ flex: 1, gap: 2 }}>
              <Text style={[t.heading, { color: c.textPrimary }]}>{tr('Worth it?')}</Text>
              <Text style={[t.caption, { color: c.textSecondary }]}>{tr('See what ScreenLimit brings you, in five ways')}</Text>
            </View>
            <Icon name="chev" size={16} color={c.textMuted} />
          </Pressable>
        ) : null}

        {days.length > 0 ? (
          <GlassCard style={styles.card}>
            <Text style={[t.heading, { color: c.textPrimary }]}>
              {hasBefore ? (under === days.length ? tr('Every day under your “before”') : trCount(days.length, '{under} of {n} day under your “before”', '{under} of {n} days under your “before”', { under })) : tr('Day by day')}
            </Text>
            <View
              accessible
              accessibilityLabel={days.map((d) => `${d.initial}: ${formatDuration(d.minutes)}`).join(', ')}
              style={[styles.chart, { height: CHART_H }]}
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
                        backgroundColor: !hasBefore || d.minutes < before ? c.accent : c.amber,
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
              {resist.total === 0 ? tr('No block screens yet') : trCount(resist.total, '{resisted} of {n} time you didn’t open it', '{resisted} of {n} times you didn’t open it', { resisted: resist.resisted })}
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
          <Text style={[t.caption, { color: c.textSecondary }]}>{tr('Times you tried to open a blocked app.')}</Text>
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
              {trCount(busiest.count, 'Strongest {band}: {n} try this week.', 'Strongest {band}: {n} tries this week.', {
                band: bandLabel(busiest.band).toLowerCase(),
              })}
            </Text>
          ) : null}
        </GlassCard>

        <DoomscrollCard />

        {tip ? (
          <GlassCard style={[styles.card, { backgroundColor: c.accentTint, borderColor: c.accentBorder }]}>
            <View style={styles.tipHead}>
              <Icon name="bulb" size={20} color={c.accent} />
              <Text style={[t.label, { color: c.accent }]}>{tr('Try this next week')}</Text>
            </View>
            <Text style={[t.body, { fontSize: 15, lineHeight: 22, color: c.textPrimary }]}>{tip.text}</Text>
            <Pressable accessibilityRole="button" onPress={() => router.push('/blocks')} style={styles.tipBtn}>
              <Text style={[t.button, { color: c.link }]}>{tip.action}</Text>
              <Icon name="chev" size={16} color={c.link} />
            </Pressable>
          </GlassCard>
        ) : null}

        <PrimaryButton
          label={tr('Play your week')}
          onPress={() => requirePremium('report') && router.push('/week-story')}
        />
        <GlassButton
          label={tr('Open your weekly report')}
          onPress={() => requirePremium('report') && router.push('/settings/weekly-report')}
        />
        <GlassButton
          label={tr('See all your time back')}
          onPress={() => requirePremium('timeBack') && router.push('/settings/time-back')}
        />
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
  pill: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 10, paddingVertical: 6, borderRadius: 12, borderWidth: 1 },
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
