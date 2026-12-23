import React, { useEffect, useState } from 'react';
import { Alert, Share, StyleSheet, Text, TextInput, View } from 'react-native';
import { router } from 'expo-router';

import { GlassButton, GlassCard, Icon, PrimaryButton, SettingsScreen, TextButton, guardDate } from '@/components';
import { WEBSITE } from '@/config/contact';
import { IPHONE } from '@/config/phone';
import { language, tr } from '@/i18n';
import { acceptLockCode, isLocked, keyLink, newSalt, parseLockCode, settle } from '@/lib/siteGuard';
import { useSiteGuard } from '@/store/siteGuard';
import { space, useTheme } from '@/theme';

const MIN_TOUCH = 48;

/**
 * Who holds your key (Geoff, 2026-10-04: option B). You send a friend a link;
 * their browser makes the key and shows it only to them, with a lock code
 * they send back. You type the lock code here. The key itself never passes
 * through this phone (src/lib/siteGuard.ts).
 */
export default function SiteKeyScreen() {
  const { c, t } = useTheme();
  const stored = useSiteGuard((s) => s.guard);
  const loaded = useSiteGuard((s) => s.loaded);
  const save = useSiteGuard((s) => s.save);
  const [name, setName] = useState('');
  const [code, setCode] = useState('');
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    if (!loaded) void useSiteGuard.getState().load();
  }, [loaded]);

  const guard = settle(stored, Date.now());
  const locked = isLocked(guard, Date.now());

  async function sendLink(friend: string, salt: string) {
    const link = keyLink(WEBSITE, salt, language());
    await Share.share({
      message: tr(
        'Hi {name}, can you hold a key for me? I locked some websites with ScreenLimit. Open this link: it gives you a key to keep, and a lock code to send back to me. Only give me the key if I really need it, and ask me why first. {link}',
        { name: friend, link },
      ),
    }).catch(() => undefined);
  }

  async function start() {
    const friend = name.trim();
    if (!friend) {
      setError(tr('Type their name first'));
      return;
    }
    setError(null);
    const salt = newSalt();
    await save({ ...guard, pendingKey: { salt, friend, sentAt: Date.now() } });
    await sendLink(friend, salt);
  }

  async function confirm() {
    if (!parseLockCode(code)) {
      setError(tr('A lock code has 8 letters and numbers, like 7K2M-9QXD'));
      return;
    }
    const next = acceptLockCode(guard, code, Date.now());
    if (!next) return;
    setError(null);
    setCode('');
    await save(next);
  }

  function chooseSomeoneElse() {
    Alert.alert(tr('Choose someone else?'), tr('The key {name} holds stops working.', { name: guard.key?.friend ?? '' }), [
      { text: tr('Cancel'), style: 'cancel' },
      { text: tr('Choose someone else'), onPress: () => void save({ ...guard, key: null, pendingKey: null }) },
    ]);
  }

  return (
    <SettingsScreen help="siteKey" backLabel={tr('Site block')} title={tr('Who holds your key?')} subtitle={tr('Their key ends the lock on gambling and adult sites. You never see it.')}>
      {guard.key ? (
        <GlassCard style={styles.card}>
          <View style={styles.row}>
            <Icon name="key" size={20} color={c.accent} />
            <Text style={[t.bodyMedium, { flex: 1, color: c.textPrimary }]}>
              {tr('Key with {name} since {date}', { name: guard.key.friend, date: guardDate(guard.key.since) })}
            </Text>
          </View>
          {locked ? (
            <>
              <Text style={[t.caption, { color: c.textSecondary }]}>{tr('While the lock is on, the key stays with them.')}</Text>
              {/* Android asks on its own block screen; on an iPhone that page is Apple's. */}
              {IPHONE ? <GlassButton label={tr('Ask {name} for the key', { name: guard.key.friend })} onPress={() => router.push('/pause/site-key')} /> : null}
            </>
          ) : (
            <TextButton label={tr('Choose someone else')} onPress={chooseSomeoneElse} />
          )}
        </GlassCard>
      ) : guard.pendingKey ? (
        <GlassCard style={styles.card}>
          <Text style={[t.heading, { color: c.textPrimary }]}>{tr('Waiting for {name}', { name: guard.pendingKey.friend })}</Text>
          <Text style={[t.body, { color: c.textSecondary }]}>
            {tr('When {name} opens the link, they get your key and a lock code. Type the lock code they send you here.', { name: guard.pendingKey.friend })}
          </Text>
          <TextInput
            accessibilityLabel={tr('Lock code')}
            value={code}
            onChangeText={(v) => {
              setCode(v);
              setError(null);
            }}
            onSubmitEditing={() => void confirm()}
            placeholder="7K2M-9QXD"
            placeholderTextColor={c.textMuted}
            autoCapitalize="characters"
            autoCorrect={false}
            maxLength={12}
            returnKeyType="done"
            style={[t.title, styles.input, { color: c.textPrimary, borderColor: c.glassBorder }]}
          />
          {error ? <Text style={[t.caption, { color: c.amber }]}>{error}</Text> : null}
          <PrimaryButton label={tr('Save the key')} onPress={() => void confirm()} />
          <TextButton label={tr('Send the link again')} onPress={() => void sendLink(guard.pendingKey!.friend, guard.pendingKey!.salt)} />
          <TextButton label={tr('Cancel')} onPress={() => void save({ ...guard, pendingKey: null })} />
        </GlassCard>
      ) : (
        <GlassCard style={styles.card}>
          {[
            [tr('Pick someone you trust'), tr('A friend, partner or family member.')],
            [tr('Send them a link'), tr('Their phone makes your key and shows it only to them.')],
            [tr('Type in their lock code'), tr('They send it back. Then they hold your key.')],
          ].map(([title, sub], i) => (
            <View key={title} style={styles.step}>
              <View style={[styles.dot, { backgroundColor: 'rgba(52,211,153,0.18)' }]}>
                <Text style={[t.caption, { fontWeight: '800', color: c.accent }]}>{i + 1}</Text>
              </View>
              <View style={{ flex: 1, gap: 2 }}>
                <Text style={[t.bodyMedium, { color: c.textPrimary }]}>{title}</Text>
                <Text style={[t.caption, { color: c.textSecondary }]}>{sub}</Text>
              </View>
            </View>
          ))}
          <TextInput
            accessibilityLabel={tr('Their name')}
            value={name}
            onChangeText={(v) => {
              setName(v);
              setError(null);
            }}
            placeholder={tr('Their name')}
            placeholderTextColor={c.textMuted}
            autoCapitalize="words"
            maxLength={30}
            returnKeyType="done"
            style={[t.body, styles.input, { color: c.textPrimary, borderColor: c.glassBorder }]}
          />
          {error ? <Text style={[t.caption, { color: c.amber }]}>{error}</Text> : null}
          <PrimaryButton label={tr('Send the link')} onPress={() => void start()} />
          <Text style={[t.caption, { color: c.textMuted }]}>
            {tr('No account and nothing stored on a server: the key is made on their phone.')}
          </Text>
        </GlassCard>
      )}
    </SettingsScreen>
  );
}

const styles = StyleSheet.create({
  card: { gap: space.md },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  step: { flexDirection: 'row', gap: space.md, alignItems: 'flex-start' },
  dot: { width: 28, height: 28, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  input: { minHeight: MIN_TOUCH, borderWidth: 1, borderRadius: 14, paddingHorizontal: space.md },
});
