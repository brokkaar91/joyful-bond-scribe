import React, { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';

import { FEATURES } from '@/config/features';
import { AppPicker, Chip, GlassCard, Icon, SettingsScreen, Toggle, useNeedsUsageAccess } from '@/components';
import type { PickerApp } from '@/lib/appGroups';
import { categoryFor, isNeverPaused } from '@/data/apps';
import { perPackageDaily } from '@/lib/usage';
import { PauseLoopNative, type InstalledApp } from '@/native/PauseLoopNative';
import * as systemUsage from '@/services/usage';
import { FREE_LIMITS, activeApps, appsLeft } from '@/lib/premium';
import { syncAppTimers } from '@/services/appTimers';
import { syncNativeWatchLists } from '@/services/foregroundWatcher';
import { requirePremium, usePremium } from '@/store/premium';
import { useSettings } from '@/store/settings';
import { useUsage } from '@/store/usage';
import { space, useTheme } from '@/theme';
import { tr } from '@/i18n';

/** ScreenLimit itself never appears in its own list. */
const SELF = 'com.getscreenlimit.app';

/** Settings → Apps: which apps get a pause, and which get Think first. */
export default function AppsSettings() {
  const needsUsage = useNeedsUsageAccess();
  const { c, t } = useTheme();
  const usage = useUsage();
  const entitled = usePremium((s) => s.entitled);
  const before = useSettings((s) => s.baseline?.perAppDailyMinutes);
  const paused = activeApps(usage.apps, entitled, before ?? {});
  const left = appsLeft(usage.apps, entitled);
  const thinkFirstOn = useSettings((s) => s.isModuleOn('ai'));
  const setModule = useSettings((s) => s.setModule);

  // Toggles save as they are tapped, so leaving by Back must update the
  // detector too, not only the Done button.
  useEffect(() => () => void syncNativeWatchLists(), []);

  // Every app on the phone that can be opened from the home screen, with its
  // average over the last 7 full days, so any app can be added here — not
  // only the ones picked during setup.
  const [installed, setInstalled] = useState<InstalledApp[]>([]);
  const [average, setAverage] = useState<Record<string, number>>({});
  useEffect(() => {
    void Promise.all([PauseLoopNative.getInstalledApps(), systemUsage.completeDays(7)]).then(([apps, days]) => {
      setInstalled(apps);
      setAverage(perPackageDaily(days));
    });
  }, []);
  // Every app: the ones ScreenLimit already knows (chosen or not) and every
  // other app on the phone, in one grouped list.
  const known = new Set(usage.apps.map((a) => a.package));
  const all: PickerApp[] = [
    ...usage.apps.map((a) => ({ packageName: a.package, label: a.label })),
    ...installed
      .filter((a) => !known.has(a.packageName) && !isNeverPaused(a.packageName) && a.packageName !== SELF)
      .map((a) => ({ packageName: a.packageName, label: a.label })),
  ];
  const selected = new Set(usage.apps.filter((a) => a.selected).map((a) => a.package));

  /** Switch one app on or off; an app ScreenLimit did not know yet is added, switched on. */
  async function setApp(app: PickerApp, on: boolean) {
    const row = usage.apps.find((a) => a.package === app.packageName);
    if (!row) {
      if (on) await usage.addApp({ packageName: app.packageName, label: app.label });
    } else if (row.selected !== on) {
      await usage.toggleApp(app.packageName);
    }
    // A newly chosen app gets a timer; one switched off stops counting.
    await syncAppTimers(average);
  }

  function toggle(app: PickerApp) {
    const on = !selected.has(app.packageName);
    // Free: three apps with a pause; Think first for AI apps is never limited.
    if (on && categoryFor(app.packageName) !== 'ai' && left === 0 && !requirePremium('apps')) return;
    void setApp(app, on);
  }

  function toggleGroup(apps: PickerApp[], on: boolean) {
    const adding = apps.filter((a) => !selected.has(a.packageName) && categoryFor(a.packageName) !== 'ai');
    if (on && adding.length > left && !requirePremium('apps')) return;
    void (async () => {
      for (const app of apps) await setApp(app, on);
    })();
  }

  return (
    <SettingsScreen help="apps"
      backLabel={tr('Settings')}
      title={tr('Your apps')}
      subtitle={FEATURES.ai ? tr('Tick the apps that get a pause. AI apps get Think first.') : tr('Tick the apps that get a pause.')}
      saveLabel={tr('Done')}
      onSave={() => {
        void syncNativeWatchLists();
        router.back();
      }}
    >
      {FEATURES.ai ? (
        <GlassCard style={styles.think}>
          <Icon name="bulb" size={22} color="#D8B4FE" />
          <View style={{ flex: 1, gap: 2 }}>
            <Text style={[t.heading, { color: c.textPrimary }]}>{tr('Think first')}</Text>
            <Text style={[t.caption, { color: c.textSecondary }]}>
              {thinkFirstOn
                ? tr('A short question before AI apps open.')
                : tr('Off: AI apps open without a question.')}
            </Text>
          </View>
          <Toggle
            value={thinkFirstOn}
            label={tr('Think first before AI apps')}
            onChange={(v) => void setModule('ai', v).then(() => syncNativeWatchLists())}
          />
        </GlassCard>
      ) : null}

      {!entitled ? (
        <Text style={[t.caption, { color: c.textSecondary }]}>
          {left > 0
            ? tr('Free: {max} apps, {left} left. With Premium, every app. Apps marked “Resting” wait for Premium.', {
                max: FREE_LIMITS.scrollApps,
                left,
              })
            : tr('Free: {max} apps. With Premium, every app. Apps marked “Resting” wait for Premium.', {
                max: FREE_LIMITS.scrollApps,
              })}
        </Text>
      ) : null}

      <AppPicker
        apps={all}
        selected={selected}
        onToggle={toggle}
        onToggleGroup={toggleGroup}
        minutes={needsUsage ? {} : average}
        {...(needsUsage ? {} : { minutesSuffix: tr('a day') })}
        trailing={(app) =>
          selected.has(app.packageName) && !paused.has(app.packageName) ? <Chip label={tr('Resting')} tone="warning" /> : null
        }
      />

      <Text style={[t.caption, { color: c.textMuted }]}>
        {tr('Messages, calls, maps and banking are never paused, whatever you pick here.')}
      </Text>
    </SettingsScreen>
  );
}


const styles = StyleSheet.create({
  think: { flexDirection: 'row', alignItems: 'center', gap: space.md },
});
