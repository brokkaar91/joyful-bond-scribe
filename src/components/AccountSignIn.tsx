import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { googleAvailable } from '@/config/accounts';
import { IPHONE } from '@/config/phone';
import { cleanCode, isCode, isEmail, resendWait } from '@/lib/account';
import {
  saveMarketingChoice,
  sendEmailCode,
  signInWithGoogle,
  verifyEmailCode,
  type Account,
  type AccountError,
} from '@/services/account';
import { useAccount } from '@/store/account';
import { MIN_TOUCH, space, useTheme } from '@/theme';
import { tr } from '@/i18n';

import { GlassButton, PrimaryButton, TextButton } from './Buttons';
import Icon from './Icon';

export function accountErrorText(error: AccountError): string | null {
  switch (error) {
    case 'cancelled':
      return null;
    case 'invalid-email':
      return tr('That doesn’t look like an e-mail address.');
    case 'invalid-code':
      return tr('That code doesn’t work. Check the latest e-mail, or send a new code.');
    case 'too-many':
      return tr('Too many tries. Wait a minute and try again.');
    case 'network':
      return tr('No connection. Check your internet and try again.');
    case 'unavailable':
      return tr('Signing in isn’t available in this version.');
    default:
      return tr('Something went wrong. Try again in a moment.');
  }
}

/**
 * Sign in with Google or an e-mail code (no password), with a separate,
 * unticked box for marketing e-mail. Used before the paywall and in Settings
 * → Account. Calls onDone once signed in and the marketing choice is saved.
 */
export function AccountSignIn({ onDone }: { onDone: (account: Account) => void }) {
  const { c, t } = useTheme();
  const setAccount = useAccount((s) => s.set);
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [sentAt, setSentAt] = useState<number | null>(null);
  const [now, setNow] = useState(Date.now());
  const [marketing, setMarketing] = useState(false);
  const [busy, setBusy] = useState<'google' | 'send' | 'verify' | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (sentAt === null) return;
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, [sentAt]);

  async function finish(account: Account) {
    // The choice is saved with the account; if that fails, the account still works.
    await saveMarketingChoice(marketing).catch(() => undefined);
    setAccount(account);
    onDone(account);
  }

  async function google() {
    setBusy('google');
    setError(null);
    const r = await signInWithGoogle();
    setBusy(null);
    if (r.ok) await finish(r.value);
    else setError(accountErrorText(r.error));
  }

  async function send() {
    setBusy('send');
    setError(null);
    const r = await sendEmailCode(email);
    setBusy(null);
    if (r.ok) {
      setSentAt(Date.now());
      setNow(Date.now());
      setCode('');
    } else setError(accountErrorText(r.error));
  }

  async function verify() {
    setBusy('verify');
    setError(null);
    const r = await verifyEmailCode(email, code);
    setBusy(null);
    if (r.ok) await finish(r.value);
    else setError(accountErrorText(r.error));
  }

  const wait = resendWait(sentAt, now);

  return (
    <View style={styles.wrap}>
      {sentAt === null ? (
        <>
          {/* Next to Google, Apple wants its own button too: for now an iPhone has the e-mail code. */}
          {googleAvailable() && !IPHONE ? (
            <>
              <PrimaryButton label={busy === 'google' ? tr('One moment…') : tr('Continue with Google')} disabled={busy !== null} onPress={() => void google()} />
              <View style={styles.or}>
                <View style={[styles.line, { backgroundColor: c.glassBorder }]} />
                <Text style={[t.caption, { color: c.textMuted }]}>{tr('or with your e-mail')}</Text>
                <View style={[styles.line, { backgroundColor: c.glassBorder }]} />
              </View>
            </>
          ) : null}
          <TextInput
            accessibilityLabel={tr('Your e-mail address')}
            value={email}
            onChangeText={(v) => setEmail(v.slice(0, 254))}
            placeholder={tr('you@example.com')}
            placeholderTextColor={c.textMuted}
            keyboardType="email-address"
            autoCapitalize="none"
            autoComplete="email"
            autoCorrect={false}
            textContentType="emailAddress"
            style={[t.body, styles.input, { color: c.textPrimary, borderColor: c.glassBorder }]}
          />
          <GlassButton
            label={busy === 'send' ? tr('Sending…') : tr('Send me a code')}
            disabled={busy !== null || !isEmail(email)}
            onPress={() => void send()}
          />
        </>
      ) : (
        <>
          <Text style={[t.body, { color: c.textSecondary }]}>{tr('We sent a code to {email}. Type it here.', { email: email.trim() })}</Text>
          <TextInput
            accessibilityLabel={tr('The code from the e-mail')}
            value={code}
            onChangeText={(v) => setCode(cleanCode(v))}
            placeholder="123456"
            placeholderTextColor={c.textMuted}
            keyboardType="number-pad"
            autoComplete="one-time-code"
            textContentType="oneTimeCode"
            maxLength={10}
            style={[t.title, styles.input, styles.code, { color: c.textPrimary, borderColor: c.glassBorder }]}
          />
          <PrimaryButton label={busy === 'verify' ? tr('One moment…') : tr('Confirm')} disabled={busy !== null || !isCode(code)} onPress={() => void verify()} />
          <View style={styles.row}>
            <TextButton label={tr('Other e-mail')} onPress={() => setSentAt(null)} />
            <TextButton
              label={wait > 0 ? tr('Send again in {s} s', { s: wait }) : tr('Send again')}
              disabled={wait > 0 || busy !== null}
              onPress={() => void send()}
            />
          </View>
        </>
      )}

      {busy === 'send' || busy === 'verify' ? <ActivityIndicator color={c.accent} /> : null}
      {error ? <Text style={[t.caption, { color: c.amber }]}>{error}</Text> : null}

      <Pressable
        accessibilityRole="checkbox"
        accessibilityState={{ checked: marketing }}
        accessibilityLabel={tr('Send me tips and news by e-mail. You can stop any time.')}
        onPress={() => setMarketing((m) => !m)}
        style={styles.check}
      >
        <View style={[styles.box, { borderColor: marketing ? c.accent : c.glassBorder, backgroundColor: marketing ? c.accent : 'transparent' }]}>
          {marketing ? <Icon name="check" size={14} color={c.textOnAccent} strokeWidth={3} /> : null}
        </View>
        <Text style={[t.caption, { flex: 1, color: c.textSecondary }]}>{tr('Send me tips and news by e-mail. You can stop any time.')}</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: space.md },
  or: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  line: { flex: 1, height: 1 },
  input: { minHeight: MIN_TOUCH, borderWidth: 1, borderRadius: 14, paddingHorizontal: space.md },
  code: { textAlign: 'center', letterSpacing: 6 },
  row: { flexDirection: 'row', justifyContent: 'space-between' },
  check: { flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: MIN_TOUCH },
  box: { width: 24, height: 24, borderRadius: 7, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
});
