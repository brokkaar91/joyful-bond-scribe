import React, { useCallback, useEffect, useState } from 'react';
import { BackHandler, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';

import { AppIcon, GlassCard, HoldButton, Icon, PrimaryButton, ScreenBackground } from '@/components';
import { emergencyUnlocksToday, listHardBlockRules } from '@/db/repositories';
import { EMERGENCY_UNLOCK_HOLD_SEC, EMERGENCY_UNLOCK_MIN, EMERGENCY_UNLOCKS_PER_DAY, opensAgainAt } from '@/lib/hardBlock';
import { formatClock, formatDuration } from '@/lib/format';
import { emergencyUnlock, leavePause } from '@/services/foregroundWatcher';
import { MIN_TOUCH, space, useTheme } from '@/theme';
import { tr } from '@/i18n';

/**
 * B2 — the hard block (v2): a rule or a Strict block the user set in advance.
 * Firm, but honest: it says when the app opens again, and there is one
 * emergency unlock a day, asked for in two deliberate steps. We never use
 * Device Admin and never stop the user uninstalling the app.
 */
export default function HardBlockScreen() {
  const { c, t } = useTheme();
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{
    package?: string;
    label?: string;
    source?: string;
    rule?: string;
    until?: string;
    blockLabel?: string;
  }>();

  const label = params.label ?? tr('That app');
  // How many unlocks are left comes from the database, never from the link
  // that opened this screen (a hand-made link must not offer an unlock).
  const [unlocksLeft, setUnlocksLeft] = useState(0);
  useEffect(() => {
    void emergencyUnlocksToday(new Date()).then((used) => setUnlocksLeft(Math.max(0, EMERGENCY_UNLOCKS_PER_DAY - used)));
  }, []);
  const [opensAt, setOpensAt] = useState<Date | null>(params.until ? new Date(Number(params.until)) : null);
  const [asking, setAsking] = useState(false);

  // A rule's end comes from the rule itself; a Strict block's end was passed in.
  useEffect(() => {
    if (params.until || !params.rule) return;
    void listHardBlockRules().then((rules) => {
      const rule = rules.find((r) => r.id === params.rule);
      if (rule) setOpensAt(opensAgainAt(rule, new Date()));
    });
  }, [params.rule, params.until]);

  const done = useCallback(async () => {
    await leavePause('home');
  }, []);

  // Back means "okay, I'm done" — it never opens the blocked app.
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      void done();
      return true;
    });
    return () => sub.remove();
  }, [done]);

  async function unlock() {
    // Without an unlock window the app would be blocked again the moment it
    // came back to the front. No unlock left: nothing opens.
    if (!params.package || !(await emergencyUnlock(params.package))) {
      setUnlocksLeft(0);
      setAsking(false);
      return;
    }
    await leavePause('app');
  }

  const remaining = opensAt ? Math.max(0, Math.round((opensAt.getTime() - Date.now()) / 60_000)) : null;
  const source =
    params.source === 'deep-pause'
      ? tr('{block} · strict', { block: params.blockLabel || tr('A strict block') })
      : tr('A rule you set yourself');

  return (
    <ScreenBackground>
      <ScrollView
        contentContainerStyle={[
          styles.content,
          { paddingTop: insets.top + space.xl, paddingBottom: insets.bottom + space.xl },
        ]}
      >
        <View style={styles.top}>
          {params.package ? <AppIcon packageName={params.package} label={label} size={28} /> : null}
          <Text style={[t.caption, { fontSize: 14, fontWeight: '600', color: c.textSecondary }]}>
            {label} · {source}
          </Text>
        </View>

        <View style={styles.middle}>
          <View style={styles.lock}>
            <Svg width="100%" height="100%" style={StyleSheet.absoluteFill}>
              <Defs>
                <LinearGradient id="lock" x1="0" y1="0" x2="1" y2="1">
                  <Stop offset="0" stopColor={c.gradientFrom} />
                  <Stop offset="1" stopColor={c.gradientTo} />
                </LinearGradient>
              </Defs>
              <Rect x="0" y="0" width="100%" height="100%" rx={20} fill="url(#lock)" />
            </Svg>
            <View>
              <Icon name="lock" size={30} color={c.textOnAccent} strokeWidth={2.2} />
            </View>
          </View>
          <Text accessibilityRole="header" style={[t.display, { fontSize: 36, lineHeight: 40, color: c.textPrimary }]}>
            {tr('Not now.')}
            {'\n'}
            {tr('You decided that.')}
          </Text>
          <Text style={[t.body, { color: '#C9D0E0' }]}>
            {opensAt
              ? tr('{label} stays closed until {opensAt}. Messages and calls still work.', { label, opensAt: formatClock(opensAt) })
              : tr('{label} stays closed for now. Messages and calls still work.', { label })}
          </Text>
          {remaining !== null ? (
            <GlassCard style={styles.until}>
              <Text style={[t.caption, { color: c.textSecondary }]}>{tr('Opens again in')}</Text>
              <Text style={[t.stat, { color: c.textPrimary }]}>{formatDuration(remaining)}</Text>
            </GlassCard>
          ) : null}
        </View>

        <PrimaryButton label={tr('Back to what I was doing')} onPress={() => void done()} />

        {unlocksLeft > 0 ? (
          asking ? (
            <GlassCard accessibilityRole="alert" style={[styles.ask, { borderColor: 'rgba(243,179,122,0.45)' }]}>
              <Text style={[t.heading, { color: c.textPrimary }]}>{tr('Use your one unlock for today?')}</Text>
              <Text style={[t.body, { fontSize: 14, lineHeight: 20, color: '#C9D0E0' }]}>
                {tr('{label} opens for {minutes} minutes. The next unlock is there tomorrow.', { label, minutes: EMERGENCY_UNLOCK_MIN })}
              </Text>
              <PrimaryButton label={tr('Keep it closed')} onPress={() => setAsking(false)} />
              <HoldButton
                label={tr('Unlock · hold {seconds} s', { seconds: EMERGENCY_UNLOCK_HOLD_SEC })}
                seconds={EMERGENCY_UNLOCK_HOLD_SEC}
                onConfirm={() => void unlock()}
              />
            </GlassCard>
          ) : (
            <Pressable accessibilityRole="button" onPress={() => setAsking(true)} style={styles.emergency}>
              <Icon name="alert" size={18} color={c.amber} />
              <Text style={[t.button, { fontSize: 15, color: c.amber }]}>{tr('Emergency unlock · 1 left today')}</Text>
            </Pressable>
          )
        ) : (
          <Text style={[t.caption, styles.centered, { color: c.textSecondary }]}>
            {tr('You have used today’s emergency unlock. It comes back tomorrow.')}
          </Text>
        )}
      </ScrollView>
    </ScreenBackground>
  );
}

const styles = StyleSheet.create({
  content: { flexGrow: 1, paddingHorizontal: space.xl, gap: space.lg },
  top: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  middle: { flexGrow: 1, justifyContent: 'center', gap: space.lg },
  lock: { width: 64, height: 64, borderRadius: 20, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  until: { gap: 2, borderRadius: 20, alignSelf: 'flex-start', paddingVertical: space.md },
  ask: { gap: space.md, borderRadius: 22 },
  emergency: { minHeight: MIN_TOUCH, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: space.sm },
  centered: { textAlign: 'center' },
});
