import React from 'react';
import { Alert, Linking, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Chip, GlassCard, Icon, ListRow, ScreenBackground, TAB_BAR_HEIGHT, type IconName } from '@/components';
import { deleteAllData, exportAllData } from '@/db';
import { clearUsageCache } from '@/services/usage';
import { CONTACT_EMAIL } from '@/config/contact';
import { FEATURES } from '@/config/features';
import { formatBudgetLabel } from '@/lib/format';
import { requirePremium, usePremium } from '@/store/premium';
import { useSettings } from '@/store/settings';
import { useUsage } from '@/store/usage';
import { space, useTheme } from '@/theme';

/** A4 — Settings ("More" in the tab bar). */
export default function More() {
  const { c, t } = useTheme();
  const insets = useSafeAreaInsets();
  const settings = useSettings();
  const usage = useUsage();

  const selected = usage.apps.filter((a) => a.selected);
  const premium = usePremium((s) => s.entitlement);
  const entitled = usePremium((s) => s.entitled);
  const planValue = !entitled
    ? 'Free · see what Premium adds'
    : premium.kind === 'trial'
      ? 'Free trial · 7-day challenge'
      : premium.kind === 'lifetime'
        ? 'Premium for life'
        : premium.active
          ? 'Premium'
          : 'Everything included';

  const sections: {
    label: string;
    rows: {
      icon: IconName;
      title: string;
      value?: string;
      href?: string;
      toggle?: { value: boolean; onChange: (v: boolean) => void };
      danger?: boolean;
      onPress?: () => void;
    }[];
  }[] = [
    {
      label: 'Your plan',
      rows: [{ icon: 'shield' as IconName, title: 'Premium', value: planValue, href: '/settings/subscription' }],
    },
    {
      label: 'Pause',
      rows: [
        { icon: 'gear' as IconName, title: 'Modules', value: 'Choose what ScreenLimit does', href: '/settings/modules' },
        {
          icon: 'home' as IconName, title: 'Apps',
          value: selected.map((a) => a.label).join(', ') || 'None chosen',
          href: '/settings/apps',
        },
        {
          icon: 'bars' as IconName, title: 'Daily budget',
          value: settings.budgetMin === 0 ? 'Measuring first' : formatBudgetLabel(settings.budgetMin),
          href: '/settings/budget',
        },
        { icon: 'check' as IconName, title: 'Your goals', value: 'Your alternatives during a pause', href: '/settings/goals' },
      ],
    },
    {
      label: 'Moments',
      rows: [
        {
          icon: 'moon' as IconName, title: 'Evening mode',
          value: 'A darker pause after 22:00',
          toggle: {
            value: settings.nightModeEnabled,
            onChange: (v) => void settings.setNightMode(v),
          },
        },
        { icon: 'msg' as IconName, title: 'Nudges', value: 'When and how often', href: '/settings/nudges' },
        ...(FEATURES.deep ? [{ icon: 'cal' as IconName, title: 'Deep Pause', value: 'Protect the hours that matter', href: '/settings/deep-pause' }] : []),
        ...(FEATURES.hard ? [{ icon: 'lock' as IconName, title: 'Strict mode', value: 'A block you can’t stop halfway', href: '/settings/hard-block' }] : []),
        ...(FEATURES.feed ? [{ icon: 'filter' as IconName, title: 'Feed filter', value: 'Keep the app, lose the feed', href: '/settings/feed-filter' }] : []),
      ],
    },
    {
      label: 'Your numbers',
      rows: [
        { icon: 'wave' as IconName, title: 'Time back', value: 'Week, month, since the start', onPress: () => requirePremium('timeBack') && router.push('/settings/time-back') },
        { icon: 'shield' as IconName, title: 'Your path', value: 'How your blocks get lighter over time', href: '/path' },
        { icon: 'book' as IconName, title: 'Weekly report', value: 'The full picture', onPress: () => requirePremium('report') && router.push('/settings/weekly-report') },
        { icon: 'search' as IconName, title: 'Awareness library', value: 'Every fact, with its source', href: '/settings/library' },
      ],
    },
    {
      label: 'Phone',
      rows: [
        { icon: 'eye' as IconName, title: 'Permissions', value: 'Accessibility, usage access, overlay', href: '/onboarding/permissions' },
        { icon: 'alert' as IconName, title: 'Keep it running', value: 'Battery settings per phone brand', href: '/settings/oem' },
        {
          icon: 'wave' as IconName, title: 'Haptics',
          value: 'A small tick at each breath',
          toggle: { value: settings.hapticsEnabled, onChange: (v) => void settings.setHaptics(v) },
        },
      ],
    },
    {
      label: 'Privacy',
      rows: [
        { icon: 'shield' as IconName, title: 'About & privacy', value: 'What we do and do not do', href: '/settings/about' },
        ...(CONTACT_EMAIL
          ? [{
              icon: 'msg' as IconName, title: 'Send feedback', value: 'Tell us what you miss',
              onPress: () => void Linking.openURL(`mailto:${CONTACT_EMAIL}?subject=ScreenLimit%20feedback`),
            }]
          : []),
        ...(FEATURES.circle ? [{ icon: 'msg' as IconName, title: 'Your circle', value: 'Optional, needs an account', href: '/settings/circle' }] : []),
        { icon: 'book' as IconName, title: 'Export my data', value: 'Everything, as JSON', onPress: onExport },
        { icon: 'close' as IconName, title: 'Delete everything', danger: true, onPress: onDelete },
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
            <Text accessibilityRole="header" style={[t.label, { color: c.textSecondary }]}>
              {section.label}
            </Text>
            <GlassCard padded={false} style={styles.card}>
              {section.rows.map((row, i) => (
                <ListRow
                  key={row.title}
                  first={i === 0}
                  icon={row.icon}
                  title={row.title}
                  {...(row.value ? { detail: row.value } : {})}
                  {...(row.danger ? { danger: true } : {})}
                  {...(row.toggle ? { toggle: row.toggle } : {})}
                  {...(row.href || row.onPress
                    ? {
                        onPress: () => {
                          if (row.href) router.push(row.href as never);
                          else row.onPress?.();
                        },
                      }
                    : {})}
                />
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
  content: { paddingHorizontal: space.lg, gap: space.lg },
  section: { gap: space.sm },
  card: { paddingHorizontal: space.base, borderRadius: 24 },
  centered: { alignSelf: 'center' },
});
