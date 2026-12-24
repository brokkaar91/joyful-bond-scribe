import React, { useEffect, useState } from 'react';
import { Alert, Linking, Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';

import { helpLinesFor } from '@/data/help';
import { dateLocale, language, tr } from '@/i18n';
import { phoneRegion } from '@/i18n/detect';
import { formatClock } from '@/lib/format';
import type { SiteCategory } from '@/lib/siteCategories';
import { LOCK_DAYS, activeCategories, cancelOff, lockFor, offAt, requestOff, setCategory, settle } from '@/lib/siteGuard';
import { useSiteGuard } from '@/store/siteGuard';
import { space, useTheme } from '@/theme';

import AccessibilityNotice, { useNeedsAccessibility } from './AccessibilityNotice';
import { PrimaryButton, TextButton } from './Buttons';
import GlassCard from './GlassCard';
import Icon, { type IconName } from './Icon';
import { Toggle } from './Primitives';
import useCloseWhenLeft from './useCloseWhenLeft';

/** "3 November", or "Monday 5 October, 12:00" with the time. */
export function guardDate(ms: number, withTime = false): string {
  const d = new Date(ms);
  const day = d.toLocaleDateString(dateLocale(), withTime ? { weekday: 'long', day: 'numeric', month: 'long' } : { day: 'numeric', month: 'long' });
  return withTime ? `${day}, ${formatClock(d)}` : day;
}

/** "Talk to someone": real, free, anonymous places, the ones about this category first. */
export function TalkSheet({ visible, onClose, category }: { visible: boolean; onClose: () => void; category: SiteCategory | null }) {
  const { c, t } = useTheme();
  useCloseWhenLeft(onClose);
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable accessibilityRole="button" accessibilityLabel={tr('Close')} style={styles.scrim} onPress={onClose} />
      <View style={[styles.sheet, { backgroundColor: '#121629' }]}>
        <View style={styles.handle} />
        <Text accessibilityRole="header" style={[t.title, { color: c.textPrimary }]}>{tr('Talk to someone')}</Text>
        <Text style={[t.caption, { color: c.textSecondary }]}>{tr('Free and anonymous. You don’t have to have it all figured out.')}</Text>
        {helpLinesFor(category, language(), phoneRegion()).map((line) => (
          <Pressable
            key={line.id}
            accessibilityRole="link"
            accessibilityLabel={`${line.name}, ${line.what()}`}
            onPress={() => void Linking.openURL(line.url)}
            style={({ pressed }) => [styles.line, { borderColor: c.glassBorder, opacity: pressed ? 0.8 : 1 }]}
          >
            <View style={{ flex: 1, gap: 2 }}>
              <Text style={[t.bodyMedium, { color: c.textPrimary }]}>
                {line.name} <Text style={[t.caption, { color: c.textMuted }]}>· {line.country}</Text>
              </Text>
              <Text style={[t.caption, { color: c.textSecondary }]}>{line.what()}</Text>
            </View>
            <Icon name="chev" size={16} color={c.textMuted} />
          </Pressable>
        ))}
        <TextButton label={tr('Close')} onPress={onClose} />
      </View>
    </Modal>
  );
}

function Row({ icon, tint, title, sub, children }: { icon: IconName | '18+'; tint: string; title: string; sub: string; children?: React.ReactNode }) {
  const { c, t } = useTheme();
  return (
    <View style={styles.row}>
      <View style={[styles.tile, { backgroundColor: tint }]}>
        {icon === '18+' ? <Text style={[t.caption, { fontWeight: '800', color: '#FBCFE8' }]}>18+</Text> : <Icon name={icon} size={20} color="#FDE68A" />}
      </View>
      <View style={{ flex: 1, gap: 2 }}>
        <Text style={[t.bodyMedium, { color: c.textPrimary }]}>{title}</Text>
        <Text style={[t.caption, { color: c.textMuted }]}>{sub}</Text>
      </View>
      {children}
    </View>
  );
}

/**
 * PK4: on top of the Websites tab. Two switches, the lock, and what helps
 * when it gets hard (someone to talk to, a friend who holds the key). Free.
 */
