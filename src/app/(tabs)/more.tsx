import React, { useEffect } from 'react';
import { Alert, Linking, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Redirect, router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Chip, GlassCard, Icon, ListRow, ScreenBackground, TAB_BAR_HEIGHT, type IconName } from '@/components';
import { shareMyData } from '@/services/exportData';
import { deleteEverything } from '@/services/reset';
import { CONTACT_EMAIL } from '@/config/contact';
import { FEATURES, PATH_ENABLED, PAUSE_SCENES_ENABLED, PAUSE_STYLE_PICKER_ENABLED } from '@/config/features';
import { INVITES_ENABLED } from '@/config/billing';
import { PROEF } from '@/config/trial';
import { FIRMNESS_META } from '@/lib/firmness';
import { appLimitSummary } from '@/lib/appLimitSummary';
import { pauseStyleName } from '@/lib/pauseScene';
import { planKindOf } from '@/lib/value';
import { AGE_RANGES } from '@/lib/years';
import FocusTileRow from '@/proef/FocusTileRow';
import { Group } from '@/proef/ui/Rows';
import TrialCard from '@/proef/TrialCard';
import { accountsAvailable } from '@/config/accounts';
import { useAccount } from '@/store/account';
import { usePremium } from '@/store/premium';
import { useSettings } from '@/store/settings';
import { firstRunRoute, useVersion } from '@/store/trial';
import { useUsage } from '@/store/usage';
import { space, useTheme } from '@/theme';
import { tr } from '@/i18n';
import { languageName } from '@/i18n/detect';

/** A4 — Settings ("More" in the tab bar). */
export default function More() {
  // The trial's version Eenvoudig has its settings in a sheet on its one screen (docs/PROEF.md §3).
  return useVersion() === 'simple' ? <Redirect href="/today?sheet=settings" /> : <SettingsList />;
}

