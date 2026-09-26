import React, { useEffect, useState } from 'react';
import { BackHandler, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppIcon, GlassButton, GlassCard, Icon, PrimaryButton, ProgressRing, ScreenBackground } from '@/components';
import { knownLabel } from '@/data/apps';
import { formatDecimal } from '@/lib/format';
import { DEFAULT_DOOMSCROLL, metersLabel, type Mood } from '@/lib/doomscroll';
import { doomscrollChoice } from '@/services/doomscroll';
import { leavePause } from '@/services/foregroundWatcher';
import { usePause } from '@/store/pause';
import { MIN_TOUCH, space, useTheme } from '@/theme';
import { tr } from '@/i18n';

const MOODS: { id: Mood; label: string }[] = [
  { id: 'better', get label() { return tr('Better'); } },
  { id: 'same', get label() { return tr('The same'); } },
  { id: 'worse', get label() { return tr('Worse'); } },
];

/**
 * The Doomscroll limit's pause, over an app someone has been scrolling in for
 * a long, unbroken stretch. One question, a breath that is a little longer
 * each time (8, 16, 24 seconds) before "5 more minutes", and "Stop scrolling"
 * right away. Never a block, never a lecture.
 */
export default function DoomscrollPause() {
  const { c, t } = useTheme();
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{
    package?: string;
    label?: string;
    minutes?: string;
    loops?: string;
    meters?: string;
    late?: string;
  }>();

  const pkg = params.package ?? '';
  const app = params.label || knownLabel(pkg) || tr('this app');
  const minutes = Number(params.minutes) || DEFAULT_DOOMSCROLL.afterMin;
  const loops = Math.min(3, Math.max(1, Number(params.loops) || 1));
  const meters = Number(params.meters) || 0;
  const late = params.late === '1';
  const breathe = 8 * loops;

  const [left, setLeft] = useState(breathe);
  const [mood, setMood] = useState<Mood | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (left <= 0) return;
    const timer = setTimeout(() => setLeft((s) => s - 1), 1000);
    return () => clearTimeout(timer);
  }, [left]);

  async function stop() {
    if (busy) return;
    setBusy(true);
    await doomscrollChoice('stop', mood);
    await leavePause('home');
  }

  async function more() {
    if (busy || left > 0) return;
    setBusy(true);
    await doomscrollChoice('more', mood);
    // No regular pause on the way back in: this was the choice.
    await usePause.getState().grantGrace(pkg, new Date(Date.now() + (DEFAULT_DOOMSCROLL.repeatMin + 1) * 60_000));
    await leavePause('app');
  }

  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      void stop();
      return true;
    });
    return () => sub.remove();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mood]);

  const title = late
    ? tr('Still scrolling at this hour?')
    : tr('{minutes} minutes in {app}', { minutes, app });
  const body = late
    ? tr('{minutes} minutes in {app}, and the night is getting shorter.', { minutes, app })
    : tr('Without a break. Fine if you chose it — did you?');

  return (
    <ScreenBackground>
      <ScrollView
        contentContainerStyle={[
          styles.content,
          { paddingTop: insets.top + space.xl, paddingBottom: insets.bottom + space.xl },
        ]}
      >
        <View style={styles.top}>
          {pkg ? <AppIcon packageName={pkg} label={app} size={28} /> : null}
          <Text style={[t.caption, { fontSize: 14, fontWeight: '600', color: c.textSecondary }]}>
            {tr('{app} · Doomscroll limit', { app })}
          </Text>
        </View>

        <View style={styles.hero}>
          <Text accessibilityRole="header" style={[t.display, { fontSize: 34, lineHeight: 38, color: c.textPrimary }]}>
            {title}
          </Text>
          <Text style={[t.body, { color: '#C9D0E0' }]}>{body}</Text>
          {meters >= 1 ? (
            <View style={[styles.meter, { backgroundColor: c.accentTint, borderColor: c.accentBorder }]}>
              <Icon name="wave" size={18} color={c.accent} />
              <Text style={[t.body, { flex: 1, fontSize: 15, color: c.textPrimary }]}>
                {tr('Your thumb scrolled about {distance} in this stretch.', { distance: metersLabel(meters, formatDecimal) })}
              </Text>
            </View>
          ) : null}
        </View>

        <GlassCard style={styles.card}>
          <Text accessibilityRole="header" style={[t.heading, { fontSize: 15, color: c.textPrimary }]}>
            {tr('Do you feel better than when you started?')}
          </Text>
          <View accessibilityRole="radiogroup" style={styles.moods}>
            {MOODS.map((m) => {
              const on = mood === m.id;
              return (
                <Pressable
                  key={m.id}
                  accessibilityRole="radio"
                  accessibilityState={{ checked: on }}
                  onPress={() => setMood(on ? null : m.id)}
                  style={[
                    styles.mood,
                    {
                      backgroundColor: on ? c.accentTint : 'rgba(255,255,255,0.05)',
                      borderColor: on ? c.accentBorder : 'rgba(255,255,255,0.14)',
                    },
                  ]}
                >
                  <Text style={[t.bodyMedium, { fontSize: 15, color: on ? c.textPrimary : c.textSecondary }]}>{m.label}</Text>
                </Pressable>
              );
            })}
          </View>
          <Text style={[t.caption, { color: c.textSecondary }]}>
            {tr('Only for you: it shows up in Insights, and stays on your phone.')}
          </Text>
        </GlassCard>

        <View style={styles.spacer} />

        <View style={styles.breathe} accessibilityLiveRegion="polite">
          <ProgressRing size={72} stroke={6} progress={(breathe - left) / breathe} id="doomscroll">
            <Text style={[t.heading, { color: c.textPrimary, fontVariant: ['tabular-nums'] }]}>{left > 0 ? left : '✓'}</Text>
          </ProgressRing>
          <Text style={[t.body, { flex: 1, fontSize: 15, color: c.textSecondary }]}>
            {left > 0
              ? tr('Take a breath. The longer you keep going, the longer this pause gets.')
              : tr('Your call now.')}
          </Text>
        </View>

        <PrimaryButton label={tr('Stop scrolling')} onPress={() => void stop()} />
        <GlassButton
          label={left > 0 ? tr('5 more minutes · {seconds} s', { seconds: left }) : tr('5 more minutes')}
          disabled={left > 0 || busy}
          onPress={() => void more()}
        />
      </ScrollView>
    </ScreenBackground>
  );
}

const styles = StyleSheet.create({
  content: { flexGrow: 1, gap: space.md, paddingHorizontal: space.xl },
  top: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  hero: { gap: space.md, marginTop: space.lg },
  meter: { flexDirection: 'row', alignItems: 'center', gap: space.sm, borderWidth: 1, borderRadius: 16, padding: space.md },
  card: { gap: space.sm, borderRadius: 22 },
  moods: { flexDirection: 'row', gap: space.sm },
  mood: { flex: 1, minHeight: MIN_TOUCH, borderRadius: 14, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  spacer: { flexGrow: 1, minHeight: space.md },
  breathe: { flexDirection: 'row', alignItems: 'center', gap: space.md },
});
