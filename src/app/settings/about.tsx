import React from 'react';
import { Linking, StyleSheet, Text } from 'react-native';

import { Chip, GlassCard, GlassButton, LogoLockup, SettingsScreen } from '@/components';
import { accountsAvailable } from '@/config/accounts';
import { FEATURES } from '@/config/features';
import { space, useTheme } from '@/theme';
import { sitePath, tr } from '@/i18n';

const SITE = 'https://getscreenlimit.com';

/** A page of the website, in the app's language. */
const page = (path: string) => `${SITE}${sitePath(path)}`;

/** About & privacy — the promises, in plain words. */
export default function About() {
  const { c, t } = useTheme();

  const promises = [
    {
      title: tr('Your usage never leaves this phone'),
      body: tr('Which apps you open, how long, what you agreed on and what you chose at your shield: all of it is in a database on your phone and nowhere else.'),
    },
    {
      title: tr('No analytics, no ads, no trackers'),
      body: tr('There is no analytics SDK in this app. We genuinely do not know how you use it.'),
    },
    {
      title: tr('We never read your messages'),
      body: FEATURES.browserAi
        ? tr('The accessibility service reports which app is in front. It only looks inside an app if you switch on Browser AI or close a website, and then only at the address in your browser.')
        : tr('The accessibility service reports which app is in front. It only looks inside an app if you close a website, and then only at the address in your browser.'),
    },
    {
      title: tr('We never type or tap for you'),
      body: tr('Turtle Mode shows a screen and gets out of the way. It does not drive other apps.'),
    },
    {
      title: tr('There is always a way out'),
      body: tr('Once a day there is an emergency button on every shield. You can always change your agreement, and switch Turtle Mode off whenever you want.'),
    },
    {
      title: tr('We never stop you leaving'),
      body: tr('No Device Admin, nothing that blocks uninstalling. You can switch off our permissions any time.'),
    },
    {
      title: tr('Facts, not advice'),
      body: tr('Every fact shows its source, its year and how strong the evidence is. Turtle Mode makes no medical or therapeutic claims.'),
    },
  ];

  return (
    <SettingsScreen backLabel={tr('Settings')} title={tr('About & privacy')}>
      <LogoLockup height={56} fontSize={28} />
      <Text style={[t.body, { color: c.textSecondary }]}>
        {tr('One agreement with yourself, and a turtle that keeps an eye on it.')}
      </Text>

      {promises.map((p) => (
        <GlassCard key={p.title} style={styles.card}>
          <Text style={[t.heading, { color: c.textPrimary }]}>{p.title}</Text>
          <Text style={[t.caption, { color: c.textSecondary }]}>{p.body}</Text>
        </GlassCard>
      ))}

      <GlassCard style={styles.card}>
        <Text style={[t.label, { color: c.textMuted }]}>{tr('The only network traffic')}</Text>
        <Text style={[t.body, { color: c.textPrimary }]}>
          {tr('Purchases: Google Play and RevenueCat, our payment service, see an anonymous number and what you bought, never how you use your phone. Inviting friends uses that same anonymous number, to count who joined. And your school email address, only if you ask for the student price.')}
        </Text>
        {accountsAvailable() ? (
          <Text style={[t.body, { color: c.textPrimary }]}>
            {tr('If you sign in: your e-mail address, and whether you want our e-mails, kept by Supabase in the EU. You can delete the account any time in Settings → Account.')}
          </Text>
        ) : null}
        <Text style={[t.body, { color: c.textPrimary }]}>{tr('Your screen time and your apps never go through a server.')}</Text>
      </GlassCard>

      <GlassButton label={tr('Privacy policy')} onPress={() => void Linking.openURL(page('/privacy'))} />
      <GlassButton label={tr('Terms')} onPress={() => void Linking.openURL(page('/terms'))} />
      <GlassButton
        label={tr('How to delete your data')}
        onPress={() => void Linking.openURL(page('/delete-account'))}
      />
      <GlassButton label={tr('The science')} onPress={() => void Linking.openURL(page('/science'))} />

      <Chip label={tr('13+ · not a medical device')} tone="neutral" style={styles.centered} />
    </SettingsScreen>
  );
}

const styles = StyleSheet.create({
  card: { gap: space.xs },
  centered: { alignSelf: 'center' },
});
