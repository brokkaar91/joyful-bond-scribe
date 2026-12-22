import React, { useCallback, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';

import { Icon, useOnShow } from '@/components';
import { getSetting, saveDeepPauseSchedule, setDeepPauseScheduleEnabled } from '@/db/repositories';
import { tr, trCount } from '@/i18n';
import { timersTotal } from '@/lib/appTimers';
import { daysLabel, type DeepPauseSchedule } from '@/lib/deepPause';
import { effectiveSettings, type DoomscrollSettings } from '@/lib/doomscroll';
import { FIRMNESS_META } from '@/lib/firmness';
import { formatMinutes } from '@/lib/format';
import { activeSchedules } from '@/lib/premium';
import type { AppNow } from '@/lib/simple';
import { durationLabel } from '@/lib/slider';
import { syncNativeWatchLists } from '@/services/foregroundWatcher';
import { refuseLockedSchedule } from '@/services/strictGuard';
import { requirePremium } from '@/store/premium';
import { useSettings } from '@/store/settings';
import { space, useTheme } from '@/theme';

import { setClosedWhenUp, setGrant } from '../actions';
import { hoursLabel } from '../simple/FocusSheet';
import { Group, Row, SwitchRow } from '../ui/Rows';
import type { Now } from '../useNow';
import { MinutesRow } from './Limits';
import StepShield from './StepShield';

const go = (href: string) => () => router.push(href as never);

/**
 * The three steps of version Regels, from light to firm: pause, limit, block.
 * For all apps, or with `app` what they mean for that one.
 */
export default function Steps({ now, app, onNew }: { now: Now; app?: AppNow; onNew?: () => void }) {
  const { c, t } = useTheme();
  const settings = useSettings();
  const [scroll, setScroll] = useState<Partial<DoomscrollSettings> | null>(null);
  useOnShow(
    useCallback(() => {
      void getSetting<Partial<DoomscrollSettings> | null>('doomscroll', null).then(setScroll);
    }, []),
  );

  const chosen = now.chosen.map((a) => a.package);
  const counted = Object.fromEntries(Object.entries(settings.appTimers).filter(([p]) => chosen.includes(p)));
  const total = timersTotal(counted);
  const running = new Set(activeSchedules(now.schedules, now.entitled).map((s) => s.id));

  async function toggle(s: DeepPauseSchedule, on: boolean) {
    if (!on && refuseLockedSchedule(s)) return;
    if (on && now.schedules.some((x) => x.enabled) && !now.entitled && !requirePremium('schedules')) return;
    await setDeepPauseScheduleEnabled(s.id, on);
    await syncNativeWatchLists();
    await now.reload();
  }
  /** On an app's own page the switch is about that app in the block. */
  async function include(s: DeepPauseSchedule, pkg: string, on: boolean) {
    if (!on && refuseLockedSchedule(s)) return;
    await saveDeepPauseSchedule({ ...s, packages: on ? [...s.packages, pkg] : s.packages.filter((p) => p !== pkg) });
    await syncNativeWatchLists();
    await now.reload();
  }
  function when(s: DeepPauseSchedule): string {
    const parts = [`${daysLabel(s.days)}, ${hoursLabel(s)}`];
    if (s.unbreakable) parts.push(tr('strict'));
    if (app && !s.enabled) parts.push(tr('off'));
    if (s.enabled && !running.has(s.id)) parts.push(tr('rests'));
    return parts.join(' · ');
  }

  const scrollText = settings.isModuleOn('doomscroll')
    ? tr('After {time} of scrolling', { time: formatMinutes(effectiveSettings(scroll, now.entitled).afterMin) })
    : tr('Off');

  return (
    <View style={styles.steps}>
      <Step fill={0} title={tr('Pause')} detail={app ? tr('When you open it') : tr('When you open an app')}>
        <Group glass>
          <Row
            title={tr('Take a breath')}
            detail={settings.isModuleOn('scroll') ? tr('Every time · {how}', { how: FIRMNESS_META[settings.firmness.scroll].label.toLowerCase() }) : tr('Off')}
            chevron
            onPress={go('/settings/modules')}
          />
        </Group>
      </Step>

      <Step fill={0.5} title={tr('Limit')} detail={tr('When it’s enough')}>
        <Group glass>
          {app ? (
            <MinutesRow title={tr('App limit')} grant={app.grant} name={app.label} onChange={(m) => void setGrant(app.packageName, m === 0 ? 'free' : m)} />
          ) : (
            <Row
              title={tr('App limit')}
              detail={total > 0 ? tr('{time} a day, together', { time: durationLabel(total) }) : tr('Not set yet')}
              chevron
              onPress={go('/settings/budget')}
            />
          )}
          {app && typeof app.grant === 'number' ? (
            <SwitchRow
              title={tr('Closed when your time is up')}
              detail={tr('Off, you get a longer pause')}
              value={now.entitled && now.whenUp.includes(app.packageName)}
              onChange={(on) => {
                if (on && !requirePremium('strict')) return;
                void setClosedWhenUp([app.packageName], on);
              }}
            />
          ) : null}
          <Row title={tr('Scroll limit')} detail={scrollText} chevron onPress={go('/settings/doomscroll')} />
        </Group>
      </Step>

      <Step fill={1} title={tr('Block')} detail={app ? tr('When it has to stay closed') : tr('When they have to stay closed')} last>
        <Group glass>
          {now.schedules.map((s) => (
            <SwitchRow
              key={s.id}
              title={s.label}
              detail={when(s)}
              value={app ? s.packages.includes(app.packageName) : s.enabled}
              onChange={(on) => void (app ? include(s, app.packageName, on) : toggle(s, on))}
              onPress={() => router.push({ pathname: '/settings/block-editor', params: { id: s.id } })}
            />
          ))}
          {app ? (
            <SwitchRow
              title={tr('Always closed')}
              detail={tr('In an emergency you can always open it')}
              value={app.grant === 'closed'}
              onChange={(on) => void setGrant(app.packageName, on ? 'closed' : 'free')}
            />
          ) : (
            <Row
              title={tr('Site block')}
              detail={now.sites.length === 0 ? tr('Websites in your browser') : now.entitled ? trCount(now.sites.length, '{n} website, always closed', '{n} websites, always closed') : tr('Rests')}
              chevron
              onPress={go('/proef/sites')}
            />
          )}
        </Group>
        {onNew ? (
          <Pressable accessibilityRole="button" onPress={onNew} style={({ pressed }) => [styles.plus, { opacity: pressed ? 0.7 : 1 }]}>
            <Icon name="plus" size={18} color={c.accent} strokeWidth={2.4} />
            <Text style={[t.button, { color: c.textPrimary }]}>{tr('New block')}</Text>
          </Pressable>
        ) : null}
      </Step>
    </View>
  );
}

function Step({ fill, title, detail, last = false, children }: { fill: 0 | 0.5 | 1; title: string; detail: string; last?: boolean; children: React.ReactNode }) {
  const { c, t } = useTheme();
  return (
    <View style={styles.step}>
      <View style={styles.side}>
        <StepShield fill={fill} />
        {last ? null : <View style={styles.line} />}
      </View>
      <View style={styles.main}>
        <View>
          <Text accessibilityRole="header" style={[t.title, { fontSize: 20, lineHeight: 24, color: c.textPrimary }]}>{title}</Text>
          <Text style={[t.body, { fontSize: 14, lineHeight: 19, color: c.textSecondary }]}>{detail}</Text>
        </View>
        {children}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  steps: { gap: 0 },
  step: { flexDirection: 'row', gap: space.md },
  side: { width: 38, alignItems: 'center' },
  line: { flex: 1, width: 2, backgroundColor: 'rgba(154,92,246,0.55)' },
  main: { flex: 1, gap: 9, paddingBottom: space.lg },
  plus: {
    minHeight: 50,
    borderRadius: 18,
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: 'rgba(255,255,255,0.28)',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: space.sm,
  },
});
