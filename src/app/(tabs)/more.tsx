import React from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Chip, GlassCard, Icon, ScreenBackground, TAB_BAR_HEIGHT, Toggle } from '@/components';
import { deleteAllData, exportAllData } from '@/db';
import { clearUsageCache } from '@/services/usage';
import { FEATURES } from '@/config/features';
import { formatBudgetLabel } from '@/lib/format';
import { useSettings } from '@/store/settings';
import { useUsage } from '@/store/usage';
import { radius, space, useTheme } from '@/theme';

/** A4 — Settings ("More" in the tab bar). */
export default function More() {
  const { c, t } = useTheme();
  const insets = useSafeAreaInsets();
  const settings = useSettings();
  const usage = useUsage();

  const selected = usage.apps.filter((a) => a.selected);

  const sections: {
    label: string;
    rows: {
      title: string;
      value?: string;
      href?: string;
      toggle?: { value: boolean; onChange: (v: boolean) => void };
      danger?: boolean;
      onPress?: () => void;
    }[];
  }[] = [
    {
      label: 'Pause',
      rows: [
        { title: 'Modules', value: 'Choose what Screenlimit does', href: '/settings/modules' },
        {
          title: 'Apps',
          value: selected.map((a) => a.label).join(', ') || 'None chosen',
          href: '/settings/apps',
        },
        {
          title: 'Daily budget',
          value: settings.budgetMin === 0 ? 'Measuring first' : formatBudgetLabel(settings.budgetMin),
          href: '/settings/budget',
        },
        { title: 'Your goals', value: 'Your alternatives during a pause', href: '/settings/goals' },
      ],
    },
    {
      label: 'Moments',
      rows: [
        {
          title: 'Evening mode',
          value: 'A darker pause after 22:00',
          toggle: {
            value: settings.nightModeEnabled,
            onChange: (v) => void settings.setNightMode(v),
          },
        },
        { title: 'Nudges', value: 'When and how often', href: '/settings/nudges' },
        ...(FEATURES.deep ? [{ title: 'Deep Pause', value: 'Protect the hours that matter', href: '/settings/deep-pause' }] : []),
        ...(FEATURES.hard ? [{ title: 'Hard block', value: 'A firm stop, set in advance', href: '/settings/hard-block' }] : []),
        ...(FEATURES.feed ? [{ title: 'Feed filter', value: 'Keep the app, lose the feed', href: '/settings/feed-filter' }] : []),
      ],
    },
    {
      label: 'Your numbers',
      rows: [
        { title: 'Time back', value: 'Week, month, since the start', href: '/settings/time-back' },
        { title: 'Your path', value: 'How your blocks get lighter over time', href: '/path' },
        { title: 'Weekly report', value: 'The full picture', href: '/settings/weekly-report' },
        { title: 'Awareness library', value: 'Every fact, with its source', href: '/settings/library' },
      ],
    },
    {
      label: 'Phone',
      rows: [
        { title: 'Permissions', value: 'Accessibility, usage access, overlay', href: '/onboarding/permissions' },
        { title: 'Keep it running', value: 'Battery settings per phone brand', href: '/settings/oem' },
        {
          title: 'Haptics',
          value: 'A small tick at each breath',
          toggle: { value: settings.hapticsEnabled, onChange: (v) => void settings.setHaptics(v) },
        },
      ],
    },
    {
      label: 'Privacy',
      rows: [
        { title: 'About & privacy', value: 'What we do and do not do', href: '/settings/about' },
        ...(FEATURES.circle ? [{ title: 'Your circle', value: 'Optional, needs an account', href: '/settings/circle' }] : []),
        { title: 'Export my data', value: 'Everything, as JSON', onPress: onExport },
        { title: 'Delete everything', danger: true, onPress: onDelete },
      ],
    },
  ];

  function onExport() {
    void (async () => {
      const data = await exportAllData();
      const rows = Object.values(data).reduce((a, v) => a + v.length, 0);
      Alert.alert(
        'Your data',
        `${rows} rows across ${Object.keys(data).length} tables. Nothing has ever left this phone.`,
      );
    })();
  }

  function onDelete() {
    Alert.alert(
      'Delete everything?',
      'Every pause, every total, every setting. This cannot be undone.',
      [
        { text: 'Keep it', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: () => {
            void (async () => {
              await deleteAllData();
              clearUsageCache();
              await settings.load();
              await usage.refresh();
              router.replace('/onboarding/welcome');
            })();
          },
        },
      ],
    );
  }

  return (
    <ScreenBackground>
      <ScrollView
        contentContainerStyle={[
          styles.content,
          { paddingTop: insets.top + space.lg, paddingBottom: insets.bottom + TAB_BAR_HEIGHT + space.xl },
        ]}
      >
        <View style={styles.titleRow}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Back to Today"
            onPress={() => router.navigate('/today')}
            style={[styles.back, { backgroundColor: c.glass, borderColor: c.glassBorder }]}
          >
            <Icon name="back" size={20} color={c.textPrimary} />
          </Pressable>
          <Text style={[t.title, { color: c.textPrimary }]}>Settings</Text>
        </View>

        {sections.map((section) => (
          <View key={section.label} style={styles.section}>
            <Text style={[t.label, { color: c.textMuted }]}>{section.label}</Text>
            <GlassCard padded={false}>
              {section.rows.map((row, i) => (
                <Pressable
                  key={row.title}
                  accessibilityRole={row.toggle ? 'switch' : 'button'}
                  accessibilityLabel={row.title}
                  disabled={!row.href && !row.onPress && !row.toggle}
                  onPress={() => {
                    if (row.href) router.push(row.href as never);
                    else if (row.onPress) row.onPress();
                    else if (row.toggle) row.toggle.onChange(!row.toggle.value);
                  }}
                  style={[
                    styles.row,
                    i > 0 && { borderTopWidth: 1, borderTopColor: c.hairline },
                  ]}
                >
                  <View style={styles.rowText}>
                    <Text
                      style={[t.bodyMedium, { color: row.danger ? c.amber : c.textPrimary }]}
                    >
                      {row.title}
                    </Text>
                    {row.value ? (
                      <Text style={[t.caption, { color: c.textMuted }]}>{row.value}</Text>
                    ) : null}
                  </View>
                  {row.toggle ? (
                    <Toggle
                      value={row.toggle.value}
                      onChange={row.toggle.onChange}
                      label={row.title}
                    />
                  ) : row.href ? (
                    <Text style={[t.body, { color: c.textMuted }]}>›</Text>
                  ) : null}
                </Pressable>
              ))}
            </GlassCard>
          </View>
        ))}

        <Chip label="No analytics. No trackers. No ads." tone="tint" style={styles.centered} />
      </ScrollView>
    </ScreenBackground>
  );
}

const styles = StyleSheet.create({
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  back: { width: 48, height: 48, borderRadius: 24, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  content: { paddingHorizontal: space.base, gap: space.lg },
  section: { gap: space.sm },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: space.md,
    paddingHorizontal: space.base,
    paddingVertical: space.md,
    minHeight: 60,
    borderRadius: radius.md,
  },
  rowText: { flex: 1, gap: 2 },
  centered: { alignSelf: 'center' },
});
