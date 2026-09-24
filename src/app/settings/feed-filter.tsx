import React, { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';

import { Chip, FactCard, GlassCard, SettingsScreen, Toggle } from '@/components';
import { FEED_FILTER_APPS, NEVER_FILTERED_LABELS } from '@/data/feedFilter';
import { factById } from '@/data/facts';
import { getSetting, setSetting } from '@/db/repositories';
import { syncNativeWatchLists } from '@/services/foregroundWatcher';
import { space, useTheme } from '@/theme';

type Enabled = Record<string, boolean>;

/**
 * F1 — Feed filter.
 *
 * Keep the app, lose the feed. Messages, search and profiles stay usable; we
 * only navigate the user back out of the endless surfaces they asked us to hide.
 */
export default function FeedFilterSettings() {
  const { c, t } = useTheme();
  const [enabled, setEnabled] = useState<Enabled>({});

  useEffect(() => {
    void getSetting<Enabled>('feedFilter', {}).then(setEnabled);
  }, []);

  async function save() {
    await setSetting('feedFilter', enabled);
    await syncNativeWatchLists();
    router.back();
  }

  const fact = factById('aer-2022-habit');

  return (
    <SettingsScreen
      backLabel="Settings"
      title="Keep the app, lose the feed."
      subtitle="Block only the endless parts. Messages and search always keep working."
      saveLabel="Save filters"
      onSave={() => void save()}
    >
      {FEED_FILTER_APPS.map((app) => (
        <GlassCard key={app.packageName} padded={false}>
          <View style={styles.header}>
            <Text style={[t.heading, { color: c.textPrimary }]}>{app.label}</Text>
          </View>
          {app.surfaces.map((surface) => {
            const key = `${app.packageName}:${surface.key}`;
            return (
              <View key={key} style={[styles.row, { borderTopWidth: 1, borderTopColor: c.hairline }]}>
                <View style={styles.rowText}>
                  <Text style={[t.bodyMedium, { color: c.textPrimary }]}>{surface.label}</Text>
                  <Text style={[t.caption, { color: c.textMuted }]}>{surface.description}</Text>
                </View>
                <Toggle
                  value={enabled[key] ?? false}
                  onChange={(v) => setEnabled((prev) => ({ ...prev, [key]: v }))}
                  label={`Hide ${surface.label} in ${app.label}`}
                />
              </View>
            );
          })}
          <View style={[styles.row, { borderTopWidth: 1, borderTopColor: c.hairline }]}>
            <View style={styles.rowText}>
              <Text style={[t.bodyMedium, { color: c.textSecondary }]}>
                {NEVER_FILTERED_LABELS.join(', ')}
              </Text>
              <Text style={[t.caption, { color: c.textMuted }]}>Always available</Text>
            </View>
            <Chip label="Always on" tone="tint" />
          </View>
        </GlassCard>
      ))}

      <Text style={[t.caption, { color: c.textMuted }]}>
        To do this, Screenlimit reads which screen of these apps is open — nothing else, and only
        for the apps listed here. It never reads messages and never taps for you.
      </Text>

      <Text style={[t.caption, { color: c.textMuted }]}>
        The rules ship inside the app, so they are updated through app updates rather than from a
        server. That is the price of having no server at all.
      </Text>

      {fact ? <FactCard fact={fact} compact /> : null}
    </SettingsScreen>
  );
}

const styles = StyleSheet.create({
  header: { paddingHorizontal: space.base, paddingTop: space.base, paddingBottom: space.sm },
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
