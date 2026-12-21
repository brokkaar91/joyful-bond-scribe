import React, { useEffect, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, TextInput, View } from 'react-native';

import { tr } from '@/i18n';
import { cleanCode, isCode, isEmail, resendWait } from '@/lib/account';
import { clearPendingStudentCheck, confirmStudentCode, pendingStudentCheck, startStudentCheck, type StudentError } from '@/services/student';
import { MIN_TOUCH, space, useTheme } from '@/theme';

import { GlassButton, PrimaryButton, TextButton } from './Buttons';
import GlassCard from './GlassCard';

function errorText(error: StudentError): string {
  switch (error) {
    case 'invalid-email':
      return tr('That doesn’t look like an e-mail address.');
    case 'not-school':
      return tr('Use the e-mail address from your school. Gmail, Hotmail, Outlook and other personal addresses don’t work.');
    case 'used':
      return tr('This school address already unlocked the student price. Bought it on another phone? Tap “Restore purchases”. Something not right? Mail hello@getscreenlimit.com.');
    case 'wrong-code':
      return tr('That code doesn’t work. Check the latest e-mail, or send a new code.');
    case 'too-many':
      return tr('Too many tries. Wait a minute and try again.');
    case 'unavailable':
      return tr('The student check isn’t available yet. Try again later, or pick another plan.');
    case 'network':
      return tr('No connection. Check your internet and try again.');
    default:
      return tr('Something went wrong. Try again in a moment.');
  }
}

/**
 * The student price only after a code sent to a school address (Geoff,
 * 2026-12-13; it used to be a tick box anyone could tick). Calls onVerified
 * once the code is right.
 */
export function StudentCheck({ onVerified }: { onVerified: () => void }) {
  const { c, t } = useTheme();
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [ticket, setTicket] = useState<string | null>(null);
  const [sentAt, setSentAt] = useState<number | null>(null);
  const [now, setNow] = useState(Date.now());
  const [busy, setBusy] = useState<'send' | 'verify' | null>(null);
  const [error, setError] = useState<string | null>(null);

  // A code sent earlier still works, however late the mail came: pick up where they left off.
  useEffect(() => {
    void pendingStudentCheck().then((p) => {
      if (!p) return;
      setTicket(p.ticket);
      setEmail(p.email);
    });
  }, []);

  useEffect(() => {
    if (sentAt === null) return;
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, [sentAt]);

  async function send() {
    setBusy('send');
    setError(null);
    const r = await startStudentCheck(email);
    setBusy(null);
    if (r.ok) {
      setTicket(r.ticket);
      setSentAt(Date.now());
      setNow(Date.now());
      setCode('');
    } else setError(errorText(r.error));
  }

  async function verify() {
    if (!ticket) return;
    setBusy('verify');
    setError(null);
    const r = await confirmStudentCode(ticket, code);
    setBusy(null);
    if (r.ok) onVerified();
    else setError(errorText(r.error));
  }

  const wait = resendWait(sentAt, now);

  return (
    <GlassCard style={styles.card}>
      <Text style={[t.heading, { color: c.textPrimary }]}>{tr('Show that you’re a student')}</Text>
      {ticket === null ? (
        <>
          <Text style={[t.caption, { color: c.textSecondary }]}>
            {tr('Type the e-mail address from your university, university of applied sciences or MBO. We send a code there. We don’t keep the address.')}
          </Text>
          <TextInput
            accessibilityLabel={tr('Your school e-mail address')}
            value={email}
            onChangeText={(v) => setEmail(v.slice(0, 254))}
            placeholder={tr('you@student.school.nl')}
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
          <Text style={[t.body, { color: c.textSecondary }]}>{tr('We sent a code to {email}. School mail can take a while; the code keeps working, also if you close the app.', { email: email.trim() })}</Text>
          <TextInput
            accessibilityLabel={tr('The code from the e-mail')}
            value={code}
            onChangeText={(v) => setCode(cleanCode(v).slice(0, 6))}
            placeholder="123456"
            placeholderTextColor={c.textMuted}
            keyboardType="number-pad"
            autoComplete="one-time-code"
            textContentType="oneTimeCode"
            maxLength={6}
            style={[t.title, styles.input, styles.code, { color: c.textPrimary, borderColor: c.glassBorder }]}
          />
          <PrimaryButton label={busy === 'verify' ? tr('One moment…') : tr('Confirm')} disabled={busy !== null || !isCode(code)} onPress={() => void verify()} />
          <View style={styles.row}>
            <TextButton
              label={tr('Other e-mail')}
              onPress={() => {
                setTicket(null);
                setCode('');
                setError(null);
                setSentAt(null);
                void clearPendingStudentCheck();
              }}
            />
            <TextButton
              label={wait > 0 ? tr('Send again in {s} s', { s: wait }) : tr('Send again')}
              disabled={wait > 0 || busy !== null}
              onPress={() => void send()}
            />
          </View>
        </>
      )}
      {busy ? <ActivityIndicator color={c.accent} /> : null}
      {error ? (
        <Text accessibilityRole="alert" style={[t.caption, { color: c.amber }]}>
          {error}
        </Text>
      ) : null}
    </GlassCard>
  );
}

const styles = StyleSheet.create({
  card: { gap: space.md },
  input: { minHeight: MIN_TOUCH, borderWidth: 1, borderRadius: 14, paddingHorizontal: space.md },
  code: { textAlign: 'center', letterSpacing: 6 },
  row: { flexDirection: 'row', justifyContent: 'space-between' },
});
