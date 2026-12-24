import React, { useEffect, useMemo, useState } from 'react';
import { Alert, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';

import { Chip, GlassButton, RankedAppList, GlassCard, Icon, SettingsScreen, Toggle, useNeedsUsageAccess } from '@/components';
import { toRanked, type PickerApp } from '@/lib/appGroups';
import { categoryFor, isNeverPaused } from '@/data/apps';
import { appName } from '@/lib/appName';
import { perPackageDaily } from '@/lib/usage';
import { PauseLoopNative, type InstalledApp } from '@/native/PauseLoopNative';
import { pickApps, usePicksInAppleList } from '@/services/appPicker';
import * as systemUsage from '@/services/usage';
import { NO_FREE_APP, activeApps } from '@/lib/premium';
import { syncAppTimers } from '@/services/appTimers';
import { moveBlocksToFreeApp } from '@/services/blocks';
import { syncNativeWatchLists } from '@/services/foregroundWatcher';
import { requirePremium, usePremium } from '@/store/premium';
import { useSettings } from '@/store/settings';
import { FEATURES } from '@/config/features';
import { useAppIcons } from '@/store/icons';
import { useLostApps } from '@/store/lostApps';
import { useUsage } from '@/store/usage';
import { space, useTheme } from '@/theme';
import { tr } from '@/i18n';

/** ScreenLimit itself never appears in its own list. */
const SELF = 'com.getscreenlimit.app';

/** Settings → Apps: which apps get a pause, and which get Think first. */
export default function AppsSettings() {
  const needsUsage = useNeedsUsageAccess();
  const inAppleList = usePicksInAppleList();
  const lost = useLostApps((s) => s.ids);
  const { c, t } = useTheme();
  const usage = useUsage();
  const entitled = usePremium((s) => s.entitled);
  const before = useSettings((s) => s.baseline?.perAppDailyMinutes);
  const freeApp = useSettings((s) => s.freeApp);
  const setFreeApp = useSettings((s) => s.setFreeApp);
  const paused = activeApps(usage.apps, entitled, before ?? {}, freeApp);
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
  const all = useMemo<PickerApp[]>(() => {
    const known = new Set(usage.apps.map((a) => a.package));
    // A name iOS draws needs an app that is still on this iPhone.
    const there = new Set(installed.map((a) => a.packageName));
    return [
      ...usage.apps
        .filter((a) => !inAppleList || ((a.selected || there.has(a.package)) && !lost.includes(a.package)))
        .map((a) => ({ packageName: a.package, label: a.label })),
      ...installed
        .filter((a) => !known.has(a.packageName) && !isNeverPaused(a.packageName) && a.packageName !== SELF)
        .map((a) => ({ packageName: a.packageName, label: a.label })),
    ];
  }, [usage.apps, installed, inAppleList, lost]);
  const selected = new Set(usage.apps.filter((a) => a.selected && !lost.includes(a.package)).map((a) => a.package));
  const categories = useAppIcons((s) => s.categories);
  const ranked = useMemo(() => toRanked(all, needsUsage ? {} : average, categories), [all, needsUsage, average, categories]);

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
    const pkg = app.packageName;
    // Think first for AI apps is never limited.
    if (entitled || categoryFor(pkg) === 'ai') return void setApp(app, !selected.has(pkg));

    // Free: one app with a pause, and always the one you pick.
    if (paused.has(pkg)) {
      void setFreeApp(NO_FREE_APP).then(() => setApp(app, false));
      return;
    }
    const current = usage.apps.find((a) => paused.has(a.package) && a.category !== 'ai');
    const pick = () =>
      void setFreeApp(pkg)
        .then(() => setApp(app, true))
        .then(() => moveBlocksToFreeApp(current?.package ?? null, pkg));
    if (!current) return pick();
    const name = appName(pkg, app.label);
    Alert.alert(
      tr('One app is free'),
      tr('Now that is {current}. Pause {app} instead, or pause them all with Premium?', { current: appName(current.package, current.label), app: name }),
      [
        { text: tr('Cancel'), style: 'cancel' },
        { text: tr('All of them'), onPress: () => requirePremium('apps') },
        { text: tr('{app} instead', { app: name }), onPress: pick },
      ],
      { cancelable: true },
    );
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
          {tr('One app is free, for as long as you like. With Premium you pause them all; apps marked “Resting” wait for that.')}
        </Text>
      ) : null}

      {inAppleList ? <GlassButton label={tr('Choose apps')} onPress={() => void pickApps()} /> : null}

      <RankedAppList
        apps={ranked}
        folds={!inAppleList}
        selected={entitled ? selected : paused}
        measured={!needsUsage}
        note={false}
        onToggle={(pkg) => {
          const app = all.find((a) => a.packageName === pkg);
          if (app) toggle(app);
        }}
        trailing={(app) =>
          selected.has(app.packageName) && !paused.has(app.packageName) ? (
            <View>
              <Chip label={tr('Resting')} tone="warning" />
            </View>
          ) : null
        }
      />

      <Text style={[t.caption, { color: c.textMuted }]}>
        {tr('Calls, text messages, maps, banking and login apps are never paused. Chat apps only if you switch them on here.')}
      </Text>
    </SettingsScreen>
  );
}


const styles = StyleSheet.create({
  think: { flexDirection: 'row', alignItems: 'center', gap: space.md },
});
