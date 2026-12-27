import React, { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import {
  Chip,
  GlassButton,
  GlassCard,
  PrimaryButton,
  ProgressRing,
  ScreenBackground,
  TAB_BAR_HEIGHT,
} from '@/components';
import { getDb } from '@/db';
import { getSetting, loadLabArms, setSetting } from '@/db/repositories';
import { armTrials, bestArm, LAB_ARM_META } from '@/lib/lab';
import { calendarDaysBetween, lastDays } from '@/lib/day';
import { pathState, PHASE_META, PHASE_ORDER, type PathState } from '@/lib/path';
import { useSettings } from '@/store/settings';
import { space, useTheme } from '@/theme';
import { tr } from '@/i18n';

/** A3 — Your path: training wheels that come off as the user gets there. */
export default function Path() {
  const { c, t } = useTheme();
  const insets = useSafeAreaInsets();
  const settings = useSettings();
  const [state, setState] = useState<PathState | null>(null);
  const [labLine, setLabLine] = useState<string | null>(null);
  const [offerAccepted, setOfferAccepted] = useState<boolean | null>(null);

  useEffect(() => {
    void (async () => {
      const window = lastDays(14);
      const since = window[0]?.key;
      const lastWeek = lastDays(7)[0]?.key;
      if (!since || !lastWeek) return;

      // Only answered pauses say anything about letting go (as on Insights);
      // a strict block offers no choice.
      const totals = await getDb().getFirstAsync<{ total: number; letGo: number }>(
        `SELECT COUNT(*) AS total,
                SUM(CASE WHEN outcome IN ('let-go','alternative') THEN 1 ELSE 0 END) AS letGo
           FROM pauses WHERE day_key >= ? AND outcome IS NOT NULL AND outcome != 'blocked'`,
        [since],
      );
      const week = await getDb().getFirstAsync<{ n: number }>(
        'SELECT COUNT(*) AS n FROM pauses WHERE day_key >= ?',
        [lastWeek],
      );

      const total = totals?.total ?? 0;
      const letGoRate = total === 0 ? 0 : (totals?.letGo ?? 0) / total;
      const days = calendarDaysBetween(new Date(settings.startedAt), new Date());
      const previous = await getSetting<string | undefined>('pathPhase', undefined);

      const next = pathState(
        { daysSinceStart: days, letGoRate, pausesLastWeek: week?.n ?? 0 },
        previous as PathState['phase'] | undefined,
      );
      setState(next);
      await setSetting('pathPhase', next.phase);

      if (settings.isModuleOn('lab')) {
        const arms = await loadLabArms();
        const best = bestArm(arms);
        if (armTrials(best) >= 10) {
          setLabLine(
            tr('The {arm} works best for you. It is now your default.', {
              arm: LAB_ARM_META[best.id].label.toLowerCase(),
            }),
          );
        }
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <ScreenBackground>
      <ScrollView
        style={{ marginTop: insets.top }}
        contentContainerStyle={[
          styles.content,
          { paddingTop: space.lg, paddingBottom: insets.bottom + TAB_BAR_HEIGHT + space.xl },
        ]}
      >
        <Text style={[t.title, { color: c.textPrimary }]}>{tr('Your path')}</Text>
        <Text style={[t.body, { color: c.textSecondary }]}>
          {tr('ScreenLimit gets lighter as you do it on your own.')}
        </Text>

        {state ? (
          <GlassCard style={styles.hero}>
            <ProgressRing size={120} stroke={10} progress={state.progress} id="path">
              <Text style={[t.heading, { color: c.textPrimary }]}>
                {Math.round(state.progress * 100)}%
              </Text>
            </ProgressRing>
            <Text style={[t.heading, { color: c.textPrimary }]}>
              {PHASE_META[state.phase].label}
            </Text>
            <Text style={[t.caption, styles.centered, { color: c.textSecondary }]}>
              {PHASE_META[state.phase].description}
            </Text>
            {state.relapse ? (
              <Chip label={tr('Support is back for a while — that is fine')} tone="tint" />
            ) : null}
          </GlassCard>
        ) : null}

        <GlassCard style={styles.card}>
          {PHASE_ORDER.map((phase) => {
            const current = state?.phase === phase;
            const passed = state
              ? PHASE_ORDER.indexOf(phase) < PHASE_ORDER.indexOf(state.phase)
              : false;
            return (
              <View key={phase} style={styles.phaseRow}>
                <View
                  style={[
                    styles.dot,
                    {
                      backgroundColor: current
                        ? c.accent
                        : passed
                          ? c.gradientFrom
                          : c.track,
                    },
                  ]}
                />
                <View style={styles.phaseText}>
                  <Text
                    style={[
                      t.bodyMedium,
                      { color: current ? c.textPrimary : c.textSecondary },
                    ]}
                  >
                    {current ? tr('{phase} · now', { phase: PHASE_META[phase].label }) : PHASE_META[phase].label}
                  </Text>
                  <Text style={[t.caption, { color: c.textMuted }]}>
                    {PHASE_META[phase].description}
                  </Text>
                </View>
              </View>
            );
          })}
        </GlassCard>

        {labLine ? (
          <GlassCard style={styles.card}>
            <Text style={[t.label, { color: c.textMuted }]}>{tr('What the lab learned')}</Text>
            <Text style={[t.body, { color: c.textPrimary }]}>{labLine}</Text>
          </GlassCard>
        ) : null}

        {state?.phase === 'lighter' && offerAccepted === null ? (
          <GlassCard style={styles.card}>
            <Text style={[t.heading, { color: c.textPrimary }]}>
              {tr("You're doing it on your own more often.")}
            </Text>
            <Text style={[t.caption, { color: c.textSecondary }]}>
              {tr('Shall we make your pauses lighter? You can always turn this back.')}
            </Text>
            <PrimaryButton
              label={tr("Yes, let's try")}
              onPress={() => {
                void settings.setFirmness('scroll', 'gentle');
                setOfferAccepted(true);
              }}
            />
            <GlassButton label={tr('Not yet')} onPress={() => setOfferAccepted(false)} />
          </GlassCard>
        ) : null}
      </ScrollView>
    </ScreenBackground>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: space.base, gap: space.base },
  hero: { alignItems: 'center', gap: space.sm },
  card: { gap: space.md },
  centered: { textAlign: 'center' },
  phaseRow: { flexDirection: 'row', gap: space.md, alignItems: 'flex-start' },
  dot: { width: 12, height: 12, borderRadius: 6, marginTop: 5 },
  phaseText: { flex: 1, gap: 2 },
});
