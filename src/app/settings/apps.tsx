import React, { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';

import { AppIcon, Chip, GlassCard, SettingsScreen, useNeedsUsageAccess } from '@/components';
import { categoryFor, isNeverPaused } from '@/data/apps';
import { formatMinutes } from '@/lib/format';
import { perPackageDaily } from '@/lib/usage';
import { PauseLoopNative, type InstalledApp } from '@/native/PauseLoopNative';
import * as systemUsage from '@/services/usage';
import { FREE_LIMITS, activeApps, appsLeft } from '@/lib/premium';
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

  function toggle(app: { package: string; category: string; selected: boolean }) {
    // Free: three apps with a pause; Think first for AI apps is never limited.
    if (!app.selected && app.category !== 'ai' && left === 0 && !requirePremium('apps')) return;
    void usage.toggleApp(app.package);
  }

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
  const known = new Set(usage.apps.map((a) => a.package));
  const others = installed
    .filter((a) => !known.has(a.packageName) && !isNeverPaused(a.packageName) && a.packageName !== SELF)
    .sort((a, b) => (average[b.packageName] ?? 0) - (average[a.packageName] ?? 0) || a.label.localeCompare(b.label));

  function add(app: InstalledApp) {
    // Think first for AI apps is never limited; other apps count towards the free three.
    if (categoryFor(app.packageName) !== 'ai' && left === 0 && !requirePremium('apps')) return;
    void usage.addApp({ packageName: app.packageName, label: app.label });
  }

  const groups: { label: string; category: 'scroll' | 'ai' }[] = [
    { label: tr('Pause before these'), category: 'scroll' },
    { label: tr('Think first before these'), category: 'ai' },
  ];

  return (
    <SettingsScreen
      backLabel={tr('Settings')}
      title={tr('Your apps')}
      subtitle={tr('Tap an app to switch its pause on or off.')}
      saveLabel={tr('Done')}
      onSave={() => {
        void syncNativeWatchLists();
        router.back();
      }}
    >
      {groups.map((group) => {
        const apps = usage.apps.filter((a) => a.category === group.category);
        if (apps.length === 0) return null;
        return (
          <View key={group.category} style={styles.group}>
            <Text style={[t.label, { color: c.textMuted }]}>{group.label}</Text>
            {group.category === 'scroll' && !entitled ? (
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
            <GlassCard padded={false}>
              {apps.map((app, i) => (
                <Pressable
                  key={app.package}
                  accessibilityRole="checkbox"
                  accessibilityState={{ checked: app.selected }}
                  accessibilityLabel={app.label}
                  onPress={() => toggle(app)}
                  style={[
                    styles.row,
                    i > 0 && { borderTopWidth: 1, borderTopColor: c.hairline },
                  ]}
                >
                  <AppIcon packageName={app.package} label={app.label} size={36} />
                  <View style={styles.rowText}>
                    <Text style={[t.bodyMedium, { color: c.textPrimary }]}>{app.label}</Text>
                    {needsUsage ? null : (
                      <Text style={[t.caption, { color: c.textMuted }]}>
                        {tr('{time} today', { time: formatMinutes(usage.today.perPackage[app.package] ?? 0) })}
                      </Text>
                    )}
                  </View>
                  {app.selected && !paused.has(app.package) ? (
                    <Chip label={tr('Resting')} tone="warning" />
                  ) : (
                    <Chip label={app.selected ? tr('On') : tr('Off')} tone={app.selected ? 'tint' : 'neutral'} />
                  )}
                </Pressable>
              ))}
            </GlassCard>
          </View>
        );
      })}

      {others.length > 0 ? (
        <View style={styles.group}>
          <Text style={[t.label, { color: c.textMuted }]}>{tr('More apps on your phone')}</Text>
          <Text style={[t.caption, { color: c.textSecondary }]}>
            {tr('Most used first. Tap one to add it.')}
          </Text>
          <GlassCard padded={false}>
            {others.map((app, i) => (
              <Pressable
                key={app.packageName}
                accessibilityRole="button"
                accessibilityLabel={tr('Add {app}', { app: app.label })}
                onPress={() => add(app)}
                style={[styles.row, i > 0 && { borderTopWidth: 1, borderTopColor: c.hairline }]}
              >
                <AppIcon packageName={app.packageName} label={app.label} size={36} />
                <View style={styles.rowText}>
                  <Text style={[t.bodyMedium, { color: c.textPrimary }]}>{app.label}</Text>
                  {!needsUsage && (average[app.packageName] ?? 0) > 0 ? (
                    <Text style={[t.caption, { color: c.textMuted }]}>
                      {tr('{time} a day', { time: formatMinutes(average[app.packageName] ?? 0) })}
                    </Text>
                  ) : null}
                </View>
                <Chip label={tr('Add')} tone="neutral" />
              </Pressable>
            ))}
          </GlassCard>
        </View>
      ) : null}

      <Text style={[t.caption, { color: c.textMuted }]}>
        {tr('Messages, calls, maps and banking are never paused, whatever you pick here.')}
      </Text>
    </SettingsScreen>
  );
}

const styles = StyleSheet.create({
  group: { gap: space.sm },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    paddingHorizontal: space.base,
    paddingVertical: space.md,
    minHeight: 60,
  },
  rowText: { flex: 1, gap: 2 },
});
