import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { tr } from '@/i18n';
import { appName } from '@/lib/appName';
import { hourPhrase, pactTimers, PACT_REASONS, reasonPhrase, type Pact } from '@/lib/pact';
import { useSettings } from '@/store/settings';
import { useUsage } from '@/store/usage';
import { MIN_TOUCH, space, useTheme } from '@/theme';
import GlassCard from './GlassCard';
import Icon from './Icon';

/** "So I can…": the reason as big chips, under the sentence (PA1a). */
export function ReasonChips({ pact, onChange }: { pact: Pact; onChange: (next: Pact) => void }) {
  const { c, t } = useTheme();
  return (
    <GlassCard style={{ gap: space.md }}>
      <Text style={[t.label, { color: c.textMuted }]}>{tr('So I can…')}</Text>
      <View accessibilityRole="radiogroup" style={styles.chips}>
        {PACT_REASONS.map((r) => {
          const on = pact.reason === r;
          return (
            <Pressable
              key={r}
              accessibilityRole="radio"
              accessibilityState={{ selected: on }}
              onPress={() => onChange({ ...pact, reason: r })}
              style={[styles.chip, { backgroundColor: on ? c.textPrimary : 'transparent', borderColor: on ? c.textPrimary : 'rgba(255,255,255,0.2)' }]}
            >
              <Text style={[t.button, { fontSize: 14, color: on ? c.textOnAccent : c.textPrimary }]}>{reasonPhrase(r)}</Text>
            </Pressable>
          );
        })}
      </View>
    </GlassCard>
  );
}

/** What the pact turns into (PA1b): the timers, the evening block, the reason on every pause. */
export function PactTurnsInto({ pact }: { pact: Pact }) {
  const { c, t } = useTheme();
  const usual = useSettings((s) => s.baseline?.perAppDailyMinutes ?? {});
  const apps = useUsage((s) => s.apps);
  const timers = pactTimers(pact, usual);
  const timersText = pact.apps
    .map((p) => tr('{app} {min} min', { app: appName(p, apps.find((a) => a.package === p)?.label), min: timers[p] ?? 0 }))
    .join(' · ');
  const rows = [
    { title: timersText, sub: tr('App timers that add up to your limit') },
    ...(pact.closedFrom !== null
      ? [{ title: tr('Every evening {from} – {to}', { from: hourPhrase(pact.closedFrom), to: hourPhrase(pact.closedUntil) }), sub: tr('A block for these apps; calls and messages keep working') }]
      : []),
    { title: tr('Your reason on every pause'), sub: `“${reasonPhrase(pact.reason)}”` },
  ];
  return (
    <GlassCard style={{ gap: space.sm }}>
      {rows.map((r) => (
        <View key={r.title} style={styles.row}>
          <View style={[styles.mark, { backgroundColor: c.accent }]}>
            <Icon name="check" size={14} color={c.textOnAccent} strokeWidth={3} />
          </View>
          <View style={{ flex: 1, gap: 2 }}>
            <Text style={[t.bodyMedium, { color: c.textPrimary }]}>{r.title}</Text>
            <Text style={[t.caption, { color: c.textMuted }]}>{r.sub}</Text>
          </View>
        </View>
      ))}
    </GlassCard>
  );
}

const styles = StyleSheet.create({
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  chip: { minHeight: MIN_TOUCH, paddingHorizontal: space.base, borderRadius: MIN_TOUCH / 2, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center' },
  row: { flexDirection: 'row', alignItems: 'flex-start', gap: space.md, minHeight: MIN_TOUCH },
  mark: { width: 26, height: 26, borderRadius: 13, alignItems: 'center', justifyContent: 'center', marginTop: 2 },
});
