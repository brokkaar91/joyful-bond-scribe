import React, { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';

import { DayRing, GlassCard, OnboardingStep, TimeWheels } from '@/components';
import { saveDeepPauseSchedule } from '@/db/repositories';
import { timeBackFromTimers, timersFor, timersTotal } from '@/lib/appTimers';
import { SCHEDULE_TEMPLATES, daysLabel, windowHours } from '@/lib/deepPause';
import { formatDuration } from '@/lib/format';
import { AFTER_BLOCK, EVENING_BLOCK_ID, STEP } from '@/lib/onboardingSteps';
import { syncNativeWatchLists } from '@/services/foregroundWatcher';
import { useSettings } from '@/store/settings';
import { useUsage } from '@/store/usage';
import { space, useTheme } from '@/theme';
import { tr, trCount } from '@/i18n';

/**
 * Your first block (Geoff, 2026-10-13: design OB2, instead of "a timer per app").
 * One choice people understand: when do my apps rest. The apps just chosen
 * close in that window, every day it applies. The timers per app are no longer
 * asked here: they are set to a sensible default (a bit under what each app
 * takes now), so Today's "time back" and the pause's heads-up work from day one.
 */
const PRESETS = ['sleep', 'study', 'focus'] as const;
type PresetKey = (typeof PRESETS)[number];

const clock = (h: number) => `${String(h).padStart(2, '0')}:00`;

export default function BlockStep() {
  const { c, t } = useTheme();
  const settings = useSettings();
  const usage = useUsage();

  const apps = useMemo(() => usage.apps.filter((a) => a.selected && a.category === 'scroll'), [usage.apps]);
  const usual = settings.baseline?.perAppDailyMinutes ?? {};

  const [preset, setPreset] = useState<PresetKey | 'own'>('sleep');
  const [from, setFrom] = useState<number>(SCHEDULE_TEMPLATES.sleep.fromHour);
  const [to, setTo] = useState<number>(SCHEDULE_TEMPLATES.sleep.toHour);
  const days = preset === 'own' ? SCHEDULE_TEMPLATES.sleep.days : SCHEDULE_TEMPLATES[preset].days;

  const hours = from === to ? 0 : windowHours(from, to);
  const pct = Math.round((hours / 24) * 100);
  const parts = from === to ? [] : from < to ? [{ from, to }] : [{ from: 0, to }, { from, to: 24 }].filter((p) => p.to > p.from);

  const timers = timersFor(apps.map((a) => a.package), usual, settings.appTimers);
  const weekly = timeBackFromTimers(timers, usual, settings.age).weekly;

  function choose(key: PresetKey) {
    setPreset(key);
    setFrom(SCHEDULE_TEMPLATES[key].fromHour);
    setTo(SCHEDULE_TEMPLATES[key].toHour);
  }

  function wheels(f: number, tt: number) {
    setFrom(f);
    setTo(tt);
    const match = PRESETS.find((k) => SCHEDULE_TEMPLATES[k].fromHour === f && SCHEDULE_TEMPLATES[k].toHour === tt);
    setPreset(match ?? 'own');
  }

  // Timers first, with or without a block: Today's "time back" needs them.
  async function saveTimers() {
    if (apps.length === 0) return;
    await settings.setAppTimers(timers);
    await usage.saveBudget(timersTotal(timers));
  }

  async function create() {
    await saveTimers();
    if (apps.length > 0 && from !== to) {
      await saveDeepPauseSchedule({
        id: EVENING_BLOCK_ID,
        label: preset === 'own' ? tr('My block') : SCHEDULE_TEMPLATES[preset].label,
        days: [...days],
        fromHour: from,
        toHour: to,
        packages: apps.map((a) => a.package),
        unbreakable: false,
        enabled: true,
      });
      await syncNativeWatchLists().catch(() => undefined);
    }
    router.push(AFTER_BLOCK);
  }

  async function skip() {
    await saveTimers();
    router.push(AFTER_BLOCK);
  }

  const chips: { key: PresetKey | 'own'; label: string }[] = [
    ...PRESETS.map((k) => ({ key: k, label: SCHEDULE_TEMPLATES[k].label })),
    { key: 'own', label: tr('My own') },
  ];

  return (
    <OnboardingStep
      step={STEP.block}
      title={tr('Your first block')}
      subtitle={
        apps.length > 0
          ? trCount(apps.length, 'Your {n} app rests during it. You can add more blocks later.', 'Your {n} apps rest during it. You can add more blocks later.')
          : tr('Pick apps on the step before, and they rest during a block. You can add blocks later.')
      }
      ctaLabel={apps.length > 0 && from !== to ? tr('Create my block') : tr('Continue')}
      onContinue={() => void create()}
      ctaDisabled={apps.length > 0 && from === to}
      skipLabel={tr('Not now')}
      onSkip={() => void skip()}
    >
      <View
        accessible
        accessibilityLabel={
          from === to
            ? tr('Pick an end time')
            : tr('{from} to {to}, {days}. This block covers {n} hours, {pct} percent of the day.', { from: clock(from), to: clock(to), days: daysLabel([...days]), n: hours, pct })
        }
        style={[styles.hero, { borderColor: c.violetBorder, backgroundColor: c.violetTint }]}
      >
        <DayRing
          compact
          size={100}
          nowHour={0}
          segments={parts.map((p) => ({ ...p, color: c.accent }))}
          centerTop={from === to ? '–' : formatDuration(hours * 60)}
          centerBottom={from === to ? '' : `${pct}%`}
          label=""
        />
        <View style={{ flex: 1, gap: 2 }}>
          <Text style={[t.title, { fontSize: 28, lineHeight: 34, color: c.textPrimary }]}>
            {clock(from)}
            <Text style={[t.body, { fontSize: 16, color: c.textSecondary }]}>{` ${tr('to')} `}</Text>
            {clock(to)}
          </Text>
          <Text style={[t.caption, { color: c.textSecondary }]}>
            {from > to ? tr('{days} · through the night', { days: daysLabel([...days]) }) : daysLabel([...days])}
          </Text>
        </View>
      </View>

      <View style={styles.chips}>
        {chips.map((chip) => {
          const on = preset === chip.key;
          return (
            <Pressable
              key={chip.key}
              accessibilityRole="button"
              accessibilityState={{ selected: on }}
              onPress={() => (chip.key === 'own' ? setPreset('own') : choose(chip.key))}
              style={[styles.chip, { borderColor: on ? c.accent : c.glassBorder, backgroundColor: on ? c.accent : 'transparent' }]}
            >
              <Text style={[t.button, { fontSize: 14, color: on ? c.textOnAccent : c.textSecondary }]}>{chip.label}</Text>
            </Pressable>
          );
        })}
      </View>

      <TimeWheels from={from} to={to} onChange={wheels} />

      <GlassCard style={{ gap: space.xs }}>
        {weekly > 0 ? (
          <Text style={[t.bodyMedium, { color: c.accent }]}>{tr('Goal: win back {time} a week.', { time: formatDuration(weekly) })}</Text>
        ) : null}
        <Text style={[t.caption, { color: c.textSecondary }]}>
          {tr('Outside the block you still get a pause, and a longer one when you pass an app’s daily time. Change it any time in Settings.')}
        </Text>
      </GlassCard>
    </OnboardingStep>
  );
}

const styles = StyleSheet.create({
  hero: { flexDirection: 'row', alignItems: 'center', gap: space.base, padding: space.base, borderRadius: 28, borderWidth: 1 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  chip: { minHeight: 44, paddingHorizontal: space.base, borderRadius: 22, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
});
