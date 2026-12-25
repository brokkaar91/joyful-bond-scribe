import React, { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';

import { AppIcon, GlassCard, Icon, SettingsScreen, TextButton, Toggle, type IconName } from '@/components';
import { listHardBlockRules, saveDeepPauseSchedule } from '@/db/repositories';
import { onlySeparate } from '@/deal/onlySeparate';
import { tr } from '@/i18n';
import { stepTimer, suggestedTimer, timersTotal } from '@/lib/appTimers';
import { daysLabel, type DeepPauseSchedule } from '@/lib/deepPause';
import { formatClock, formatHours, formatMinutes } from '@/lib/format';
import { ruleInForce } from '@/lib/hardBlock';
import { withApp } from '@/lib/rulesView';
import { openAgainToday } from '@/services/doneForToday';
import { syncNativeWatchLists } from '@/services/foregroundWatcher';
import { refuseLockedSchedule } from '@/services/strictGuard';
import { useApps } from '@/simple/useApps';
import { useSettings } from '@/store/settings';
import { useUsage } from '@/store/usage';
import { MIN_TOUCH, space, useTheme } from '@/theme';

const VIOLET = '#C4B5FD';
const GREEN = '#6EE7B7';
const BLUE = '#7DD3FC';

/**
 * One app, and everything that holds for it (docs/EENVOUDIG.md). Questions in
 * plain words; the feature's name stands small above them. A change holds at once.
 */
function OneApp() {
  const { c, t } = useTheme();
  const { pkg = '' } = useLocalSearchParams<{ pkg?: string }>();
  const apps = useApps();
  const settings = useSettings();
  const usage = useUsage();
  const row = apps.rows.find((r) => r.pkg === pkg);
  const [strictLimit, setStrictLimit] = useState(false);

  useEffect(() => {
    void listHardBlockRules().then((rules) => setStrictLimit(rules.some((r) => r.trigger === 'over-budget-1h' && ruleInForce(r, new Date()))));
  }, []);

  if (!row) {
    return (
      <SettingsScreen backLabel={tr('Rules')} title={tr('Your apps')}>
        {apps.ready ? <TextButton label={tr('Add or remove apps')} onPress={() => router.replace('/settings/apps')} /> : null}
      </SettingsScreen>
    );
  }
  const usual = Math.round(apps.usual[pkg] ?? 0);
  const name = row.label;

  async function setLimit(minutes: number) {
    const timers = { ...settings.appTimers, [pkg]: minutes };
    await settings.setAppTimers(timers);
    await usage.saveBudget(timersTotal(timers));
  }
  async function setBlock(s: DeepPauseSchedule, on: boolean) {
    if (refuseLockedSchedule(s)) return;
    await saveDeepPauseSchedule(withApp(s, pkg, on));
    await syncNativeWatchLists();
    await apps.reload();
  }

  const step = (sign: '−' | '+', label: string, next: number, off = false) => (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: off }}
      disabled={off}
      onPress={() => void setLimit(next)}
      style={({ pressed }) => [styles.step, { borderColor: c.glassBorder, backgroundColor: c.glass, opacity: off ? 0.35 : pressed ? 0.6 : 1 }]}
    >
      <Text style={[t.title, { fontSize: 26, lineHeight: 30, color: c.textPrimary }]}>{sign}</Text>
    </Pressable>
  );

  return (
    <SettingsScreen backLabel={tr('Rules')} title={name} headerRight={<AppIcon packageName={pkg} label={name} size={44} />}>
      {row.doneUntil ? (
        <GlassCard style={[styles.card, { backgroundColor: c.violetTint, borderColor: c.violetBorder }]}>
          <Text style={[t.heading, { color: c.textPrimary }]}>{tr('Done for today · until {time}', { time: formatClock(new Date(row.doneUntil)) })}</Text>
          <TextButton label={tr('Open again')} onPress={() => void openAgainToday(pkg).then(apps.reload)} />
        </GlassCard>
      ) : null}

      <GlassCard style={styles.card}>
        <Kicker icon="bars" color={VIOLET} text={tr('App limit')} />
        <Text style={[t.heading, styles.question, { color: c.textPrimary }]}>{tr('How long do you want in {app}?', { app: name })}</Text>
        {row.limit > 0 ? (
          <>
            <View style={styles.steps}>
              {step('−', tr('Less time for {app}', { app: name }), stepTimer(row.limit, -1), stepTimer(row.limit, -1) === row.limit)}
              <View style={{ flex: 1, alignItems: 'center' }} accessible accessibilityLabel={tr('{app}: {min} minutes a day', { app: name, min: row.limit })}>
                <Text style={[t.numeric, { fontSize: 34, lineHeight: 40, color: c.textPrimary }]}>{formatMinutes(row.limit)}</Text>
                <Text style={[t.caption, { color: c.textSecondary }]}>{tr('a day')}</Text>
              </View>
              {step('+', tr('More time for {app}', { app: name }), stepTimer(row.limit, 1), stepTimer(row.limit, 1) === row.limit)}
            </View>
            <Text style={[t.body, styles.small, { color: c.textSecondary }]}>
              {usual > 0
                ? tr('Before, it was {usual} a day. When your time is up, you get a longer pause.', { usual: formatMinutes(usual) })
                : tr('When your time is up, you get a longer pause.')}
            </Text>
            <TextButton label={tr('No limit')} onPress={() => void setLimit(0)} />
          </>
        ) : (
          <>
            <Text style={[t.body, styles.small, { color: c.textSecondary }]}>{tr('Now there is no limit.')}</Text>
            <TextButton label={tr('Set {time} a day', { time: formatMinutes(suggestedTimer(usual)) })} onPress={() => void setLimit(suggestedTimer(usual))} />
          </>
        )}
        {strictLimit ? (
          <Text style={[t.caption, { color: c.amber }]}>{tr('Your strict rule keeps today’s limit until tomorrow, so it can’t be undone in a weak moment.')}</Text>
        ) : null}
      </GlassCard>

      <GlassCard style={styles.card}>
        <Kicker icon="moon" color={BLUE} text={tr('App block')} />
        <Text style={[t.heading, styles.question, { color: c.textPrimary }]}>{tr('When should {app} be closed?', { app: name })}</Text>
        {apps.schedules.map((s) => (
          <View key={s.id} style={[styles.row, { borderTopColor: c.hairline }]}>
            <View style={{ flex: 1, gap: 2 }}>
              <Text style={[t.bodyMedium, { color: c.textPrimary }]}>{s.label}</Text>
              <Text style={[t.caption, { color: c.textSecondary }]}>{`${formatHours(s.fromHour, s.toHour)} · ${daysLabel(s.days)}`}</Text>
            </View>
            <Toggle value={s.enabled && s.packages.includes(pkg)} label={s.label} onChange={(on) => void setBlock(s, on)} />
          </View>
        ))}
        <TextButton label={tr('Add a time')} onPress={() => router.push('/settings/block-editor')} />
      </GlassCard>

      <GlassCard style={styles.card}>
        <Text style={[t.heading, styles.question, { color: c.textPrimary }]}>{tr('This happens by itself')}</Text>
        <Auto icon="shield" color={VIOLET} name={tr('Pause')} text={tr('You take a breath before it opens.')} href="/settings/modules" />
        <Auto
          icon="wave"
          color={GREEN}
          name={tr('Scroll limit')}
          text={settings.isModuleOn('doomscroll') ? tr('You get a pause when you scroll for a long time.') : tr('Off')}
          href="/settings/doomscroll"
        />
      </GlassCard>
    </SettingsScreen>
  );
}

