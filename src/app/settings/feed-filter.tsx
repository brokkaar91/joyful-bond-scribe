import React, { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';

import { AccessibilityNotice, AppIcon, GlassCard, Icon, SettingsScreen, Toggle, useNeedsAccessibility } from '@/components';
import { FEED_FILTER_APPS, neverFilteredLabels } from '@/data/feedFilter';
import { getSetting, setSetting } from '@/db/repositories';
import { syncNativeWatchLists } from '@/services/foregroundWatcher';
import { useSettings } from '@/store/settings';
import { requirePremium } from '@/store/premium';
import { space, useTheme } from '@/theme';
import { tr } from '@/i18n';

type Enabled = Record<string, boolean>;

/**
 * F1 — Feed filter (v2). Keep the app, lose the feed: a main switch, then per
 * app the endless parts you can hide. Messages, search and profiles are never
 * touched. Changes save as you tap.
 */
export default function FeedFilterSettings() {
  const { c, t } = useTheme();
  const settings = useSettings();
  const needsAccessibility = useNeedsAccessibility();
  const [enabled, setEnabled] = useState<Enabled>({});
  const on = settings.isModuleOn('feed');

  useEffect(() => {
    void getSetting<Enabled>('feedFilter', {}).then(setEnabled);
  }, []);

  async function setSurface(key: string, value: boolean) {
    const next = { ...enabled, [key]: value };
    setEnabled(next);
    await setSetting('feedFilter', next);
    await syncNativeWatchLists();
  }

  async function setMaster(value: boolean) {
    if (value && !requirePremium('feed')) return;
    await settings.setModule('feed', value);
    await syncNativeWatchLists();
  }

  return (
    <SettingsScreen help="feed"
      backLabel={tr('Settings')}
      title={tr('Feed filter')}
      subtitle={tr('Keep the parts of an app you need. When a hidden part opens, ScreenLimit covers it and takes you back out.')}
      headerRight={<Toggle value={on} onChange={(v) => void setMaster(v)} label={tr('Feed filter')} />}
    >
      {on && needsAccessibility ? <AccessibilityNotice feature={tr('Feed filter')} /> : null}
      {FEED_FILTER_APPS.map((app) => (
        <GlassCard key={app.packageName} padded={false} style={[styles.card, { opacity: on ? 1 : 0.5 }]}>
          <View style={styles.head}>
            <AppIcon packageName={app.packageName} label={app.label} size={36} />
            <Text accessibilityRole="header" style={[t.heading, { fontSize: 17, color: c.textPrimary }]}>
              {app.label}
            </Text>
          </View>
          {app.surfaces.map((surface) => {
            const key = `${app.packageName}:${surface.key}`;
            const hidden = enabled[key] ?? false;
            return (
              <View key={key} style={[styles.row, { borderTopColor: c.hairline }]}>
                <View style={{ flex: 1, gap: 2 }}>
                  <Text style={[t.heading, { color: c.textPrimary }]}>{surface.label}</Text>
                  <Text style={[t.caption, { color: hidden ? c.accent : c.textSecondary }]}>
                    {hidden ? tr('Hidden') : tr('Shown · {what}', { what: surface.description.toLowerCase() })}
                  </Text>
                </View>
                <Toggle
                  value={hidden}
                  disabled={!on}
                  onChange={(v) => void setSurface(key, v)}
                  label={tr('Hide {surface} in {app}', { surface: surface.label, app: app.label })}
                />
              </View>
            );
          })}
        </GlassCard>
      ))}

      <GlassCard style={styles.note}>
        <Text style={[t.heading, { color: c.textPrimary }]}>{tr('TikTok is almost all feed')}</Text>
        <Text style={[t.caption, { fontSize: 14, lineHeight: 20, color: c.textSecondary }]}>
          {tr('Filtering it leaves little. Blocking the whole app at the times that matter works better.')}
        </Text>
        <Text
          accessibilityRole="link"
          onPress={() => router.push('/blocks')}
          style={[t.button, styles.link, { color: c.link }]}
        >
          {tr('Block it in Blocks →')}
        </Text>
      </GlassCard>

      <View style={styles.privacy}>
        <Icon name="eye" size={16} color={c.textSecondary} />
        <Text style={[t.caption, { flex: 1, color: c.textSecondary }]}>
          {tr('{surfaces} always stay. To do this, ScreenLimit checks which screen of these apps is open — only for the apps with something switched on. It never reads posts or messages, and nothing leaves your phone. The rules ship with the app and are updated through app updates.', { surfaces: neverFilteredLabels().join(', ') })}
        </Text>
      </View>
    </SettingsScreen>
  );
}

const styles = StyleSheet.create({
  card: { paddingHorizontal: space.base, borderRadius: 24 },
  head: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingVertical: space.md },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: 60, borderTopWidth: 1, paddingVertical: space.xs },
  note: { gap: space.xs, borderRadius: 24 },
  link: { minHeight: 48, textAlignVertical: 'center', paddingTop: 12 },
  privacy: { flexDirection: 'row', gap: space.sm, alignItems: 'flex-start' },
});