export function SiteGuardCard() {
  const { c, t } = useTheme();
  const stored = useSiteGuard((s) => s.guard);
  const loaded = useSiteGuard((s) => s.loaded);
  const save = useSiteGuard((s) => s.save);
  const needsAccessibility = useNeedsAccessibility();
  useEffect(() => {
    if (!loaded) void useSiteGuard.getState().load();
  }, [loaded]);
  const [days, setDays] = useState<number | null>(30);
  const [talk, setTalk] = useState(false);
  const now = Date.now();
  const guard = settle(stored, now);
  const locked = guard.lock !== null;
  const anyOn = activeCategories(guard).length > 0;
  const switchOffAt = offAt(guard);

  function toggle(category: SiteCategory, on: boolean) {
    const result = setCategory(guard, category, on, Date.now());
    if (result.refused) {
      Alert.alert(
        tr('Locked'),
        guard.lock?.until
          ? tr('This stays on until {date}. Your friend’s key ends the lock early, or ask to switch off: that takes 24 hours.', { date: guardDate(guard.lock.until) })
          : tr('This stays on for good. Your friend’s key ends the lock, or ask to switch off: that takes 24 hours.'),
      );
      return;
    }
    void save(result.guard);
  }

  function lock() {
    const until = days === null ? tr('for good') : tr('until {date}', { date: guardDate(Date.now() + days * 24 * 60 * 60 * 1000) });
    Alert.alert(tr('Lock it in?'), tr('The switches stay on {until}. Ways out: your friend’s key, or switching off, which takes 24 hours.', { until }), [
      { text: tr('Not now'), style: 'cancel' },
      { text: tr('Lock it'), onPress: () => void save(lockFor(guard, days, Date.now())) },
    ]);
  }

  const lockChoices: (number | null)[] = [...LOCK_DAYS, null];

  return (
    <>
      {needsAccessibility && anyOn ? <AccessibilityNotice feature={tr('Blocking gambling and adult sites')} /> : null}
      <GlassCard style={styles.card}>
        <Text accessibilityRole="header" style={[t.label, { color: c.accent }]}>{tr('ALWAYS BLOCKED · FREE')}</Text>
        <Row icon="dice" tint="rgba(251,191,36,0.16)" title={tr('Gambling sites')} sub={tr('Casinos, sports betting, poker, lotteries')}>
          {locked && guard.gambling ? <Icon name="lock" size={16} color={c.textMuted} /> : null}
          <Toggle value={guard.gambling} onChange={(v) => toggle('gambling', v)} label={tr('Gambling sites')} />
        </Row>
        <View style={[styles.divider, { backgroundColor: c.glassBorder }]} />
        <Row icon="18+" tint="rgba(244,114,182,0.18)" title={tr('Adult sites')} sub={tr('Porn, cams and escort sites')}>
          {locked && guard.adult ? <Icon name="lock" size={16} color={c.textMuted} /> : null}
          <Toggle value={guard.adult} onChange={(v) => toggle('adult', v)} label={tr('Adult sites')} />
        </Row>
        <Text style={[t.caption, { color: c.textMuted }]}>{tr('In Chrome, Samsung Internet, Firefox, Brave and Edge. Only the web address is read, never the page.')}</Text>
      </GlassCard>

      {anyOn ? (
        <GlassCard style={styles.card}>
          <Text accessibilityRole="header" style={[t.label, { color: c.textSecondary }]}>{locked ? tr('LOCKED') : tr('LOCK IT IN')}</Text>
          {locked ? (
            <>
              <Text style={[t.bodyMedium, { color: c.textPrimary }]}>
                {guard.lock?.until ? tr('Locked until {date}.', { date: guardDate(guard.lock.until) }) : tr('Locked for good.')}
              </Text>
              {switchOffAt ? (
                <>
                  <Text style={[t.caption, { color: c.amber }]}>{tr('Switches off on {date}.', { date: guardDate(switchOffAt, true) })}</Text>
                  <TextButton label={tr('Keep it locked')} onPress={() => void save(cancelOff(guard))} />
                </>
              ) : (
                <TextButton
                  label={tr('Switch off · takes 24 hours')}
                  onPress={() =>
                    Alert.alert(tr('Switch off in 24 hours?'), tr('The lock ends 24 hours from now. Until then you can still change your mind.'), [
                      { text: tr('Keep it locked'), style: 'cancel' },
                      { text: tr('Switch off in 24 hours'), onPress: () => void save(requestOff(guard, Date.now())) },
                    ])
                  }
                />
              )}
            </>
          ) : (
            <>
              <Text style={[t.caption, { color: c.textSecondary }]}>{tr('On a strong day you decide for the weak moments: while locked, the switches can’t go off.')}</Text>
              <View style={styles.chips}>
                {lockChoices.map((d) => {
                  const on = d === days;
                  return (
                    <Pressable
                      key={String(d)}
                      accessibilityRole="radio"
                      accessibilityState={{ selected: on }}
                      onPress={() => setDays(d)}
                      style={[styles.chip, { borderColor: on ? c.textPrimary : 'rgba(255,255,255,0.18)', backgroundColor: on ? c.textPrimary : 'transparent' }]}
                    >
                      <Text style={[t.button, { fontSize: 13, color: on ? c.textOnAccent : c.textPrimary }]}>
                        {d === null ? tr('Always') : tr('{n} days', { n: d })}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
              <PrimaryButton label={days === null ? tr('Lock for good') : tr('Lock for {n} days', { n: days })} onPress={lock} />
            </>
          )}
        </GlassCard>
      ) : null}

      {anyOn ? (
        <GlassCard style={styles.card}>
          <Text accessibilityRole="header" style={[t.label, { color: c.textSecondary }]}>{tr('WHEN IT GETS HARD')}</Text>
          <Pressable accessibilityRole="button" onPress={() => setTalk(true)} style={styles.row}>
            <View style={[styles.tile, { backgroundColor: 'rgba(52,211,153,0.16)' }]}>
              <Icon name="msg" size={20} color={c.accent} />
            </View>
            <View style={{ flex: 1, gap: 2 }}>
              <Text style={[t.bodyMedium, { color: c.textPrimary }]}>{tr('Talk to someone')}</Text>
              <Text style={[t.caption, { color: c.textMuted }]}>{tr('Free and anonymous, by chat or phone')}</Text>
            </View>
            <Icon name="chev" size={16} color={c.textMuted} />
          </Pressable>
          <View style={[styles.divider, { backgroundColor: c.glassBorder }]} />
          <Pressable accessibilityRole="button" onPress={() => router.push('/settings/site-key')} style={styles.row}>
            <View style={[styles.tile, { backgroundColor: 'rgba(167,139,250,0.18)' }]}>
              <Icon name="key" size={20} color="#E9D5FF" />
            </View>
            <View style={{ flex: 1, gap: 2 }}>
              <Text style={[t.bodyMedium, { color: c.textPrimary }]}>
                {guard.key
                  ? tr('Key with {name}', { name: guard.key.friend })
                  : guard.pendingKey
                    ? tr('Waiting for {name}’s lock code', { name: guard.pendingKey.friend })
                    : tr('Ask a friend to hold your key')}
              </Text>
              <Text style={[t.caption, { color: c.textMuted }]}>
                {guard.key
                  ? tr('Since {date}. Their key ends the lock.', { date: guardDate(guard.key.since) })
                  : guard.pendingKey
                    ? tr('Type it in when it comes back')
                    : tr('Their key ends the lock; you never see it')}
              </Text>
            </View>
            <Icon name="chev" size={16} color={c.textMuted} />
          </Pressable>
        </GlassCard>
      ) : null}

      <TalkSheet visible={talk} onClose={() => setTalk(false)} category={guard.gambling ? 'gambling' : guard.adult ? 'adult' : null} />
    </>
  );
}

const styles = StyleSheet.create({
  card: { gap: space.md },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: 56 },
  tile: { width: 40, height: 40, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
  divider: { height: StyleSheet.hairlineWidth },
  chips: { flexDirection: 'row', gap: 6 },
  chip: { flex: 1, minHeight: 48, borderRadius: 24, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center' },
  scrim: { flex: 1, backgroundColor: 'rgba(3,5,10,0.6)' },
  sheet: { gap: space.md, padding: space.lg, paddingBottom: space.xl, borderTopLeftRadius: 28, borderTopRightRadius: 28 },
  handle: { alignSelf: 'center', width: 40, height: 4, borderRadius: 2, backgroundColor: 'rgba(255,255,255,0.25)' },
  line: { flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: 56, paddingVertical: space.sm, borderBottomWidth: StyleSheet.hairlineWidth },
});
