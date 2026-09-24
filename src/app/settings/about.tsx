import React from 'react';
import { Linking, StyleSheet, Text } from 'react-native';

import { Chip, GlassCard, GlassButton, Logo, SettingsScreen } from '@/components';
import { space, useTheme } from '@/theme';

const SITE = 'https://getscreenlimit.com';

/** About & privacy — the promises, in plain words. */
export default function About() {
  const { c, t } = useTheme();

  const promises = [
    {
      title: 'Your usage never leaves this phone',
      body: 'Which apps you open, how long, what you answered during a pause — all of it lives in a database on your device and nowhere else.',
    },
    {
      title: 'No analytics, no ads, no trackers',
      body: 'There is no analytics SDK in this app. We genuinely do not know how you use it.',
    },
    {
      title: 'We never read your messages',
      body: 'The accessibility service reports which app is in front. It only looks inside an app if you switch on Feed filter, Browser AI or block a website, and then only at the parts those features need: which screen is open, or the address in your browser.',
    },
    {
      title: 'We never type or tap for you',
      body: 'ScreenLimit shows a screen and gets out of the way. It does not drive other apps.',
    },
    {
      title: 'Every pause is escapable',
      body: '"Open anyway" is always there. The hard block is opt-in, and always has an emergency unlock.',
    },
    {
      title: 'We never stop you leaving',
      body: 'No Device Admin, nothing that blocks uninstalling. You can switch off our permissions any time.',
    },
    {
      title: 'Facts, not advice',
      body: 'Every fact shows its source, its year and how strong the evidence is. ScreenLimit makes no medical or therapeutic claims.',
    },
  ];

  return (
    <SettingsScreen backLabel="Settings" title="About & privacy">
      <Logo height={56} />
      <Text style={[t.body, { color: c.textSecondary }]}>
        ScreenLimit is an awareness app for phone and AI use. Use your phone. Don&apos;t let it use
        you.
      </Text>

      {promises.map((p) => (
        <GlassCard key={p.title} style={styles.card}>
          <Text style={[t.heading, { color: c.textPrimary }]}>{p.title}</Text>
          <Text style={[t.caption, { color: c.textSecondary }]}>{p.body}</Text>
        </GlassCard>
      ))}

      <GlassCard style={styles.card}>
        <Text style={[t.label, { color: c.textMuted }]}>The only network traffic</Text>
        <Text style={[t.body, { color: c.textPrimary }]}>
          Purchases: Google Play and RevenueCat, our payment service, see an anonymous number and
          what you bought, never how you use your phone. And the minimal circle data, if you choose
          to link with someone. Nothing else, ever.
        </Text>
      </GlassCard>

      <GlassButton label="Privacy policy" onPress={() => void Linking.openURL(`${SITE}/privacy`)} />
      <GlassButton label="Terms" onPress={() => void Linking.openURL(`${SITE}/terms`)} />
      <GlassButton
        label="Delete my account"
        onPress={() => void Linking.openURL(`${SITE}/delete-account`)}
      />
      <GlassButton label="The science" onPress={() => void Linking.openURL(`${SITE}/science`)} />

      <Chip label="18+ · not a medical device" tone="neutral" style={styles.centered} />
    </SettingsScreen>
  );
}

const styles = StyleSheet.create({
  card: { gap: space.xs },
  centered: { alignSelf: 'center' },
});