function Kicker({ icon, color, text }: { icon: IconName; color: string; text: string }) {
  const { t } = useTheme();
  return (
    <View style={styles.kicker}>
      <Icon name={icon} size={16} color={color} />
      <Text style={[t.caption, { fontWeight: '700', color }]}>{text}</Text>
    </View>
  );
}

function Auto({ icon, color, name, text, href }: { icon: IconName; color: string; name: string; text: string; href: '/settings/modules' | '/settings/doomscroll' }) {
  const { c, t } = useTheme();
  return (
    <Pressable accessibilityRole="button" onPress={() => router.push(href)} style={[styles.row, { borderTopColor: c.hairline }]}>
      <Icon name={icon} size={20} color={color} />
      <View style={{ flex: 1, gap: 2 }}>
        <Text style={[t.bodyMedium, { color: c.textPrimary }]}>{name}</Text>
        <Text style={[t.caption, { color: c.textSecondary }]}>{text}</Text>
      </View>
      <Icon name="chev" size={18} color={c.textSecondary} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: { gap: space.md, borderRadius: 24 },
  kicker: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  question: { fontSize: 20, lineHeight: 26, marginTop: -6 },
  small: { fontSize: 15, lineHeight: 21 },
  steps: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  step: { width: 56, height: 56, borderRadius: 28, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  row: { minHeight: MIN_TOUCH + 12, flexDirection: 'row', alignItems: 'center', gap: space.md, borderTopWidth: 1, paddingTop: space.sm },
});

export default onlySeparate(OneApp, ({ pkg = '' }) => ({ pathname: '/deal', params: { pkg } }));
