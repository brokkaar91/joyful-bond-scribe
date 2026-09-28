import React, { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';

import { AppIcon, GlassCard, OnboardingStep, SelectPill, TextButton } from '@/components';
import { categoryFor, isNeverPaused, SCROLL_PACKAGES } from '@/data/apps';
import { upsertApp } from '@/db/repositories';
import { budgetOptions, suggestedBudget } from '@/lib/budget';
import { formatBudgetLabel, formatMinutes } from '@/lib/format';
import { averageDaily, perPackageDaily } from '@/lib/usage';
import { PauseLoopNative, type InstalledApp } from '@/native/PauseLoopNative';
import * as systemUsage from '@/services/usage';
import { useSettings, type Baseline } from '@/store/settings';
import { useUsage } from '@/store/usage';
import { FREE_LIMITS } from '@/lib/premium';
import { usePremium } from '@/store/premium';
import { radius, space, useTheme } from '@/theme';
import { tr, trCount } from '@/i18n';

type Candidate = InstalledApp & { dailyMinutes: number; selected: boolean };

/** Shown at first; the rest of the phone's apps are one tap away. */
const TOP = 8;
const OWN_PACKAGE = 'com.getscreenlimit.app';

/**
 * O2 — Apps & budget. AI apps are not in this list: they get Think first, on
 * the next step.
 *
 * The list comes from the launcher-intent <queries> block, with real icons and
 * the phone's own 7-day average. Top scrollers and AI apps are preselected, and
 * the budget suggestion is about 20 % below what they use now.
 */
export default function Apps() {
  const { c, t } = useTheme();
  const entitled = usePremium((st) => st.entitled);
  const setBudgetMin = useSettings((s) => s.setBudgetMin);
  const existingBaseline = useSettings((s) => s.baseline);
  const setBaseline = useSettings((s) => s.setBaseline);
  const saveBudget = useUsage((s) => s.saveBudget);
  const refresh = useUsage((s) => s.refresh);

  const [candidates, setCandidates] = useState<Candidate[]>([]);
  const [budget, setBudget] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);
  const [measured, setMeasured] = useState<Baseline | null>(null);
  const [showAll, setShowAll] = useState(false);

  useEffect(() => {
    void (async () => {
      // The 7 COMPLETE days before today, from Android's own usage log. A
      // half-finished today would drag every average down.
      const [installed, days] = await Promise.all([
        PauseLoopNative.getInstalledApps(),
        systemUsage.completeDays(7),
      ]);
      const perApp = perPackageDaily(days);
      const phone = averageDaily(days);
      setMeasured({
        capturedAt: Date.now(),
        phoneDailyMinutes: phone.minutes,
        perAppDailyMinutes: perApp,
        daysMeasured: phone.days,
      });

      const measuredAny = Object.keys(perApp).length > 0;
      // Every app on the phone that can pull someone in: not AI (next step),
      // not ScreenLimit, not the phone's own dialer, messages or maps.
      const rows: Candidate[] = installed
        .filter((a) => categoryFor(a.packageName) !== 'ai')
        .filter((a) => !isNeverPaused(a.packageName) && a.packageName !== OWN_PACKAGE)
        .map((app) => {
          const dailyMinutes = perApp[app.packageName] ?? 0;
          const known = app.packageName in SCROLL_PACKAGES;
          // With usage data: the known scrollers they really use, and any app
          // that takes an hour a day. Without it: the known scrollers.
          const selected = measuredAny ? (known && dailyMinutes > 0) || dailyMinutes >= 60 : known;
          return { ...app, dailyMinutes, selected };
        })
        .sort(
          (a, b) =>
            b.dailyMinutes - a.dailyMinutes ||
            Number(b.packageName in SCROLL_PACKAGES) - Number(a.packageName in SCROLL_PACKAGES) ||
            a.label.localeCompare(b.label),
        );

      // Nothing measured yet (a fresh phone, or usage access not granted):
      // fall back to the apps we know about so the screen is never empty.
      const fallback: Candidate[] =
        rows.length > 0
          ? rows
          : Object.entries(SCROLL_PACKAGES)
              .slice(0, 6)
              .map(([packageName, label]) => ({
                packageName,
                label,
                iconBase64: null,
                dailyMinutes: 0,
                selected: true,
              }));

      setCandidates(fallback);
      setLoading(false);
    })();
  }, []);

  const totalSelected = candidates
    .filter((a) => a.selected)
    .reduce((sum, a) => sum + a.dailyMinutes, 0);
  const suggestion = suggestedBudget(totalSelected);
  const options = budgetOptions(totalSelected);
  const chosen = budget ?? suggestion;

  function toggle(packageName: string) {
    setCandidates((prev) =>
      prev.map((a) => (a.packageName === packageName ? { ...a, selected: !a.selected } : a)),
    );
  }

  async function save() {
    // Only what the user chose, plus the known scrollers they left off: every
    // other app on the phone stays under "More apps on your phone" in Settings
    // rather than filling the list with the calculator and the camera.
    for (const a of candidates.filter((c) => c.selected || c.packageName in SCROLL_PACKAGES)) {
      await upsertApp({
        package: a.packageName,
        label: a.label,
        category: 'scroll',
        selected: a.selected,
      });
    }
    // The baseline is "before ScreenLimit". It is kept once measured; it is only
    // replaced if the first attempt had nothing to measure (usage access was
    // not granted yet), so a later return to this screen cannot move it.
    if (measured && (!existingBaseline || existingBaseline.daysMeasured === 0)) {
      await setBaseline(measured);
    }
    await setBudgetMin(chosen);
    await saveBudget(chosen);
    await refresh();
    router.push('/onboarding/ai');
  }

  const maxMinutes = Math.max(1, ...candidates.map((a) => a.dailyMinutes));
  // The top of the list, plus anything already chosen; the rest behind "Show all".
  const visible = showAll ? candidates : candidates.filter((a, i) => i < TOP || a.selected);
  const hidden = candidates.length - visible.length;

  return (
    <OnboardingStep
      step={2}
      title={tr('What pulls you in?')}
      subtitle={
        loading
          ? tr('Reading your own screen-time data…')
          : measured && measured.daysMeasured > 0
            ? trCount(
                measured.daysMeasured,
                'Your daily average per app over the last full day, measured by your phone. Pick what to block.',
                'Your daily average per app over the last {n} full days, measured by your phone. Pick what to block.',
              )
            : tr('No screen-time history yet. Grant usage access, or pick your apps and measure first.')
      }
      onContinue={() => void save()}
      ctaDisabled={loading}
    >
      {visible.map((a) => (
        <Pressable
          key={a.packageName}
          accessibilityRole="checkbox"
          accessibilityState={{ checked: a.selected }}
          accessibilityLabel={tr('{label}, {dailyMinutes} a day', { label: a.label, dailyMinutes: formatMinutes(a.dailyMinutes) })}
          onPress={() => toggle(a.packageName)}
        >
          <GlassCard
            style={[
              styles.app,
              { borderColor: a.selected ? c.accent : c.glassBorder },
            ]}
          >
            <View style={styles.appRow}>
              <AppIcon packageName={a.packageName} label={a.label} size={40} />
              <View style={styles.appText}>
                <Text style={[t.bodyMedium, { color: c.textPrimary }]}>{a.label}</Text>
                <View style={[styles.bar, { backgroundColor: c.track }]}>
                  <View
                    style={[
                      styles.barFill,
                      {
                        backgroundColor: c.gradientFrom,
                        width: `${Math.round((a.dailyMinutes / maxMinutes) * 100)}%`,
                      },
                    ]}
                  />
                </View>
              </View>
              <Text style={[t.caption, { color: c.textSecondary }]}>
                {a.dailyMinutes > 0 ? formatMinutes(a.dailyMinutes) : '—'}
              </Text>
            </View>
          </GlassCard>
        </Pressable>
      ))}

      {hidden > 0 ? (
        <TextButton label={trCount(hidden, 'Show {n} more app', 'Show {n} more apps')} onPress={() => setShowAll(true)} />
      ) : null}

      <GlassCard style={styles.budget}>
        <Text style={[t.label, { color: c.textMuted }]}>
          {tr('Daily budget · currently {totalSelected}', { totalSelected: formatMinutes(totalSelected) })}
        </Text>
        <View style={styles.pills}>
          {options.map((m) => (
            <SelectPill
              key={m}
              label={formatBudgetLabel(m)}
              {...(m === suggestion ? { tag: tr('suggested') } : {})}
              selected={chosen === m}
              onPress={() => setBudget(m)}
            />
          ))}
          <SelectPill
            label={tr('Measure first')}
            tag={tr('1 week')}
            selected={chosen === 0}
            onPress={() => setBudget(0)}
          />
        </View>
        <Text style={[t.caption, { color: c.textSecondary }]}>
          {tr('Suggested: about 20% less than now. Change it anytime.')}
        </Text>
      </GlassCard>
      {!entitled && candidates.filter((x) => x.selected).length > FREE_LIMITS.scrollApps ? (
        <Text style={[t.caption, { color: c.textSecondary }]}>
          {tr('The free version pauses your {apps} most-used apps. The 7-day challenge, next, lets you try all of them.', { apps: FREE_LIMITS.scrollApps })}
        </Text>
      ) : null}
    </OnboardingStep>
  );
}

const styles = StyleSheet.create({
  app: { paddingVertical: space.md, paddingHorizontal: space.base, borderRadius: radius.lg },
  appRow: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  appText: { flex: 1, gap: space.sm },
  bar: { height: 6, borderRadius: 3, overflow: 'hidden' },
  barFill: { height: 6, borderRadius: 3 },
  budget: { gap: space.md },
  pills: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
});
