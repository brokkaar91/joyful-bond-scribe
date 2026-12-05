import React, { useEffect } from 'react';
import { Alert, Linking, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Chip, GlassCard, Icon, ListRow, ScreenBackground, TAB_BAR_HEIGHT, type IconName } from '@/components';
import { exportAllData } from '@/db';
import { deleteEverything } from '@/services/reset';
import { CONTACT_EMAIL } from '@/config/contact';
import { DETOX_TOGETHER_ENABLED, FEATURES, PATH_ENABLED, PAUSE_SCENES_ENABLED, PAUSE_STYLE_PICKER_ENABLED } from '@/config/features';
import { INVITES_ENABLED } from '@/config/billing';
import { formatMinutes } from '@/lib/format';
import { pauseStyleName } from '@/lib/pauseScene';
import { AGE_RANGES } from '@/lib/years';
import { accountsAvailable } from '@/config/accounts';
import { useAccount } from '@/store/account';
import { useDetox } from '@/store/detox';
import { requirePremium, usePremium } from '@/store/premium';
import { useSettings } from '@/store/settings';
import { useUsage } from '@/store/usage';
import { space, useTheme } from '@/theme';
import { tr } from '@/i18n';
import { languageName } from '@/i18n/detect';

/** A4 — Settings ("More" in the tab bar). */
export default function More() {
  const { c, t } = useTheme();
  const insets = useSafeAreaInsets();
  const settings = useSettings();
  const usage = useUsage();
  const detox = useDetox();
  const account = useAccount();
  useEffect(() => {
    if (accountsAvailable() && !account.loaded) void account.load();
    if (DETOX_TOGETHER_ENABLED && !detox.loaded) void detox.load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const selected = usage.apps.filter((a) => a.selected);
  const premium = usePremium((s) => s.entitlement);
  const entitled = usePremium((s) => s.entitled);
  const planValue = !entitled
    ? tr('Free · see what Premium adds')
    : premium.kind === 'trial'
      ? tr('Free trial · 7-day challenge')
      : premium.kind === 'lifetime'
        ? tr('Premium for life')
        : premium.active
          ? 'Premium'
          : tr('Everything included');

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
      label: tr('Your plan'),
      rows: [
        ...(accountsAvailable()
          ? [{
              icon: 'key' as IconName,
              title: tr('Account'),
              value: account.account ? account.account.email ?? tr('Signed in') : tr('Sign in · optional'),
              href: '/settings/account',
            }]
          : []),
        { icon: 'shield' as IconName, title: 'Premium', value: planValue, href: '/settings/subscription' },
        ...(INVITES_ENABLED
          ? [{ icon: 'gift' as IconName, title: tr('Invite friends'), value: tr('3 friends = a month of Premium'), href: '/invite' }]
          : []),
      ],
    },
    ...(DETOX_TOGETHER_ENABLED
      ? [{
          label: tr('Together'),
          rows: [
            {
              icon: 'walk' as IconName, title: tr('Detox Together'),
              value: detox.league ? detox.league.name : tr('Seven days less phone, with friends'),
              href: detox.league ? '/detox' : '/detox/start',
            },
            ...(detox.league
              ? [{
                  icon: 'msg' as IconName, title: tr('Morning note'),
                  value: tr('Yesterday in your group, before noon'),
                  toggle: { value: detox.morningOn, onChange: (v: boolean) => void detox.setMorning(v) },
                }]
              : []),
          ],
        }]
      : []),
    {
      label: tr('Help'),
      rows: [
        { icon: 'help' as IconName, title: tr('How ScreenLimit works'), value: tr('Every feature, step by step'), href: '/help' },
      ],
    },
    {
      label: tr('Pause'),
      rows: [
        { icon: 'gear' as IconName, title: tr('Modules'), value: tr('Choose what ScreenLimit does'), href: '/settings/modules' },
        {
          icon: 'home' as IconName, title: tr('Apps'),
          value: selected.map((a) => a.label).join(', ') || tr('None chosen'),
          href: '/settings/apps',
        },
        ...(FEATURES.doomscroll
          ? [{
              icon: 'wave' as IconName, title: tr('Doomscroll limit'),
              value: settings.isModuleOn('doomscroll') ? tr('A pause in the middle of a long scroll') : tr('Off'),
              href: '/settings/doomscroll',
            }]
          : []),
        {
          icon: 'bars' as IconName, title: tr('App timers'),
          value: settings.budgetMin === 0 ? tr('Not set yet') : tr('{limit} a day', { limit: formatMinutes(settings.budgetMin) }),
          href: '/settings/budget',
        },
      ],
    },
    {
      label: tr('Moments'),
      rows: [
        {
          icon: 'moon' as IconName, title: tr('Evening mode'),
          value: tr('A darker pause after 23:00'),
          toggle: {
            value: settings.nightModeEnabled,
            onChange: (v) => void settings.setNightMode(v),
          },
        },
        ...(PAUSE_SCENES_ENABLED && PAUSE_STYLE_PICKER_ENABLED
          ? [{ icon: 'star' as IconName, title: tr('Pause style'), value: pauseStyleName(settings.pauseStyle), href: '/settings/pause-style' }]
          : []),
        { icon: 'msg' as IconName, title: tr('Nudges'), value: tr('When and how often'), href: '/settings/nudges' },
        ...(FEATURES.deep ? [{ icon: 'cal' as IconName, title: tr('Deep Pause'), value: tr('Protect the hours that matter'), href: '/settings/deep-pause' }] : []),
        ...(FEATURES.hard ? [{ icon: 'lock' as IconName, title: tr('Strict mode'), value: tr('A block you can’t stop halfway'), href: '/settings/hard-block' }] : []),
        ...(FEATURES.feed ? [{ icon: 'filter' as IconName, title: tr('Feed filter'), value: tr('Keep the app, lose the feed'), href: '/settings/feed-filter' }] : []),
      ],
    },
    {
      label: tr('Your numbers'),
      rows: [
        { icon: 'wave' as IconName, title: tr('Time back'), value: tr('Week, month, since the start'), onPress: () => requirePremium('timeBack') && router.push('/settings/time-back') },
        ...(PATH_ENABLED ? [{ icon: 'shield' as IconName, title: tr('Your path'), value: tr('How your blocks get lighter over time'), href: '/path' }] : []),
        { icon: 'book' as IconName, title: tr('Weekly report'), value: tr('The full picture'), onPress: () => requirePremium('report') && router.push('/settings/weekly-report') },
        {
          icon: 'check' as IconName, title: tr('Your age'),
          value: AGE_RANGES.find((r) => r.age === settings.age)?.label ?? '',
          href: '/settings/age',
        },
        { icon: 'search' as IconName, title: tr('Awareness library'), value: tr('Every fact, with its source'), href: '/settings/library' },
      ],
    },
    {
      label: tr('Phone'),
      rows: [
        { icon: 'eye' as IconName, title: tr('Permissions'), value: tr('Accessibility, usage access, overlay'), href: '/settings/permissions' },
        { icon: 'globe' as IconName, title: tr('Language'), value: languageName(settings.language), href: '/settings/language' },
        { icon: 'alert' as IconName, title: tr('Keep it running'), value: tr('Battery settings per phone brand'), href: '/settings/oem' },
        {
          icon: 'wave' as IconName, title: tr('Haptics'),
          value: tr('A small tick at each breath'),
          toggle: { value: settings.hapticsEnabled, onChange: (v) => void settings.setHaptics(v) },
        },
      ],
    },
    {
      label: tr('Privacy'),
      rows: [
        { icon: 'shield' as IconName, title: tr('About & privacy'), value: tr('What we do and do not do'), href: '/settings/about' },
        ...(CONTACT_EMAIL
          ? [{
              icon: 'msg' as IconName, title: tr('Send feedback'), value: tr('Tell us what you miss'),
              onPress: () => void Linking.openURL(`mailto:${CONTACT_EMAIL}?subject=ScreenLimit%20feedback`),
            }]
          : []),
        ...(FEATURES.circle ? [{ icon: 'msg' as IconName, title: tr('Your circle'), value: tr('Optional, needs an account'), href: '/settings/circle' }] : []),
        { icon: 'book' as IconName, title: tr('Export my data'), value: tr('Everything, as JSON'), onPress: onExport },
        { icon: 'close' as IconName, title: tr('Delete everything'), danger: true, onPress: onDelete },
      ],
    },
  ];

  function onExport() {
    void (async () => {
      const data = await exportAllData();
      const rows = Object.values(data).reduce((a, v) => a + v.length, 0);
      Alert.alert(
        tr('Your data'),
        tr('{rows} rows across {tables} tables. Your screen time has never left this phone.', {
          rows,
          tables: Object.keys(data).length,
        }),
      );
    })();
  }

  function onDelete() {
    Alert.alert(
      tr('Delete everything?'),
      tr('Every pause, every total, every setting. This cannot be undone.'),
      [
        { text: tr('Keep it'), style: 'cancel' },
        {
          text: tr('Delete'),
          style: 'destructive',
          onPress: () => {
            void (async () => {
              await deleteEverything();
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
            accessibilityLabel={tr('Back to Today')}
            onPress={() => router.navigate('/today')}
            style={[styles.back, { backgroundColor: c.glass, borderColor: c.glassBorder }]}
          >
            <Icon name="back" size={20} color={c.textPrimary} />
          </Pressable>
          <Text style={[t.title, { color: c.textPrimary }]}>{tr('Settings')}</Text>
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

        <Chip label={tr('No analytics. No trackers. No ads.')} tone="tint" style={styles.centered} />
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
