import React, { useEffect, useRef, useState } from 'react';
import { Alert, Pressable, ScrollView, Share, StyleSheet, Text, TextInput, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { GlassButton, Icon, PrimaryButton, Reveal, ScreenBackground, TalkSheet, TextButton, guardDate } from '@/components';
import { tr, trCount } from '@/i18n';
import { formatClock } from '@/lib/format';
import { KEY_LENGTH, keyWaitUntil, offAt, requestOff, settle, tryKey } from '@/lib/siteGuard';
import { leavePause, leavePauseTo } from '@/services/foregroundWatcher';
import { useSiteGuard } from '@/store/siteGuard';
import { space, useTheme } from '@/theme';
import { Turtle } from '@/turtle';

/**
 * "Really need it?" (Geoff, 2026-10-04: PK4). Ask the friend for the key and
 * type it in: the right key ends the lock (the switches stay on until the
 * user switches them off). Can't reach them: switching off takes 24 hours.
 */
export default function SiteKeyScreen() {
  const { c, t } = useTheme();
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{ demo?: string }>();
  const stored = useSiteGuard((s) => s.guard);
  const loaded = useSiteGuard((s) => s.loaded);
  const save = useSiteGuard((s) => s.save);
  const [digits, setDigits] = useState('');
  const [message, setMessage] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const [talk, setTalk] = useState(false);
  const input = useRef<TextInput>(null);
  useEffect(() => {
    if (!loaded) void useSiteGuard.getState().load();
  }, [loaded]);

  const now = Date.now();
  const guard = settle(stored, now);
  const friend = guard.key?.friend ?? null;
  const waitUntil = keyWaitUntil(guard, now);
  const switchOffAt = offAt(guard);

  async function check(value: string) {
    const attempt = tryKey(guard, value, Date.now());
    await save(attempt.guard);
    setDigits('');
    if (attempt.ok) {
      setDone(true);
      setMessage(null);
      return;
    }
    setMessage(
      attempt.waitUntil
        ? tr('Too many tries. Try again at {time}.', { time: formatClock(new Date(attempt.waitUntil)) })
        : trCount(attempt.left, 'That’s not the key. {n} try left.', 'That’s not the key. {n} tries left.'),
    );
  }

  function type(value: string) {
    const clean = value.replace(/\D/g, '').slice(0, KEY_LENGTH);
    setDigits(clean);
    setMessage(null);
    if (clean.length === KEY_LENGTH) void check(clean);
  }

  function askFriend() {
    void Share.share({ message: tr('{name}, can I have my Turtle Mode key? Ask me why first.', { name: friend ?? '' }) }).catch(() => undefined);
  }

  function switchOffLater() {
    Alert.alert(tr('Switch off in 24 hours?'), tr('The lock ends 24 hours from now. Until then you can still change your mind.'), [
      { text: tr('Keep it locked'), style: 'cancel' },
      { text: tr('Switch off in 24 hours'), onPress: () => void save(requestOff(guard, Date.now())) },
    ]);
  }

  if (done || !guard.lock) {
    return (
      <ScreenBackground>
        <View style={[styles.content, { paddingTop: insets.top + space.xxl, paddingBottom: insets.bottom + space.xl }]}>
          <View style={styles.top}>
            <View style={styles.unlock}>
              <Turtle pose="hello" height={170} move="hop" />
            </View>
            <Reveal play={done} delay={900} style={styles.top}>
              <Text accessibilityRole="header" style={[t.display, styles.title, { color: c.textPrimary }]}>{tr('The lock is off.')}</Text>
              <Text style={[t.body, { color: c.textSecondary }]}>{tr('The switches stay on until you switch them off yourself, in Websites.')}</Text>
            </Reveal>
          </View>
          <Reveal play={done} delay={1300} style={styles.actions}>
            <PrimaryButton label={tr('Leave this site')} onPress={() => void (params.demo ? router.back() : leavePause('home'))} />
            <TextButton label={tr('Go to Websites')} onPress={() => (params.demo ? router.back() : leavePauseTo('/settings/sites'))} />
          </Reveal>
        </View>
      </ScreenBackground>
    );
  }

  return (
    <ScreenBackground>
      <ScrollView style={{ marginTop: insets.top }} keyboardShouldPersistTaps="handled" contentContainerStyle={[styles.content, { paddingTop: space.lg, paddingBottom: insets.bottom + space.xl }]}>
        <View style={styles.top}>
          <TextButton label={tr('‹ Back')} onPress={() => router.back()} style={{ alignSelf: 'flex-start' }} />
          <Text accessibilityRole="header" style={[t.display, styles.title, { color: c.textPrimary }]}>{tr('Really need it?')}</Text>
          <Text style={[t.body, { color: c.textSecondary }]}>
            {friend ? tr('Then ask {name} for your key. You can still decide not to.', { name: friend }) : tr('No one holds a key. Switching off takes 24 hours.')}
          </Text>
        </View>

        {friend ? (
          <View style={styles.actions}>
            <GlassButton label={tr('Message {name}', { name: friend })} onPress={askFriend} />
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={tr('Type {name}’s key, {n} digits', { name: friend, n: KEY_LENGTH })}
              disabled={waitUntil !== null}
              onPress={() => input.current?.focus()}
              style={styles.boxes}
            >
              {Array.from({ length: KEY_LENGTH }, (_, i) => (
                <View key={i} style={[styles.box, { borderColor: i < digits.length ? c.accent : c.glassBorder, backgroundColor: c.glass, opacity: waitUntil ? 0.4 : 1 }]}>
                  {/* Each digit drops into its box. */}
                  <Reveal key={`${i}-${digits[i] ?? ''}`} play={digits[i] !== undefined} duration={250} kind="pop">
                    <Text style={[t.title, { color: c.textPrimary }]}>{digits[i] ?? ''}</Text>
                  </Reveal>
                </View>
              ))}
            </Pressable>
            <TextInput
              ref={input}
              value={digits}
              onChangeText={type}
              keyboardType="number-pad"
              maxLength={KEY_LENGTH}
              editable={waitUntil === null}
              autoFocus={waitUntil === null}
              caretHidden
              style={styles.hiddenInput}
              accessibilityElementsHidden
              importantForAccessibility="no"
            />
            {message || waitUntil ? (
              <Text accessibilityLiveRegion="polite" style={[t.caption, { color: c.amber }]}>
                {message ?? tr('Too many tries. Try again at {time}.', { time: formatClock(new Date(waitUntil!)) })}
              </Text>
            ) : (
              <Text style={[t.caption, { color: c.textMuted }]}>{tr('With the key, the lock ends.')}</Text>
            )}
          </View>
        ) : null}

        <View style={styles.actions}>
          <Pressable
            accessibilityRole="button"
            onPress={() => setTalk(true)}
            style={({ pressed }) => [styles.talk, { borderColor: c.glassBorder, backgroundColor: c.glass, opacity: pressed ? 0.85 : 1 }]}
          >
            <Icon name="msg" size={20} color={c.accent} />
            <View style={{ flex: 1, gap: 2 }}>
              <Text style={[t.bodyMedium, { color: c.textPrimary }]}>{tr('Talk to someone')}</Text>
              <Text style={[t.caption, { color: c.textMuted }]}>{tr('Free and anonymous, by chat or phone')}</Text>
            </View>
          </Pressable>
          {switchOffAt ? (
            <Text style={[t.caption, { color: c.amber, textAlign: 'center' }]}>{tr('Switches off on {date}.', { date: guardDate(switchOffAt, true) })}</Text>
          ) : (
            <TextButton label={friend ? tr('Can’t reach {name}? Switch off takes 24 hours', { name: friend }) : tr('Switch off · takes 24 hours')} onPress={switchOffLater} />
          )}
        </View>
      </ScrollView>
      <TalkSheet visible={talk} onClose={() => setTalk(false)} category={guard.gambling ? 'gambling' : 'adult'} />
    </ScreenBackground>
  );
}

const styles = StyleSheet.create({
  content: { flexGrow: 1, paddingHorizontal: space.lg, justifyContent: 'space-between', gap: space.xl },
  top: { gap: space.md },
  unlock: { alignItems: 'flex-start', paddingBottom: space.sm },
  title: { fontSize: 32, lineHeight: 38 },
  actions: { gap: space.md },
  boxes: { flexDirection: 'row', gap: 6, minHeight: 56 },
  box: { flex: 1, height: 56, borderRadius: 14, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  hiddenInput: { position: 'absolute', width: 1, height: 1, opacity: 0 },
  talk: { flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: 64, padding: space.md, borderRadius: 20, borderWidth: 2, borderBottomWidth: 4 },
});
