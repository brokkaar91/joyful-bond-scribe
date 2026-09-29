import React, { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';

import { AppIcon, GlassCard, Icon, LifeProjection, OnboardingStep } from '@/components';
import { categoryFor } from '@/data/apps';
import { appName } from '@/lib/appName';
import { formatDecimal, formatDuration } from '@/lib/format';
import { averageDaily, perPackageDaily } from '@/lib/usage';
import { PauseLoopNative } from '@/native/PauseLoopNative';
import * as systemUsage from '@/services/usage';
import { useAppIcons } from '@/store/icons';
import { usePermissions } from '@/store/permissions';
import { useSettings, type Baseline } from '@/store/settings';
import { space, useTheme } from '@/theme';
import { tr, trCount } from '@/i18n';

type Measured = Baseline & { top: { pkg: string; minutes: number }[] };

/**
 * O1 — Your screen time (v2). The first step: what the phone says, before
 * anything is asked of the user beyond usage access.
 *
 * Every number here is read from Android's own usage log on this phone, and
 * only after the user allowed usage access on the screen before. Without it the
 * screen asks for it (the only place in onboarding that does) and shows no
 * numbers at all — nothing is ever estimated.
 * This is also where the "before ScreenLimit" baseline is taken.
 */
export default function ScreenTime() {
  const { c, t } = useTheme();
  const perms = usePermissions();
  const labels = useAppIcons((s) => s.labels);
  const baseline = useSettings((s) => s.baseline);
  const setBaseline = useSettings((s) => s.setBaseline);
  // No age question: the projection counts from the age in Settings (24 by default).
  const age = useSettings((s) => s.age);

  const [measured, setMeasured] = useState<Measured | null>(null);
  const [loading, setLoading] = useState(false);

  useFocusEffect(
    useCallback(() => {
      void perms.refresh();
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []),
  );

  // Measure as soon as usage access is there (also after coming back from Settings).
  useEffect(() => {
    if (!perms.usageStats || measured) return;
    setLoading(true);
    void (async () => {
      // The 7 COMPLETE days before today; a half-finished today would drag
      // every average down.
      const days = await systemUsage.completeDays(7);
      const phone = averageDaily(days);
      const perApp = perPackageDaily(days);
      const top = Object.entries(perApp)
        .filter(([pkg]) => pkg !== 'android')
        .sort((a, b) => b[1] - a[1])
        .slice(0, 5)
        .map(([pkg, minutes]) => ({ pkg, minutes }));
      setMeasured({
        capturedAt: Date.now(),
        phoneDailyMinutes: phone.minutes,
        perAppDailyMinutes: perApp,
        daysMeasured: phone.days,
        top,
      });
      setLoading(false);
    })();
  }, [perms.usageStats, measured]);

  const daily = measured?.phoneDailyMinutes ?? 0;
  const hasData = !!measured && measured.daysMeasured > 0 && daily > 0;
  const maxTop = Math.max(1, ...(measured?.top.map((x) => x.minutes) ?? [1]));

  async function next() {
    if (measured && (!baseline || baseline.daysMeasured === 0)) {
      const { top: _top, ...b } = measured;
      await setBaseline(b);
    }
    router.push('/onboarding/apps');
  }

  if (!perms.usageStats) {
    return (
      <OnboardingStep
        step={1}
        title={tr('See your real screen time')}
        subtitle={tr('ScreenLimit reads Android’s own screen-time log on this phone. Nothing is estimated, and nothing leaves your phone.')}
        ctaLabel={tr('Allow usage access')}
        onContinue={() => void PauseLoopNative.openUsageAccessSettings()}
        skipLabel={tr('Not now — measure from today')}
        onSkip={() => void next()}
      >
        <GlassCard style={styles.card}>
          <View style={styles.row}>
            <Icon name="bars" size={22} color={c.link} />
            <Text style={[t.heading, { flex: 1, color: c.textPrimary }]}>{tr('What you get')}</Text>
          </View>
          {[
            tr('Your daily average, over the last 7 full days'),
            tr('Which apps take the most'),
            tr('What that adds up to by age 80'),
            tr('A backup, so blocks keep working if detection is ever switched off'),
          ].map(
            (line) => (
              <View key={line} style={styles.row}>
                <Icon name="check" size={16} color={c.accent} strokeWidth={2.4} />
                <Text style={[t.body, { flex: 1, fontSize: 15, color: c.textSecondary }]}>{line}</Text>
              </View>
            ),
          )}
        </GlassCard>
      </OnboardingStep>
    );
  }

  return (
    <OnboardingStep
      step={1}
      title={loading ? tr('Reading your phone…') : hasData ? tr('{time} a day', { time: formatDuration(daily) }) : tr('Nothing to measure yet')}
      subtitle={
        loading
          ? tr('From Android’s own screen-time log, on this phone.')
          : hasData
            ? trCount(
                measured!.daysMeasured,
                'Average of the last full day, read from Android’s own screen-time log on this phone.',
                'Average of the last {n} full days, read from Android’s own screen-time log on this phone.',
              )
            : tr('This phone has no screen-time history yet. ScreenLimit measures from today, so your numbers will be real ones.')
      }
      onContinue={() => void next()}
      ctaDisabled={loading}
      footnote={
        hasData
          ? tr('How we count: {hours} h a day × (80 − {age}) ÷ 16 waking hours, from age {age} (change it in Settings). Calls, maps and messages count too — not all screen time is wasted.', { hours: formatDecimal(daily / 60), age })
          : undefined
      }
    >
      {loading ? <ActivityIndicator color={c.accent} /> : null}

      {hasData ? (
        <>
          <Text style={[t.label, { color: c.link, marginTop: -space.sm }]}>{tr('Your phone, measured')}</Text>
          <GlassCard style={styles.card}>
            <Text style={[t.label, { color: c.textSecondary }]}>{tr('Where it goes')}</Text>
            {measured!.top.map(({ pkg, minutes }) => {
              const label = appName(pkg, labels[pkg]);
              const ai = categoryFor(pkg) === 'ai';
              return (
                <View
                  key={pkg}
                  accessible
                  accessibilityLabel={tr('{label}: {minutes} a day', { label, minutes: formatDuration(minutes) })}
                  style={styles.row}
                >
                  <AppIcon packageName={pkg} label={label} size={24} />
                  <Text numberOfLines={1} style={[t.bodyMedium, styles.appName, { color: c.textPrimary }]}>
                    {label}
                  </Text>
                  <View style={[styles.track, { backgroundColor: c.track }]}>
                    <View
                      style={[
                        styles.fill,
                        { width: `${Math.round((minutes / maxTop) * 100)}%`, backgroundColor: ai ? c.violet : c.glowSky },
                      ]}
                    />
                  </View>
                  <Text style={[t.caption, styles.minutes, { color: c.textSecondary }]}>{formatDuration(minutes)}</Text>
                </View>
              );
            })}
          </GlassCard>

          <LifeProjection dailyMinutes={daily} age={age} />
        </>
      ) : null}
    </OnboardingStep>
  );
}

const styles = StyleSheet.create({
  card: { gap: space.md, borderRadius: 24 },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  appName: { width: 96, fontSize: 14 },
  track: { flex: 1, height: 10, borderRadius: 5, overflow: 'hidden' },
  fill: { height: 10, borderRadius: 5 },
  minutes: { width: 56, textAlign: 'right' },
});
