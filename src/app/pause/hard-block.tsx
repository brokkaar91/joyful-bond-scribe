import React, { useEffect, useState } from 'react';
import { BackHandler, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import {
  AppChip,
  Chip,
  Figure8Mark,
  GlassCard,
  HoldButton,
  PrimaryButton,
  ScreenBackground,
} from '@/components';
import { listGoals, listHardBlockRules } from '@/db/repositories';
import { EMERGENCY_UNLOCK_HOLD_SEC, opensAgainAt, type HardBlockRule } from '@/lib/hardBlock';
import { formatClock, formatDuration } from '@/lib/format';
import { emergencyUnlock, leavePause } from '@/services/foregroundWatcher';
import { space, useTheme } from '@/theme';

/**
 * P6 — the hard block.
 *
 * Shown instead of a pause when a rule the user set in advance applies. It is
 * firm, but honest: there is one emergency unlock a day, and the screen says so.
 * We never use Device Admin and never stop the user uninstalling the app.
 */
export default function HardBlockScreen() {
  const { c, t } = useTheme();
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{
    package?: string;
    label?: string;
    source?: string;
    rule?: string;
    unlocksLeft?: string;
  }>();

  const label = params.label ?? 'That app';
  const unlocksLeft = Number(params.unlocksLeft ?? '0');
  const [rule, setRule] = useState<HardBlockRule | null>(null);
  const [alternatives, setAlternatives] = useState<string[]>([]);

  useEffect(() => {
    void listHardBlockRules().then((rules) => {
      setRule(rules.find((r) => r.id === params.rule) ?? rules[0] ?? null);
    });
    void listGoals().then((goals) => setAlternatives(goals.map((g) => g.mini).filter(Boolean).slice(0, 3)));
  }, [params.rule]);

  // Back means "okay, I'm done" — it never opens the blocked app.
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      void done();
      return true;
    });
    return () => sub.remove();
  }, []);

  const opensAt = rule ? opensAgainAt(rule, new Date()) : null;
  const remaining = opensAt ? Math.max(0, opensAt.getTime() - Date.now()) : 0;

  async function done() {
    await leavePause('home');
  }

  async function unlock() {
    // Without an unlock window the app would be blocked again the moment it
    // came back to the front.
    if (params.package) await emergencyUnlock(params.package);
    await leavePause('app');
  }

  const reason =
    params.source === 'deep-pause'
      ? 'A Deep Pause you scheduled is running.'
      : 'You set this yourself, in advance.';

  return (
    <ScreenBackground>
      <ScrollView
        contentContainerStyle={[
          styles.content,
          { paddingTop: insets.top + space.xxl, paddingBottom: insets.bottom + space.lg },
        ]}
      >
        <AppChip label={label} detail="blocked" tone="warning" {...(params.package ? { packageName: params.package } : {})} />

        <View style={styles.lock}>
          <Figure8Mark size={72} id="hard-block" />
        </View>

        <Text style={[t.display, styles.centered, { color: c.textPrimary }]}>
          That&apos;s enough for today.
        </Text>
        <Text style={[t.body, styles.centered, { color: c.textSecondary }]}>{reason}</Text>

        {opensAt ? (
          <GlassCard>
            <Text style={[t.label, { color: c.textMuted }]}>Opens again in</Text>
            <Text style={[t.numeric, { color: c.textPrimary }]}>
              {formatDuration(Math.round(remaining / 60_000))}
            </Text>
            <Text style={[t.caption, { color: c.textMuted }]}>at {formatClock(opensAt)}</Text>
          </GlassCard>
        ) : null}

        {alternatives.length > 0 ? (
          <GlassCard>
            <Text style={[t.label, { color: c.textMuted, marginBottom: space.sm }]}>
              Instead, from your goals
            </Text>
            <View style={styles.chips}>
              {alternatives.map((a) => (
                <Chip key={a} label={a} tone="tint" />
              ))}
            </View>
          </GlassCard>
        ) : null}

        <Text style={[t.caption, styles.centered, { color: c.textMuted }]}>
          Messages and calls still work. Only the feed is closed.
        </Text>

        <View style={styles.actions}>
          <PrimaryButton label="Okay, I'm done" onPress={() => void done()} />
          {unlocksLeft > 0 ? (
            <HoldButton
              label={`Emergency unlock · hold ${EMERGENCY_UNLOCK_HOLD_SEC} s · ${unlocksLeft} left today`}
              seconds={EMERGENCY_UNLOCK_HOLD_SEC}
              onConfirm={() => void unlock()}
            />
          ) : (
            <Text style={[t.caption, styles.centered, { color: c.textMuted }]}>
              You have used today&apos;s emergency unlock. It comes back tomorrow.
            </Text>
          )}
        </View>
      </ScrollView>
    </ScreenBackground>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: space.lg, gap: space.base },
  lock: { alignItems: 'center', marginVertical: space.base },
  centered: { textAlign: 'center' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  actions: { gap: space.md, marginTop: space.sm },
});
