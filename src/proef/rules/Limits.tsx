import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';

import { AppIcon, GlassButton, SettingsScreen, UsageAccessNotice, useNeedsUsageAccess } from '@/components';
import { tr } from '@/i18n';
import { formatMinutes } from '@/lib/format';
import { dayLeft, stepMinutes, whenUpChoice } from '@/lib/rules';
import type { Grant } from '@/lib/simple';
import { durationLabel } from '@/lib/slider';
import { requirePremium } from '@/store/premium';
import { MIN_TOUCH, space, useTheme } from '@/theme';

import { setClosedWhenUp, setGrant } from '../actions';
import { Group, GroupLabel } from '../ui/Rows';
import { useNow } from '../useNow';

/** Version Regels: minutes a day per app, and what happens when they are up. Every tap holds at once. */
export default function Limits() {
  const { c, t } = useTheme();
  const now = useNow();
  const needsUsage = useNeedsUsageAccess();
  const limited = now.rows.filter((r) => !r.resting && typeof r.grant === 'number');
  const { total } = dayLeft(now.rows);
  const choice = whenUpChoice(limited, now.entitled ? now.whenUp : []);

  function whenUp(on: boolean) {
    if (on && !requirePremium('strict')) return;
    void setClosedWhenUp(limited.map((r) => r.packageName), on);
  }

  return (
    <SettingsScreen backLabel={tr('Rules')} title={tr('App limit')}>
      {needsUsage ? <UsageAccessNotice what={tr('your usual time per app')} /> : null}
      {now.rows.length === 0 ? (
        now.ready ? (
          <>
            <Text style={[t.body, { color: c.textSecondary }]}>{tr('Choose an app first.')}</Text>
            <GlassButton label={tr('Choose apps')} onPress={() => router.push('/settings/apps')} />
          </>
        ) : null
      ) : (
        <>
          <View>
            <Text style={[t.display, { fontSize: 36, lineHeight: 42, color: c.textPrimary }]}>{total > 0 ? durationLabel(total) : tr('No limit')}</Text>
            <Text style={[t.body, { fontSize: 15, color: c.textSecondary }]}>{tr('a day, together')}</Text>
          </View>
          <Group glass>
            {now.rows.map((r) => (
              <MinutesRow
                key={r.packageName}
                title={r.label}
                name={r.label}
                grant={r.grant}
                resting={r.resting}
                leading={<AppIcon packageName={r.packageName} label={r.label} size={32} />}
                onChange={(m) => void setGrant(r.packageName, m === 0 ? 'free' : m)}
              />
            ))}
          </Group>
          {limited.length > 0 ? (
            <>
              <GroupLabel>{tr('Is your time up?')}</GroupLabel>
              {choice === 'mixed' ? <Text style={[t.body, { fontSize: 14, marginTop: -space.xs, marginLeft: space.xs, color: c.link }]}>{tr('Different per app')}</Text> : null}
              <View accessibilityRole="radiogroup" style={{ gap: space.md }}>
                <Choice title={tr('A longer pause')} detail={tr('You can still choose after it')} on={choice === 'pause'} onPress={() => whenUp(false)} />
                <Choice title={tr('Closed for today')} detail={tr('In an emergency it can always open')} on={choice === 'closed'} onPress={() => whenUp(true)} />
              </View>
            </>
          ) : null}
        </>
      )}
    </SettingsScreen>
  );
}

/** One app's minutes with − and +, five at a time; under five is no limit. */
export function MinutesRow({ title, name, grant, resting = false, leading, onChange }: { title: string; name: string; grant: Grant; resting?: boolean; leading?: React.ReactNode; onChange: (minutes: number) => void }) {
  const { c, t } = useTheme();
  const minutes = typeof grant === 'number' ? grant : 0;
  const text = resting ? tr('Rests. Free covers 3 apps') : grant === 'closed' ? tr('Always closed') : minutes === 0 ? tr('No limit') : tr('{time} a day', { time: formatMinutes(minutes) });
  const button = (d: 1 | -1) => {
    const next = stepMinutes(minutes, d);
    const off = next === minutes;
    return (
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={d < 0 ? tr('{app}: less time', { app: name }) : tr('{app}: more time', { app: name })}
        accessibilityValue={{ text }}
        accessibilityState={{ disabled: off }}
        disabled={off}
        onPress={() => onChange(next)}
        style={({ pressed }) => [styles.step, { borderColor: c.glassBorder, opacity: off ? 0.35 : pressed ? 0.6 : 1 }]}
      >
        <Text style={[t.button, { fontSize: 21, lineHeight: 26, color: c.textPrimary }]}>{d < 0 ? '−' : '+'}</Text>
      </Pressable>
    );
  };
  return (
    <View style={styles.row}>
      {leading}
      <View style={{ flex: 1 }}>
        <Text numberOfLines={1} style={[t.heading, { lineHeight: 20, color: c.textPrimary }]}>{title}</Text>
        <Text style={[t.body, { fontSize: 14, lineHeight: 18, color: c.textSecondary }]}>{text}</Text>
      </View>
      {grant === 'closed' || resting ? null : (
        <>
          {button(-1)}
          {button(1)}
        </>
      )}
    </View>
  );
}

function Choice({ title, detail, on, onPress }: { title: string; detail: string; on: boolean; onPress: () => void }) {
  const { c, t } = useTheme();
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityState={{ checked: on }}
      accessibilityLabel={`${title}. ${detail}`}
      onPress={onPress}
      style={[styles.choice, { backgroundColor: on ? c.accentTint : c.glass, borderColor: on ? c.accent : c.glassBorder }]}
    >
      <Text style={[t.heading, { fontSize: 17, color: c.textPrimary }]}>{title}</Text>
      <Text style={[t.body, { fontSize: 14, lineHeight: 19, color: c.textSecondary }]}>{detail}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: { minHeight: 62, flexDirection: 'row', alignItems: 'center', gap: space.md, paddingHorizontal: 14, paddingVertical: 7 },
  step: { width: MIN_TOUCH, height: MIN_TOUCH, borderRadius: MIN_TOUCH / 2, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  choice: { gap: 3, paddingVertical: 14, paddingHorizontal: space.base, borderRadius: 20, borderWidth: 1 },
});
