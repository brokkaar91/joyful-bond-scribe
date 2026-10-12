import React, { useEffect, useState } from 'react';
import { Linking, StyleSheet, Text, TextInput, View } from 'react-native';

import { WEBSITE } from '@/config/contact';
import { NEWSLETTER_ENABLED } from '@/config/features';
import { language, tr } from '@/i18n';
import {
  dismissNewsletter,
  newsletterState,
  subscribeNewsletter,
  type NewsletterState,
} from '@/services/newsletter';
import { MIN_TOUCH, space, useTheme } from '@/theme';
import { PrimaryButton, TextButton } from './Buttons';
import GlassCard from './GlassCard';

/**
 * An invitation, never a wall: one email field, shown at a good moment (the
 * challenge result, the weekly report), gone for good after "Not now" or a
 * sign-up. Only the address is sent, never any screen time.
 */
export default function NewsletterCard({ source }: { source: 'app-challenge' | 'app-report' }) {
  const { c, t } = useTheme();
  const [state, setState] = useState<NewsletterState | null>(null);
  const [email, setEmail] = useState('');
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState('');
  const [sent, setSent] = useState(false);

  useEffect(() => {
    if (!NEWSLETTER_ENABLED) return;
    void newsletterState().then(setState).catch(() => setState('dismissed'));
  }, []);

  if (!NEWSLETTER_ENABLED || state === null || (state !== 'open' && !sent)) return null;

  if (sent) {
    return (
      <GlassCard style={styles.card}>
        <Text style={[t.heading, { color: c.textPrimary }]}>{tr('Check your inbox')}</Text>
        <Text style={[t.body, { fontSize: 15, color: c.textSecondary }]}>
          {tr('Tap the link in the email we just sent to confirm. Nothing arrived? Look in your spam folder.')}
        </Text>
      </GlassCard>
    );
  }

  async function submit() {
    setProblem('');
    setBusy(true);
    const result = await subscribeNewsletter(email, source);
    setBusy(false);
    if (result === 'ok') setSent(true);
    else if (result === 'invalid') setProblem(tr('That doesn’t look like an email address.'));
    else setProblem(tr('That didn’t work. Check your connection and try again.'));
  }

  return (
    <GlassCard style={styles.card}>
      <Text style={[t.heading, { color: c.textPrimary }]}>{tr('One short tip a week?')}</Text>
      <Text style={[t.body, { fontSize: 15, color: c.textSecondary }]}>
        {tr('Leave your email for one practical tip a week and news about ScreenLimit. Only your address is sent, never your screen time. For ages 16 and over.')}
      </Text>
      <TextInput
        accessibilityLabel={tr('Email address')}
        value={email}
        onChangeText={setEmail}
        placeholder={tr('you@email.com')}
        placeholderTextColor={c.textMuted}
        keyboardType="email-address"
        autoCapitalize="none"
        autoComplete="email"
        autoCorrect={false}
        maxLength={254}
        returnKeyType="send"
        onSubmitEditing={() => void submit()}
        style={[t.body, styles.input, { color: c.textPrimary, borderColor: c.glassBorder }]}
      />
      {problem ? (
        <Text accessibilityRole="alert" style={[t.caption, { color: c.amber }]}>
          {problem}
        </Text>
      ) : null}
      <PrimaryButton
        label={busy ? tr('One moment…') : tr('Sign me up')}
        disabled={busy || email.trim().length === 0}
        onPress={() => void submit()}
      />
      <View style={styles.row}>
        <TextButton
          label={tr('Not now')}
          onPress={() => {
            setState('dismissed');
            void dismissNewsletter();
          }}
        />
        <TextButton label={tr('How we handle it')} onPress={() => void Linking.openURL(`${WEBSITE}${language() === 'nl' ? '/nl' : ''}/privacy/`)} />
      </View>
    </GlassCard>
  );
}

const styles = StyleSheet.create({
  card: { gap: space.sm, borderRadius: 24 },
  input: { minHeight: MIN_TOUCH, borderWidth: 1, borderRadius: 14, paddingHorizontal: space.md },
  row: { flexDirection: 'row', justifyContent: 'space-between', flexWrap: 'wrap' },
});
