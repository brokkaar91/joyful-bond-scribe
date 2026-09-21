import React, { useEffect, useState } from 'react';
import { Alert, StyleSheet, Text } from 'react-native';

import {
  Chip,
  FactCard,
  GlassButton,
  GlassCard,
  PrimaryButton,
  SettingsScreen,
} from '@/components';
import { FACTS } from '@/data/facts';
import { getDb } from '@/db';
import {
  getBudget,
  loadLabArms,
  loadWeeklyReport,
  needCounts,
  saveWeeklyReport,
  usageForLastDays,
} from '@/db/repositories';
import { startOfWeek } from '@/lib/day';
import { pickFact } from '@/lib/facts';
import { buildWeeklyReport, shareableSummary, type WeeklyReport } from '@/lib/report';
import { formatWeekRange, weekKey } from '@/lib/week';
import { useSettings } from '@/store/settings';
import { space, useTheme } from '@/theme';

/** A7 — the weekly report. A long, honest scroll. */
export default function WeeklyReportScreen() {
  const { c, t } = useTheme();
  const settings = useSettings();
  const [report, setReport] = useState<WeeklyReport | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    void (async () => {
      const key = weekKey(new Date());
      const cached = await loadWeeklyReport<WeeklyReport>(key);
      if (cached) {
        setReport(cached);
        setLoading(false);
        return;
      }
      const built = await buildFromDatabase(key, settings.age);
      setReport(built);
      await saveWeeklyReport(key, built);
      setLoading(false);
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function share() {
    if (!report) return;
    const summary = shareableSummary(report);
    Alert.alert(
      summary.headline,
      `${summary.lines.join('\n')}\n\nTotals only. Never your apps or your answers.`,
    );
  }

  const fact = pickFact(FACTS, [], new Date());

  return (
    <SettingsScreen
      backLabel="Week"
      title="Your weekly report"
      subtitle={formatWeekRange(startOfWeek(new Date()))}
    >
      {loading ? (
        <Text style={[t.body, { color: c.textSecondary }]}>Reading your week…</Text>
      ) : report ? (
        <>
          <GlassCard style={styles.hero}>
            <Text style={[t.label, { color: c.textMuted }]}>Your weekly report</Text>
            <Text style={[t.display, { color: c.textPrimary }]}>{report.headline}</Text>
            <Text style={[t.caption, { color: c.textSecondary }]}>
              Built from {report.daysWithData} {report.daysWithData === 1 ? 'day' : 'days'} of data
              on this phone.
            </Text>
          </GlassCard>

          {report.sections.map((section, i) => (
            <GlassCard key={section.id} style={styles.card}>
              <Text style={[t.label, { color: c.textMuted }]}>
                {i + 1} · {section.title.toUpperCase()}
              </Text>
              {section.insufficientData ? (
                <>
                  <Text style={[t.body, { color: c.textSecondary }]}>
                    {section.detail ?? 'Not enough data yet.'}
                  </Text>
                  <Chip label="Not enough data yet" tone="neutral" />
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
            <Text style={[t.label, { color: c.textMuted }]}>Next week</Text>
            <Text style={[t.body, { color: c.textPrimary }]}>{report.suggestion}</Text>
          </GlassCard>

          {fact ? <FactCard fact={fact} /> : null}

          <PrimaryButton label="Share my week" onPress={share} />
          <Text style={[t.caption, styles.centered, { color: c.textMuted }]}>
            The shared card shows totals only. Never your apps or answers.
          </Text>
          <GlassButton
            label="Rebuild this report"
            onPress={() => {
              void (async () => {
                setLoading(true);
                const key = weekKey(new Date());
                const built = await buildFromDatabase(key, settings.age);
                await saveWeeklyReport(key, built);
                setReport(built);
                setLoading(false);
              })();
            }}
          />
        </>
      ) : (
        <Text style={[t.body, { color: c.textSecondary }]}>
          Nothing to report yet. Come back after a few days of use.
        </Text>
      )}
    </SettingsScreen>
  );
}

/** Gather the week's rows and hand them to the pure report builder. */
async function buildFromDatabase(key: string, age: number): Promise<WeeklyReport> {
  const db = getDb();
  const thisWeek = await usageForLastDays(7);
  const twoWeeks = await usageForLastDays(14);
  const previous = twoWeeks.slice(0, 7);

  const firstDay = thisWeek[0]?.key ?? key;
  const prevFirstDay = previous[0]?.key ?? key;

  const pauses = await db.getFirstAsync<{ total: number; letGo: number }>(
    `SELECT COUNT(*) AS total,
            SUM(CASE WHEN outcome IN ('let-go','alternative') THEN 1 ELSE 0 END) AS letGo
       FROM pauses WHERE day_key >= ?`,
    [firstDay],
  );
  const prevPauses = await db.getFirstAsync<{ total: number; letGo: number }>(
    `SELECT COUNT(*) AS total,
            SUM(CASE WHEN outcome IN ('let-go','alternative') THEN 1 ELSE 0 END) AS letGo
       FROM pauses WHERE day_key >= ? AND day_key < ?`,
    [prevFirstDay, firstDay],
  );

  const ai = await db.getFirstAsync<{ total: number; thoughtFirst: number; solved: number }>(
    `SELECT COUNT(*) AS total,
            SUM(CASE WHEN alternative = 'thought-first' THEN 1 ELSE 0 END) AS thoughtFirst,
            SUM(CASE WHEN alternative = 'thought-first' AND outcome = 'let-go' THEN 1 ELSE 0 END) AS solved
       FROM pauses p
       JOIN apps a ON a.package = p.package
      WHERE a.category = 'ai' AND p.day_key >= ?`,
    [firstDay],
  );

  // The very first week on record is the baseline for "time back".
  const firstWeek = await db.getFirstAsync<{ first: string | null }>(
    'SELECT MIN(day_key) AS first FROM usage_events',
  );
  let firstWeekDailyAverage = 0;
  if (firstWeek?.first) {
    const row = await db.getFirstAsync<{ ms: number; days: number }>(
      `SELECT SUM(COALESCE(end, start) - start) AS ms, COUNT(DISTINCT day_key) AS days
         FROM usage_events WHERE day_key >= ? AND day_key < date(?, '+7 days')`,
      [firstWeek.first, firstWeek.first],
    );
    if (row && row.days > 0) {
      firstWeekDailyAverage = Math.round(row.ms / 60_000 / row.days);
    }
  }

  return buildWeeklyReport({
    weekStart: key,
    dailyMinutes: thisWeek.map((d) => d.total),
    previousWeekDailyMinutes: previous.map((d) => d.total),
    perPackage: mergePackages(thisWeek),
    previousPerPackage: mergePackages(previous),
    budgetMin: await getBudget(),
    pauses: { total: pauses?.total ?? 0, letGo: pauses?.letGo ?? 0 },
    previousPauses: { total: prevPauses?.total ?? 0, letGo: prevPauses?.letGo ?? 0 },
    needs: await needCounts(firstDay),
    aiMoments: {
      total: ai?.total ?? 0,
      thoughtFirst: ai?.thoughtFirst ?? 0,
      solvedAlone: ai?.solved ?? 0,
    },
    labArms: await loadLabArms(),
    age,
    firstWeekDailyAverage,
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
