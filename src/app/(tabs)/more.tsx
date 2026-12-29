import React, { useEffect } from 'react';
import { Alert, Linking, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Chip, GlassCard, Icon, ListRow, Part, ScreenBackground, Segmented, TAB_BAR_HEIGHT, ThingTile, type IconName } from '@/components';
import { shareMyData } from '@/services/exportData';
import { allowNotifications } from '@/services/notifications';
import { deleteEverything } from '@/services/reset';
import { APP_NAME } from '@/config/brand';
import { CONTACT_EMAIL } from '@/config/contact';
import { FEATURES } from '@/config/features';
import { INVITES_ENABLED, PREMIUM_PREVIEW } from '@/config/billing';
import { planKindOf } from '@/lib/value';
import { AGE_RANGES } from '@/lib/years';
import { accountsAvailable } from '@/config/accounts';
import { useAccount } from '@/store/account';
import { formatDay } from '@/lib/format';
import { usePermissions } from '@/store/permissions';
import { usePremium } from '@/store/premium';
import { useSettings } from '@/store/settings';
import { space, useTheme } from '@/theme';
import type { Tone } from '@/theme/colors';
import TestCard from '@/deal/TestCard';
import { GameHeader } from '@/game/parts';
import { usePlay } from '@/game/usePlay';
import { Turtle, type ThingName } from '@/turtle';
import { tr } from '@/i18n';
import { languageName } from '@/i18n/detect';