function SettingsList() {
  const { c, t } = useTheme();
  const insets = useSafeAreaInsets();
  const settings = useSettings();
  const usage = useUsage();
  const account = useAccount();
  useEffect(() => {
    if (accountsAvailable() && !account.loaded) void account.load();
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
          ? { yearly: tr('Yearly plan'), monthly: tr('Monthly plan'), student: tr('Student plan'), lifetime: tr('Premium for life') }[planKindOf(premium.productId) ?? 'yearly']
          : tr('Everything included');

  const rules = useVersion() === 'rules';
  const nudges = { icon: 'msg' as IconName, title: tr('Nudges'), value: tr('When and how often'), href: '/settings/nudges' };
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
    // In the trial's version Regels these all live on the tab Rules (docs/PROEF.md §4).
    ...(rules ? [] : [{
      label: tr('Your apps & blocks'),
      rows: [
        {
          icon: 'home' as IconName, title: tr('Apps'),
          value: selected.map((a) => a.label).join(', ') || tr('None chosen'),
          href: '/settings/apps',
        },
        { icon: 'shield' as IconName, title: tr('Your pause'), value: FIRMNESS_META[settings.firmness.scroll].label, href: '/settings/modules' },
        {
          icon: 'bars' as IconName, title: tr('App limit'),
          value: appLimitSummary(settings.appTimers),
          href: '/settings/budget',
        },
        ...(FEATURES.doomscroll
          ? [{
              icon: 'wave' as IconName, title: tr('Scroll limit'),
              value: settings.isModuleOn('doomscroll') ? tr('A pause in the middle of a long scroll') : tr('Off'),
              href: '/settings/doomscroll',
            }]
          : []),
        ...(FEATURES.hard ? [{ icon: 'lock' as IconName, title: tr('Strict mode'), value: tr('A block you can’t stop halfway'), href: '/settings/hard-block' }] : []),
        ...(PAUSE_SCENES_ENABLED && PAUSE_STYLE_PICKER_ENABLED
          ? [{ icon: 'star' as IconName, title: tr('Pause style'), value: pauseStyleName(settings.pauseStyle), href: '/settings/pause-style' }]
          : []),
        nudges,
        ...(PATH_ENABLED ? [{ icon: 'shield' as IconName, title: tr('Your path'), value: tr('How your blocks get lighter over time'), href: '/path' }] : []),
      ],
    }]),
    {
      label: tr('Your phone'),
      rows: [
        ...(rules ? [nudges] : []),
        { icon: 'eye' as IconName, title: tr('Permissions'), value: tr('Accessibility, usage access, overlay'), href: '/settings/permissions' },
        { icon: 'alert' as IconName, title: tr('Keep it running'), value: tr('Battery settings per phone brand'), href: '/settings/oem' },
        { icon: 'globe' as IconName, title: tr('Language'), value: languageName(settings.language), href: '/settings/language' },
        { icon: 'bars' as IconName, title: tr('Home-screen widgets'), value: tr('Screen time and Focus on your home screen'), href: '/settings/widgets' },
        {
          icon: 'check' as IconName, title: tr('Your age'),
          value: AGE_RANGES.find((r) => r.age === settings.age)?.label ?? '',
          href: '/settings/age',
        },
      ],
    },
    {
      label: tr('Privacy & help'),
      rows: [
        { icon: 'help' as IconName, title: tr('How ScreenLimit works'), value: tr('Every feature, step by step'), href: '/help' },
        { icon: 'shield' as IconName, title: tr('About & privacy'), value: tr('What we do and do not do'), href: '/settings/about' },
        { icon: 'search' as IconName, title: tr('Awareness library'), value: tr('Every fact, with its source'), href: '/settings/library' },
        ...(CONTACT_EMAIL
          ? [{
              icon: 'msg' as IconName, title: tr('Send feedback'), value: tr('Tell us what you miss'),
              onPress: () => void Linking.openURL(`mailto:${CONTACT_EMAIL}?subject=ScreenLimit%20feedback`),
            }]
          : []),
        ...(FEATURES.circle ? [{ icon: 'msg' as IconName, title: tr('Your circle'), value: tr('Optional, needs an account'), href: '/settings/circle' }] : []),
        { icon: 'book' as IconName, title: tr('Export my data'), value: tr('Everything ScreenLimit keeps, in one file'), onPress: onExport },
        { icon: 'close' as IconName, title: tr('Delete everything'), danger: true, onPress: onDelete },
      ],
    },
  ];

  function onExport() {
    void shareMyData().then((ok) => {
      if (!ok) Alert.alert(tr('Export my data'), tr('The file could not be made just now. Try again in a moment.'));
    });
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
              router.replace(firstRunRoute());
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

        {PROEF ? <TrialCard onSuggestion={() => router.navigate({ pathname: '/today', params: { suggest: '1' } })} /> : null}
        {rules ? <Group glass><FocusTileRow /></Group> : null}

        {/* IS1 (Geoff, 2026-12-05): the plan on top, with account and invites as small buttons. */}
        <GlassCard style={[styles.plan, { backgroundColor: c.violetTint, borderColor: c.violetBorder }]}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={tr('Premium. {plan}', { plan: planValue })}
            onPress={() => router.push('/settings/subscription')}
            style={styles.planTop}
          >
            <View style={{ flex: 1, gap: 2 }}>
              <Text style={[t.title, { fontSize: 20, lineHeight: 24, color: c.textPrimary }]}>Premium</Text>
              <Text style={[t.caption, { fontSize: 14, color: c.violetText }]}>{planValue}</Text>
            </View>
            <Icon name="chev" size={20} color={c.violetText} />
          </Pressable>
          {accountsAvailable() || INVITES_ENABLED ? (
            <View style={styles.planChips}>
              {accountsAvailable() ? (
                <Pressable
                  accessibilityRole="button"
                  onPress={() => router.push('/settings/account')}
                  style={[styles.planChip, { backgroundColor: c.tint }]}
                >
                  <Icon name="key" size={16} color={c.textSecondary} />
                  <Text style={[t.caption, { fontSize: 13, color: c.textPrimary }]}>
                    {account.account ? account.account.email ?? tr('Signed in') : tr('Account · optional')}
                  </Text>
                </Pressable>
              ) : null}
              {INVITES_ENABLED ? (
                <Pressable
                  accessibilityRole="button"
                  onPress={() => router.push('/invite')}
                  style={[styles.planChip, { backgroundColor: c.tint }]}
                >
                  <Icon name="gift" size={16} color={c.textSecondary} />
                  <Text style={[t.caption, { fontSize: 13, color: c.textPrimary }]}>{tr('Invite friends')}</Text>
                </Pressable>
              ) : null}
            </View>
          ) : null}
        </GlassCard>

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

        <Text style={[t.caption, styles.note, { color: c.textMuted }]}>{tr('Time back and the weekly report live in Insights.')}</Text>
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
  note: { marginTop: -space.sm, paddingHorizontal: space.xs },
  plan: { gap: space.md, borderRadius: 24 },
  planTop: { minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: space.md },
  planChips: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  planChip: { minHeight: 48, borderRadius: 24, paddingHorizontal: 14, flexDirection: 'row', alignItems: 'center', gap: 6 },
});
