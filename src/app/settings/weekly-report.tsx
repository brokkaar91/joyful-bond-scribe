import React, { useEffect, useState } from 'react';
import { Share, StyleSheet, Text } from 'react-native';
import { router } from 'expo-router';

import {
  Chip,
  FactCard,
  GlassButton,
  GlassCard,
  PrimaryButton,
  SettingsScreen,
  UsageAccessNotice,
  NewsletterCard,
  useNeedsUsageAccess,
} from '@/components';
import { FEATURES } from '@/config/features';
import { FACTS } from '@/data/facts';
import { getDb } from '@/db';
import {
  getBudget,
  listApps,
  loadLabArms,
  loadWeeklyReport,
  needCounts,
  saveWeeklyReport,
} from '@/db/repositories';
import { dayKey, startOfWeek } from '@/lib/day';
import { pickFact } from '@/lib/facts';
import { shareUrl } from '@/lib/feedback';
import { buildWeeklyReport, shareableSummary, type WeeklyReport } from '@/lib/report';
import { sumPackages, type DayUsage } from '@/lib/usage';
import { formatWeekRange, weekKey } from '@/lib/week';
import * as systemUsage from '@/services/usage';
import { requirePremium } from '@/store/premium';
import { useSettings, type Baseline } from '@/store/settings';
import { space, useTheme } from '@/theme';
import { language, tr, trCount } from '@/i18n';

