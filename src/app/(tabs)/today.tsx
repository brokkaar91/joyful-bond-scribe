import React, { useEffect, useState } from 'react';
import { Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import {
  Chip,
  FactCard,
  Figure8Mark,
  GlassCard,
  ProgressRing,
  ScreenBackground,
} from '@/components';
import { knownLabel } from '@/data/apps';
import { FACTS, type Fact } from '@/data/facts';
import { listFactsSeen, loadLabArms } from '@/db/repositories';
import { budgetProgress, budgetRemaining } from '@/lib/budget';
import { pickFact } from '@/lib/facts';
import { formatDuration, formatMinutes } from '@/lib/format';
import { armTrials, bestArm, LAB_ARM_META } from '@/lib/lab';
import { timeBack } from '@/lib/usage';
import * as systemUsage from '@/services/usage';
import { usePermissions } from '@/store/permissions';
import { useSettings } from '@/store/settings';
import { useUsage } from '@/store/usage';
import { radius, space, useTheme } from '@/theme';

/** A1 — Today. */
export default function Today() {
  const { c, t } = useTheme();
  const insets = useSafeAreaInsets();
  const usage = useUsage();
  const settings = useSettings();
  const perms = usePermissions();

  const [fact, setFact] = useState<Fact | null>(null);
  const [labLine, setLabLine] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  /** Real minutes won back since install, or null while there is no full day yet. */
  const [wonBack, setWonBack] = useState<number | null>(null);

  useFocusEffect(
    React.useCallback(() => {
      void usage.refresh();
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []),
  );

  // Time back = how far the chosen apps stayed under their pre-install average,
  // on each full day since install. Measured, never estimated.
  useEffect(() => {
    const baseline = settings.baseline;
    if (!baseline) return;
    const chosen = new Set(usage.apps.filter((a) => a.selected).map((a) => a.package));
    const baselineDaily = [...chosen].reduce(
      (sum, pkg) => sum + (baseline.perAppDailyMinutes[pkg] ?? 0),
      0,
    );
    void systemUsage.daysSince(settings.startedAt, 30).then((days) => {
      const result = timeBack(baselineDaily, days, chosen);
      setWonBack(result.days > 0 ? result.totalMinutes : null);
    });
  }, [settings.baseline, settings.startedAt, usage.apps]);

  useEffect(() => {
    void (async () => {
      const seen = await listFactsSeen();
      setFact(pickFact(FACTS, seen, new Date()));

      if (settings.isModuleOn('lab')) {
        const arms = await loadLabArms();
        const best = bestArm(arms);
        // Do not claim a finding before there is anything behind it.
        if (armTrials(best) >= 10) {
          setLabLine(`the ${LAB_ARM_META[best.id].label} works better for you than the others.`);
        }
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const greeting = greetingFor(new Date());
  const used = usage.selectedMinutesToday;
  const budget = usage.budgetMin;
  const left = budgetRemaining(used, budget);
  const topApps = Object.entries(usage.today.perPackage)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 4);

  return (
    <ScreenBackground>
      <ScrollView
        contentContainerStyle={[
          styles.content,
          { paddingTop: insets.top + space.lg, paddingBottom: insets.bottom + 96 },
        ]}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => {
              setRefreshing(true);
              void usage.refresh().finally(() => setRefreshing(false));
            }}
          />
        }
      >
        <View style={styles.header}>
          <View>
            <Text style={[t.caption, { color: c.textMuted }]}>{dayLabel(new Date())}</Text>
            <Text style={[t.title, { color: c.textPrimary }]}>{greeting}</Text>
          </View>
          <Figure8Mark size={36} id="today" />
        </View>

        {!perms.canDetect() && perms.nativeAvailable ? (
          <Pressable onPress={() => router.push('/onboarding/permissions')}>
            <GlassCard style={styles.warn}>
              <Text style={[t.heading, { color: c.amber }]}>PauseLoop8 is not watching yet</Text>
              <Text style={[t.caption, { color: c.textSecondary }]}>
                Grant the accessibility service or usage access, and the pause starts working.
              </Text>
            </GlassCard>
          </Pressable>
        ) : null}

        {perms.isDegraded() ? (
          <GlassCard style={styles.warn}>
            <Text style={[t.heading, { color: c.amber }]}>Running on the backup detector</Text>
            <Text style={[t.caption, { color: c.textSecondary }]}>
              The accessibility service is off, so a pause can arrive a second or two late.
            </Text>
          </GlassCard>
        ) : null}

        <GlassCard style={styles.hero}>
          <ProgressRing
            size={148}
            stroke={12}
            progress={budgetProgress(used, budget)}
            color={usage.budget === 'over' ? c.amber : undefined}
            id="budget"
          >
            <Text style={[t.numeric, { color: c.textPrimary }]}>
              {budget === 0 ? formatDuration(used) : formatDuration(left)}
            </Text>
            <Text style={[t.caption, { color: c.textMuted }]}>
              {budget === 0 ? 'used today' : 'left'}
            </Text>
          </ProgressRing>

          <View style={styles.stats}>
            <Stat label="pauses" value={String(usage.pauseStats.total)} />
            <Stat label="let go" value={`${usage.pauseStats.letGo}×`} />
            <Pressable onPress={() => router.push('/settings/time-back')}>
              <Stat
                label="time back ›"
                value={wonBack === null ? 'from tomorrow' : formatDuration(wonBack)}
              />
            </Pressable>
          </View>

          {usage.budget === 'over' ? (
            <Chip label="Budget used · pauses are longer now" tone="warning" />
          ) : usage.budget === 'warning' ? (
            <Chip label="80% of your budget" tone="warning" />
          ) : null}
        </GlassCard>

        {topApps.length > 0 ? (
          <GlassCard style={styles.card}>
            <Text style={[t.label, { color: c.textMuted }]}>Where it went</Text>
            {topApps.map(([pkg, min]) => {
              const app = usage.apps.find((a) => a.package === pkg);
              return (
                <View key={pkg} style={styles.row}>
                  <Text style={[t.bodyMedium, { color: c.textPrimary }]}>
                    {app?.label ?? knownLabel(pkg) ?? pkg}
                  </Text>
                  <Text style={[t.caption, { color: c.textSecondary }]}>{formatMinutes(min)}</Text>
                </View>
              );
            })}
          </GlassCard>
        ) : (
          <GlassCard style={styles.card}>
            <Text style={[t.heading, { color: c.textPrimary }]}>Nothing to report yet</Text>
            <Text style={[t.caption, { color: c.textSecondary }]}>
              Your first pause will show up here. Nothing leaves your phone.
            </Text>
          </GlassCard>
        )}

        {labLine ? (
          <GlassCard style={styles.card}>
            <Text style={[t.label, { color: c.textMuted }]}>The lab found</Text>
            <Text style={[t.body, { color: c.textPrimary }]}>{labLine}</Text>
          </GlassCard>
        ) : null}

        {fact ? <FactCard fact={fact} /> : null}
      </ScrollView>
    </ScreenBackground>
  );

  function Stat({ label, value }: { label: string; value: string }) {
    return (
      <View style={styles.stat}>
        <Text style={[t.heading, { color: c.textPrimary, fontSize: 20 }]}>{value}</Text>
        <Text style={[t.caption, { color: c.textMuted }]}>{label}</Text>
      </View>
    );
  }
}

function greetingFor(date: Date): string {
  const h = date.getHours();
  if (h < 6) return 'Still up?';
  if (h < 12) return 'Good morning';
  if (h < 18) return 'Good afternoon';
  return 'Good evening';
}

function dayLabel(date: Date): string {
  const day = date.toLocaleDateString('en-GB', { weekday: 'long' });
  const h = date.getHours();
  const part = h < 12 ? 'morning' : h < 18 ? 'afternoon' : 'evening';
  return `${day} ${part}`;
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: space.base, gap: space.base },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  hero: { alignItems: 'center', gap: space.base },
  stats: { flexDirection: 'row', gap: space.xl, justifyContent: 'center' },
  stat: { alignItems: 'center', minWidth: 64 },
  card: { gap: space.sm },
  warn: { gap: space.xs, borderRadius: radius.lg },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
});
