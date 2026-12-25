import React, { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { GlassCard, Segmented, SettingsScreen, UsageAccessNotice, useNeedsUsageAccess } from '@/components';
import { formatDuration } from '@/lib/format';
import { averageDaily, timeBack } from '@/lib/usage';
import { formatYears, yearsAtPace } from '@/lib/years';
import * as systemUsage from '@/services/usage';
import { useCounted } from '@/simple/useCounted';
import { useSettings } from '@/store/settings';
import { useUsage } from '@/store/usage';
import { space, useTheme } from '@/theme';
import { tr, trCount } from '@/i18n';

type Period = 'week' | 'month' | 'all';

const PERIOD_DAYS: Record<Period, number> = { week: 7, month: 30, all: 90 };

/**
 * A6 — Time back.
 *
 * Measured against the baseline taken from Android's own log during onboarding:
 * the chosen apps' daily average in the 7 full days BEFORE ScreenLimit. Each full
 * day since install counts how far those apps stayed under it. Nothing here is
 * estimated, and without a full day since install the screen says so.
 */
export default function TimeBack() {
  const needsUsage = useNeedsUsageAccess();
  const { c, t } = useTheme();
  const settings = useSettings();
  const apps = useUsage((s) => s.apps);
  const [period, setPeriod] = useState<Period>('week');
  const [result, setResult] = useState<{
    total: number;
    perDay: number;
    days: number;
    current: number;
  } | null>(null);

  const chosen = useCounted();
  const baseline = settings.baseline;
  const baselineDaily = baseline
    ? [...chosen].reduce((sum, pkg) => sum + (baseline.perAppDailyMinutes[pkg] ?? 0), 0)
    : 0;

  useEffect(() => {
    void systemUsage.daysSince(settings.startedAt, PERIOD_DAYS[period]).then((days) => {
      const back = timeBack(baselineDaily, days, chosen);
      setResult({
        total: back.totalMinutes,
        perDay: back.perDayMinutes,
        days: back.days,
        current: averageDaily(days, chosen).minutes,
      });
    });
    // `chosen` is derived from `apps`, which is in the dependency list.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [period, settings.startedAt, baselineDaily, apps]);

  const years = result ? yearsAtPace(result.perDay, settings.age, result.days) : null;

  if (needsUsage) {
    return (
      <SettingsScreen backLabel={tr('Today')} title={tr('Time back')}>
        <UsageAccessNotice what={tr('the time you won back')} />
      </SettingsScreen>
    );
  }

  return (
    <SettingsScreen
      backLabel={tr('Today')}
      title={tr('Time back')}
      subtitle={tr('The apps you chose, compared with the week before you started.')}
    >
      <Segmented
        options={[
          { value: 'week' as Period, label: tr('Week') },
          { value: 'month' as Period, label: tr('Month') },
          { value: 'all' as Period, label: tr('Since start') },
        ]}
        value={period}
        onChange={setPeriod}
      />

      {!baseline || baseline.daysMeasured === 0 ? (
        <GlassCard style={styles.card}>
          <Text style={[t.heading, { color: c.textPrimary }]}>{tr('No “before” to compare with')}</Text>
          <Text style={[t.body, { color: c.textSecondary }]}>
            {tr('When you set up ScreenLimit there was no screen-time history on this phone to measure, so there is no honest baseline. Grant usage access and your chosen apps will be compared from here on.')}
          </Text>
        </GlassCard>
      ) : !result || result.days === 0 ? (
        <GlassCard style={styles.card}>
          <Text style={[t.heading, { color: c.textPrimary }]}>{tr('Measuring your first full day')}</Text>
          <Text style={[t.body, { color: c.textSecondary }]}>
            {tr('Before ScreenLimit, the apps you chose took {baselineDaily} a day. From tomorrow, this page shows how far under that you stay.', { baselineDaily: formatDuration(baselineDaily) })}
          </Text>
        </GlassCard>
      ) : (
        <>
          <GlassCard style={styles.hero}>
            <Text style={[t.display, { color: c.textPrimary }]}>{formatDuration(result.total)}</Text>
            <Text style={[t.body, { color: c.textSecondary }]}>
              {result.total > 0
                ? trCount(
                    result.days,
                    'back over {n} full day — about {perDay} minutes a day',
                    'back over {n} full days — about {perDay} minutes a day',
                    { perDay: result.perDay },
                  )
                : trCount(result.days, 'level with your “before” over {n} full day', 'level with your “before” over {n} full days')}
            </Text>
          </GlassCard>

          {years !== null ? (
            <GlassCard style={styles.card}>
              <Text style={[t.label, { color: c.textMuted }]}>{tr('At this pace')}</Text>
              <Text style={[t.display, { color: c.textPrimary }]}>{tr('{years} years', { years: formatYears(years) })}</Text>
              <Text style={[t.caption, { color: c.textSecondary }]}>
                {tr('of waking life back by age 80')}
              </Text>
            </GlassCard>
          ) : null}

          <GlassCard style={styles.card}>
            <Text style={[t.label, { color: c.textMuted }]}>{tr('Before and now')}</Text>
            <View style={styles.row}>
              <Text style={[t.bodyMedium, { color: c.textSecondary }]}>{tr('Before ScreenLimit')}</Text>
              <Text style={[t.bodyMedium, { color: c.textPrimary }]}>
                {tr('{time} a day', { time: formatDuration(baselineDaily) })}
              </Text>
            </View>
            <View style={styles.row}>
              <Text style={[t.bodyMedium, { color: c.textSecondary }]}>{tr('Now')}</Text>
              <Text style={[t.bodyMedium, { color: c.accent }]}>
                {tr('{time} a day', { time: formatDuration(result.current) })}
              </Text>
            </View>
          </GlassCard>
        </>
      )}

      <Text style={[t.caption, { color: c.textMuted }]}>
        {tr('Measured by your phone for the apps you chose; a day above your “before” counts as zero, not as a loss. The projection assumes 16 waking hours a day and your age range. Nothing is sent anywhere.')}
      </Text>
    </SettingsScreen>
  );
}

const styles = StyleSheet.create({
  hero: { gap: space.xs },
  card: { gap: space.sm },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
});