/** A7 — the weekly report. A long, honest scroll. */
export default function WeeklyReportScreen() {
  const needsUsage = useNeedsUsageAccess();
  const { c, t } = useTheme();
  const settings = useSettings();
  const [report, setReport] = useState<WeeklyReport | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    void (async () => {
      const key = weekKey(new Date());
      const cached = await loadWeeklyReport<WeeklyReport>(key);
      if (cached && (cached.language ?? 'en') === language()) {
        setReport(cached);
        setLoading(false);
        return;
      }
      const built = await buildFromDatabase(key, settings.age, settings.baseline);
      setReport(built);
      await saveWeeklyReport(key, built);
      setLoading(false);
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function share() {
    if (!report) return;
    const summary = shareableSummary(report);
    // Totals only: never the apps or the answers.
    void Share.share({ message: `${summary.headline}\n${summary.lines.join('\n')}\n${shareUrl()}` });
  }

  const fact = pickFact(FACTS, [], new Date());

  return (
    <SettingsScreen
      backLabel={tr('Week')}
      title={tr('Your weekly report')}
      subtitle={formatWeekRange(startOfWeek(new Date()))}
    >
      {needsUsage ? (
        <UsageAccessNotice what={tr('your weekly report')} />
      ) : loading ? (
        <Text style={[t.body, { color: c.textSecondary }]}>{tr('Reading your week…')}</Text>
      ) : report ? (
        <>
          <GlassCard style={styles.hero}>
            <Text style={[t.label, { color: c.textMuted }]}>{tr('Your weekly report')}</Text>
            <Text style={[t.display, { color: c.textPrimary }]}>{report.headline}</Text>
            <Text style={[t.caption, { color: c.textSecondary }]}>
              {trCount(report.daysWithData, 'Built from {n} day of data on this phone.', 'Built from {n} days of data on this phone.')}
            </Text>
          </GlassCard>
          <PrimaryButton label={tr('Play your week')} onPress={() => requirePremium('report') && router.push('/week-story')} />

          {report.sections.map((section, i) => (
            <GlassCard key={section.id} style={styles.card}>
              <Text style={[t.label, { color: c.textMuted }]}>
                {i + 1} · {section.title.toUpperCase()}
              </Text>
              {section.insufficientData ? (
                <>
                  <Text style={[t.body, { color: c.textSecondary }]}>
                    {section.detail ?? tr('Not enough data yet.')}
                  </Text>
                  <Chip label={tr('Not enough data yet')} tone="neutral" />
                </>
              ) : (
                <>
                  <Text style={[t.numeric, { color: c.textPrimary }]}>{section.headline}</Text>
                  {section.detail ? (
                    <Text style={[t.caption, { color: c.textSecondary }]}>{section.detail}</Text>
                  ) : null}
                </>
              )}
            </GlassCard>
          ))}

          <GlassCard style={styles.card}>
            <Text style={[t.label, { color: c.textMuted }]}>{tr('Next week')}</Text>
            <Text style={[t.body, { color: c.textPrimary }]}>{report.suggestion}</Text>
          </GlassCard>

          {fact ? <FactCard fact={fact} /> : null}

          <PrimaryButton label={tr('Share my week')} onPress={share} />
          <Text style={[t.caption, styles.centered, { color: c.textMuted }]}>
            {tr('The shared card shows totals only. Never your apps or answers.')}
          </Text>
          <NewsletterCard source="app-report" />
          <GlassButton
            label={tr('Rebuild this report')}
            onPress={() => {
              void (async () => {
                setLoading(true);
                const key = weekKey(new Date());
                const built = await buildFromDatabase(key, settings.age, settings.baseline);
                await saveWeeklyReport(key, built);
                setReport(built);
                setLoading(false);
              })();
            }}
          />
        </>
      ) : (
        <Text style={[t.body, { color: c.textSecondary }]}>
          {tr('Nothing to report yet. Come back after a few days of use.')}
        </Text>
      )}
    </SettingsScreen>
  );
}

/**
 * Gather the week and hand it to the pure report builder.
 *
 * Screen time comes from Android's own log, over complete days, and is counted
 * for the apps the user CHOSE — the same apps the budget applies to. Comparing
 * whole-phone time against a chosen-apps budget made "days under budget" wrong.
 */
async function buildFromDatabase(
  key: string,
  age: number,
  baseline: Baseline | null,
): Promise<WeeklyReport> {
  const db = getDb();
  const [twoWeeks, apps] = await Promise.all([systemUsage.completeDays(14), listApps()]);
  const chosen = new Set(apps.filter((a) => a.selected).map((a) => a.package));
  const previous = onlyChosen(twoWeeks.slice(0, 7), chosen);
  const thisWeek = onlyChosen(twoWeeks.slice(7), chosen);

  const firstDay = thisWeek[0]?.key ?? key;
  // The same seven complete days the screen time covers, so today is left out.
  const today = dayKey(new Date());
  const prevFirstDay = previous[0]?.key ?? key;

  // Only answered pauses count, as on Insights (src/lib/insights.ts): a block
  // screen offers no choice and a pause left without an answer says nothing.
  const pauses = await db.getFirstAsync<{ total: number; letGo: number }>(
    `SELECT COUNT(*) AS total,
            SUM(CASE WHEN outcome IN ('let-go','alternative') THEN 1 ELSE 0 END) AS letGo
       FROM pauses WHERE day_key >= ? AND day_key < ? AND outcome IS NOT NULL AND outcome != 'blocked'`,
    [firstDay, today],
  );
  const prevPauses = await db.getFirstAsync<{ total: number; letGo: number }>(
    `SELECT COUNT(*) AS total,
            SUM(CASE WHEN outcome IN ('let-go','alternative') THEN 1 ELSE 0 END) AS letGo
       FROM pauses WHERE day_key >= ? AND day_key < ? AND outcome IS NOT NULL AND outcome != 'blocked'`,
    [prevFirstDay, firstDay],
  );

  const ai = await db.getFirstAsync<{ total: number; thoughtFirst: number; solved: number }>(
    `SELECT COUNT(*) AS total,
            SUM(CASE WHEN alternative = 'thought-first' THEN 1 ELSE 0 END) AS thoughtFirst,
            SUM(CASE WHEN alternative = 'thought-first' AND outcome = 'let-go' THEN 1 ELSE 0 END) AS solved
       FROM pauses p
       JOIN apps a ON a.package = p.package
      WHERE a.category = 'ai' AND p.day_key >= ? AND p.day_key < ? AND p.outcome IS NOT NULL AND p.outcome != 'blocked'`,
    [firstDay, today],
  );

  // "Time back" is measured against the week BEFORE ScreenLimit, for the same
  // chosen apps — never against an estimate.
  const firstWeekDailyAverage = baseline
    ? [...chosen].reduce((sum, pkg) => sum + (baseline.perAppDailyMinutes[pkg] ?? 0), 0)
    : 0;

  return buildWeeklyReport({
    weekStart: key,
    dailyMinutes: thisWeek.map((d) => d.total),
    previousWeekDailyMinutes: previous.map((d) => d.total),
    // Whether the phone was used at all, so a day without the chosen apps
    // counts as a perfect day instead of a missing one.
    phoneUsed: twoWeeks.slice(7).map((d) => d.total > 0),
    previousPhoneUsed: twoWeeks.slice(0, 7).map((d) => d.total > 0),
    perPackage: mergePackages(thisWeek),
    previousPerPackage: mergePackages(previous),
    labels: Object.fromEntries(apps.map((a) => [a.package, a.label])),
    budgetMin: await getBudget(),
    pauses: { total: pauses?.total ?? 0, letGo: pauses?.letGo ?? 0 },
    previousPauses: { total: prevPauses?.total ?? 0, letGo: prevPauses?.letGo ?? 0 },
    needs: await needCounts(firstDay),
    aiMoments: {
      total: ai?.total ?? 0,
      thoughtFirst: ai?.thoughtFirst ?? 0,
      solvedAlone: ai?.solved ?? 0,
    },
    labArms: FEATURES.lab ? await loadLabArms() : [],
    age,
    firstWeekDailyAverage,
    include: { ai: FEATURES.ai, lab: FEATURES.lab },
  });
}

/** Keep only the chosen apps, with each day's total recomputed from them. */
function onlyChosen(days: DayUsage[], chosen: ReadonlySet<string>): DayUsage[] {
  return days.map((d) => {
    const perPackage: Record<string, number> = {};
    for (const pkg of chosen) {
      if (d.perPackage[pkg]) perPackage[pkg] = d.perPackage[pkg]!;
    }
    return { key: d.key, perPackage, total: sumPackages(d, chosen) };
  });
}

function mergePackages(days: { perPackage: Record<string, number> }[]): Record<string, number> {
  const out: Record<string, number> = {};
  for (const day of days) {
    for (const [pkg, min] of Object.entries(day.perPackage)) {
      out[pkg] = (out[pkg] ?? 0) + min;
    }
  }
  return out;
}

const styles = StyleSheet.create({
  hero: { gap: space.sm },
  card: { gap: space.sm },
  centered: { textAlign: 'center' },
});
