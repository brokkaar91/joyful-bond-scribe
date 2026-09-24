import React, { useEffect } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';

import { AppIcon, Chip, GlassCard, SettingsScreen, useNeedsUsageAccess } from '@/components';
import { formatMinutes } from '@/lib/format';
import { syncNativeWatchLists } from '@/services/foregroundWatcher';
import { useUsage } from '@/store/usage';
import { space, useTheme } from '@/theme';

/** Settings → Apps: which apps get a pause, and which get Think first. */
export default function AppsSettings() {
  const needsUsage = useNeedsUsageAccess();
  const { c, t } = useTheme();
  const usage = useUsage();

  // Toggles save as they are tapped, so leaving by Back must update the
  // detector too, not only the Done button.
  useEffect(() => () => void syncNativeWatchLists(), []);

  const groups: { label: string; category: 'scroll' | 'ai' }[] = [
    { label: 'Pause before these', category: 'scroll' },
    { label: 'Think first before these', category: 'ai' },
  ];

  return (
    <SettingsScreen
      backLabel="Settings"
      title="Your apps"
      subtitle="Tap an app to switch its pause on or off."
      saveLabel="Done"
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
            <GlassCard padded={false}>
              {apps.map((app, i) => (
                <Pressable
                  key={app.package}
                  accessibilityRole="checkbox"
                  accessibilityState={{ checked: app.selected }}
                  accessibilityLabel={app.label}
                  onPress={() => void usage.toggleApp(app.package)}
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
                        {formatMinutes(usage.today.perPackage[app.package] ?? 0)} today
                      </Text>
                    )}
                  </View>
                  <Chip
                    label={app.selected ? 'On' : 'Off'}
                    tone={app.selected ? 'tint' : 'neutral'}
                  />
                </Pressable>
              ))}
            </GlassCard>
          </View>
        );
      })}

      <Text style={[t.caption, { color: c.textMuted }]}>
        Messages, calls, maps and banking are never paused, whatever you pick here.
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
