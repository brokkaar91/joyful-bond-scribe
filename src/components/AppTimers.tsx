import React from 'react';
import { Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';

import { IPHONE } from '@/config/phone';
import { stepTimer, suggestedTimer, timeBackFromTimers, timersTotal, type AppTimers as Timers } from '@/lib/appTimers';
import { formatDecimal, formatDuration, formatMinutes, sizeToFit } from '@/lib/format';
import { MIN_TOUCH, space, useTheme } from '@/theme';
import { tr } from '@/i18n';

import AppIcon from './AppIcon';
import AppName from './AppName';
import Icon from './Icon';
import GlassCard from './GlassCard';
import { useNeedsUsageAccess } from './UsageAccessNotice';

const MINT_TEXT = '#6EE7B7';

export type TimerApp = { packageName: string; label: string };

/**
 * GM1 (Geoff, 2026-09-29): a timer per app, and above them the time back a
 * week they add up to. Change one timer and the green number moves with it.
 * Used in onboarding and in Settings → App timers.
 */
export default function AppTimers({
  apps,
  usual,
  timers,
  age,
  onChange,
  onRemove,
}: {
  apps: TimerApp[];
  /** The usual minutes a day per app, from the week before ScreenLimit. */
  usual: Record<string, number>;
  timers: Timers;
  age: number;
  onChange: (timers: Timers) => void;
  /** Take an app off the list (onboarding). Without it, ✕ only takes the limit off and the app stays. */
  onRemove?: (packageName: string) => void;
}) {
  const { c, t } = useTheme();
  const back = timeBackFromTimers(timers, usual, age);
  const total = timersTotal(timers);
  // An iPhone that keeps the minutes to itself never measures anything here.
  const unknown = useNeedsUsageAccess() && IPHONE;

  return (
    <View style={styles.wrap}>
      {unknown ? null : (
      <GlassCard style={[styles.hero, { borderColor: 'rgba(110,231,183,0.3)', backgroundColor: 'rgba(52,211,153,0.12)' }]}>
        <Text style={[t.label, { color: c.textMuted }]}>{tr('Your time back')}</Text>
        {back.measured ? (
          <>
            <View style={styles.heroRow} accessible accessibilityLabel={tr('{time} a week back', { time: formatDuration(back.weekly) })}>
              <Text style={[t.numeric, styles.heroNumber, { color: MINT_TEXT }]}>{formatDuration(back.weekly)}</Text>
              <Text style={[t.body, { color: c.textSecondary }]}>{tr('a week back')}</Text>
            </View>
            <View style={styles.stats}>
              <Stat label={tr('A day')} value={back.daily < 100 ? tr('{m} min', { m: Math.round(back.daily) }) : formatMinutes(back.daily)} sub={tr('back')} />
              <Stat label={tr('A year')} value={tr('{h} h', { h: back.yearlyHours })} sub={tr('≈ {days} days', { days: formatDecimal(back.yearlyHours / 24) })} />
              <Stat label={tr('By age 80')} value={tr('{years} yr', { years: formatDecimal(back.yearsBy80) })} sub={tr('of waking life')} strong />
            </View>
          </>
        ) : (
          <Text style={[t.body, { color: c.textSecondary }]}>
            {tr('Your phone has no usage history yet. We’ll show your time back after a few days.')}
          </Text>
        )}
      </GlassCard>
      )}

      <GlassCard style={styles.list} padded={false}>
        {apps.map((app, i) => {
          const timer = timers[app.packageName] ?? 0;
          const u = Math.round(usual[app.packageName] ?? 0);
          const saved = back.perApp[app.packageName] ?? 0;
          return (
            <View key={app.packageName} style={[styles.row, i > 0 && { borderTopWidth: 1, borderTopColor: 'rgba(255,255,255,0.08)' }]}>
              <View style={styles.top}>
              <AppIcon packageName={app.packageName} label={app.label} size={36} />
              <View style={styles.mid}>
                <AppName packageName={app.packageName} label={app.label} numberOfLines={1} style={[t.bodyMedium, { fontSize: 15, color: c.textPrimary }]} />
                {unknown ? null : (
                <Text style={[t.caption, { color: c.textMuted }]}>
                  {u > 0 ? tr('usually {min} min', { min: u }) : tr('not measured yet')}
                  {timer > 0 && saved > 0 ? <Text style={{ color: MINT_TEXT, fontWeight: '700' }}>{` · ${tr('+{min} min back', { min: saved })}`}</Text> : null}
                </Text>
                )}
              </View>
              {onRemove || timer > 0 ? (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={tr('No limit for {app}: take it off', { app: app.label })}
                  onPress={() => (onRemove ? onRemove(app.packageName) : onChange({ ...timers, [app.packageName]: 0 }))}
                  hitSlop={6}
                  style={({ pressed }) => [styles.remove, { opacity: pressed ? 0.5 : 1 }]}
                >
                  <Icon name="close" size={16} color={c.textMuted} />
                </Pressable>
              ) : null}
              </View>
              <View style={styles.steps}>
              {timer > 0 ? (
                <>
                  <Step label={tr('Less time for {app}', { app: app.label })} sign="−" onPress={() => onChange({ ...timers, [app.packageName]: stepTimer(timer, -1) })} />
                  <Text
                    accessibilityLabel={tr('{app}: {min} minutes a day', { app: app.label, min: timer })}
                    style={[t.numeric, styles.value, { color: c.textPrimary }]}
                  >
                    {tr('{m} min', { m: timer })}
                  </Text>
                  <Step label={tr('More time for {app}', { app: app.label })} sign="+" onPress={() => onChange({ ...timers, [app.packageName]: stepTimer(timer, 1) })} />
                </>
              ) : (
                <>
                  <Text style={[t.caption, { color: c.textSecondary }]}>{tr('No limit')}</Text>
                  <Step label={tr('Set a limit for {app}', { app: app.label })} sign="+" onPress={() => onChange({ ...timers, [app.packageName]: suggestedTimer(u) })} />
                </>
              )}
              </View>
            </View>
          );
        })}
        <View style={[styles.together, { borderTopColor: 'rgba(110,231,183,0.35)' }]}>
          <Text style={[t.caption, { color: c.textSecondary }]}>{tr('Together')}</Text>
          <Text style={[t.bodyMedium, { fontSize: 14, color: c.textPrimary, flexShrink: 1, textAlign: 'right' }]}>
            {back.measured
              ? tr('{limit} a day instead of {usual}', { limit: formatMinutes(total), usual: formatMinutes(back.usualDaily) })
              : tr('{limit} a day', { limit: formatMinutes(total) })}
          </Text>
        </View>
      </GlassCard>
    </View>
  );
}

function Stat({ label, value, sub, strong = false }: { label: string; value: string; sub: string; strong?: boolean }) {
  const { c, t } = useTheme();
  const { width } = useWindowDimensions();
  const room = (width - 94) / 3 - 22; // three tiles next to each other in the card
  return (
    <View style={[styles.stat, { backgroundColor: strong ? 'rgba(52,211,153,0.16)' : 'rgba(255,255,255,0.06)' }]}>
      <Text style={[t.label, { fontSize: 10, color: c.textMuted }]}>{label}</Text>
      <Text style={[t.numeric, { fontSize: sizeToFit(value, 20, room), lineHeight: 24, color: strong ? MINT_TEXT : c.textPrimary }]}>{value}</Text>
      <Text style={[t.caption, { fontSize: 11, color: c.textMuted }]}>{sub}</Text>
    </View>
  );
}

function Step({ sign, label, onPress }: { sign: '−' | '+'; label: string; onPress: () => void }) {
  const { c, t } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      hitSlop={4}
      style={({ pressed }) => [styles.step, { borderColor: 'rgba(255,255,255,0.16)', opacity: pressed ? 0.6 : 1 }]}
    >
      <Text style={[t.heading, { fontSize: 20, lineHeight: 22, color: c.textPrimary }]}>{sign}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: space.md },
  remove: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center', marginRight: -8 },
  hero: { gap: space.sm, borderRadius: 22 },
  heroRow: { flexDirection: 'row', alignItems: 'baseline', gap: space.sm, flexWrap: 'wrap' },
  heroNumber: { fontSize: 44, lineHeight: 48 },
  stats: { flexDirection: 'row', gap: space.sm },
  stat: { flex: 1, gap: 2, borderRadius: 14, padding: 10 },
  list: { borderRadius: 22, paddingHorizontal: space.base, paddingVertical: 4 },
  // The name on its own line: next to the buttons it was cut off on a narrow phone.
  row: { gap: 6, paddingVertical: 12, minHeight: MIN_TOUCH },
  top: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  steps: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingLeft: 48 },
  mid: { flex: 1, minWidth: 0 },
  step: { width: MIN_TOUCH, height: MIN_TOUCH, borderRadius: 14, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  value: { minWidth: 76, textAlign: 'center', fontSize: 18 },
  together: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space.sm, paddingVertical: 12, borderTopWidth: 1, borderStyle: 'dashed' },
});