/** Everything that is set once: the plan, the phone, privacy and help. */
export default function More() {
  const { c, t } = useTheme();
  const insets = useSafeAreaInsets();
  const play = usePlay();
  const settings = useSettings();
  const account = useAccount();
  useEffect(() => {
    if (accountsAvailable() && !account.loaded) void account.load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // A switch that is on while Android shows no notifications would not be true.
  const allowed = usePermissions((s) => s.notifications);
  function setHeadsUp(on: boolean) {
    void settings.setHeadsUp(on);
    if (on && !allowed) void allowNotifications().catch(() => undefined);
  }

  const premium = usePremium((s) => s.entitlement);
  const entitled = usePremium((s) => s.entitled);
  const planValue = !entitled
    ? tr('Free · see what Premium adds')
    : premium.kind === 'trial'
      ? tr('Free until {date}', { date: formatDay(premium.expiresAt ?? Date.now()) })
      : premium.kind === 'lifetime'
        ? tr('Premium for life')
        : premium.active
          ? { yearly: tr('Yearly plan'), monthly: tr('Monthly plan'), student: tr('Student plan'), lifetime: tr('Premium for life') }[planKindOf(premium.productId) ?? 'yearly']
          : tr('Everything included');

  const sections: {
    label: string;
    rows: {
      thing?: ThingName;
      tone?: Tone;
      icon?: IconName;
      title: string;
      value?: string;
      href?: string;
      toggle?: { value: boolean; onChange: (v: boolean) => void };
      danger?: boolean;
      onPress?: () => void;
    }[];
  }[] = [
    {
      label: tr('Your phone'),
      rows: [
        { thing: 'phone', tone: 'mint', title: tr('Home-screen widgets'), value: tr('Your turtle on your home screen'), href: '/settings/widgets' },
        {
          thing: 'clock', tone: 'gold', title: tr('Your time next to the clock'), value: tr('While you are in an app'),
          toggle: { value: settings.turnClock, onChange: (on) => void settings.setTurnClock(on) },
        },
        {
          thing: 'bell', tone: 'coral', title: tr('1 minute left'), value: allowed ? tr('A message before your shield is back') : tr('Needs notifications, and those are off'),
          toggle: { value: settings.headsUp && allowed, onChange: setHeadsUp },
        },
        { thing: 'lock', tone: 'gold', title: tr('Permissions'), value: tr('What {app} may do on your phone', { app: APP_NAME }), href: '/settings/permissions' },
        { thing: 'shield', tone: 'mint', title: tr('Keep it running'), value: tr('Battery settings per phone brand'), href: '/settings/oem' },
        { thing: 'globe', tone: 'sky', title: tr('Language'), value: languageName(settings.language), href: '/settings/language' },
        { thing: 'calendar', tone: 'mint', title: tr('Your age'), value: AGE_RANGES.find((r) => r.age === settings.age)?.label ?? '', href: '/settings/age' },
      ],
    },
    {
      label: tr('Privacy & help'),
      rows: [
        { thing: 'map', tone: 'gold', title: tr('How {app} works', { app: APP_NAME }), value: tr('In four pictures, and every question'), href: '/how' },
        { thing: 'shield', tone: 'mint', title: tr('About & privacy'), value: tr('What we do and do not do'), href: '/settings/about' },
        { thing: 'pearl', tone: 'sky', title: tr('Awareness library'), value: tr('Every fact, with its source'), href: '/settings/library' },
        ...(CONTACT_EMAIL ? [{ thing: 'heart' as const, tone: 'coral' as const, title: tr('Send feedback'), value: tr('Tell us what you miss'), onPress: () => void Linking.openURL(`mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent(`${APP_NAME} feedback`)}`) }] : []),
        ...(FEATURES.circle ? [{ thing: 'group' as const, tone: 'mint' as const, title: tr('Your circle'), value: tr('Optional, needs an account'), href: '/settings/circle' }] : []),
        { thing: 'chest', tone: 'gold', title: tr('Export my data'), value: tr('Everything {app} keeps, in one file', { app: APP_NAME }), onPress: onExport },
        { icon: 'close', title: tr('Delete everything'), danger: true, onPress: onDelete },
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
      tr('Your agreement, your turtle with all his shells, every total and every setting. This cannot be undone.'),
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
      <ScrollView contentContainerStyle={[styles.content, { paddingTop: insets.top + space.sm, paddingBottom: insets.bottom + TAB_BAR_HEIGHT + space.xl }]}>
        <GameHeader play={play} />
        <Text accessibilityRole="header" style={[t.display, { color: c.textPrimary }]}>{tr('More')}</Text>

        <Pressable
          accessibilityRole="button"
          accessibilityLabel={tr('Premium. {plan}', { plan: planValue })}
          onPress={() => router.push('/settings/subscription')}
          style={({ pressed }) => [styles.plan, { backgroundColor: c.goldTint, borderColor: c.goldBorder, opacity: pressed ? 0.8 : 1 }]}
        >
          <View style={{ flex: 1, gap: 2, paddingVertical: space.base }}>
            <Text style={[t.title, { fontSize: 24, lineHeight: 29, color: c.textPrimary }]}>Premium</Text>
            <Text style={[t.bodyMedium, { fontSize: 15, lineHeight: 20, color: c.goldText }]}>{planValue}</Text>
          </View>
          <Turtle pose={entitled ? 'trophy' : 'hello'} height={98} skin="gold" move="idle" style={{ marginBottom: -4 }} />
          <Icon name="chev" size={20} color={c.goldText} strokeWidth={2.4} />
        </Pressable>
        {accountsAvailable() || INVITES_ENABLED ? (
          <GlassCard padded={false} style={styles.card}>
            {INVITES_ENABLED ? <ListRow first leading={<ThingTile name="gift" tone="coral" />} title={tr('Invite friends')} detail={tr('Three friends, a month of Premium')} onPress={() => router.push('/invite')} /> : null}
            {accountsAvailable() ? <ListRow first={!INVITES_ENABLED} icon="key" title={tr('Account')} detail={account.account ? account.account.email ?? tr('Signed in') : tr('Optional')} onPress={() => router.push('/settings/account')} /> : null}
          </GlassCard>
        ) : null}

        {/* Only in the test app, never in a store file: scripts/check-premium-flag.py. */}
        {PREMIUM_PREVIEW ? <TestCard /> : null}

        <Part title={tr('How it looks')} />
        <Segmented options={[{ value: 'auto', label: tr('Like my phone') }, { value: 'light', label: tr('Day') }, { value: 'dark', label: tr('Night') }]} value={settings.look} onChange={(look) => void settings.setLook(look)} />

        {sections.map((section) => (
          <View key={section.label} style={styles.section}>
            <Part title={section.label} />
            <GlassCard padded={false} style={styles.card}>
              {section.rows.map((row, i) => (
                <ListRow
                  key={row.title}
                  first={i === 0}
                  {...(row.thing ? { leading: <ThingTile name={row.thing} {...(row.tone ? { tone: row.tone } : {})} /> } : {})}
                  {...(row.icon ? { icon: row.icon } : {})}
                  title={row.title}
                  {...(row.value ? { detail: row.value } : {})}
                  {...(row.danger ? { danger: true } : {})}
                  {...(row.toggle ? { toggle: row.toggle } : {})}
                  {...(row.href || row.onPress ? { onPress: () => (row.href ? router.push(row.href as never) : row.onPress?.()) } : {})}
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
  content: { paddingHorizontal: space.lg, gap: space.md },
  section: { gap: space.sm, marginTop: space.xs },
  card: { paddingHorizontal: space.md },
  centered: { alignSelf: 'center', marginTop: space.sm },
  plan: { flexDirection: 'row', alignItems: 'center', gap: space.sm, borderRadius: 26, borderWidth: 2, borderBottomWidth: 5, paddingLeft: space.lg, paddingRight: space.md, minHeight: 104 },
});
