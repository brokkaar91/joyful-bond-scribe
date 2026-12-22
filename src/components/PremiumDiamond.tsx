import React, { useState } from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Defs, LinearGradient, Path, Stop } from 'react-native-svg';

import { TRIAL_DAYS } from '@/config/billing';
import { formatDay } from '@/lib/format';
import { diamondState, trialButton } from '@/lib/trial';
import { usePremium } from '@/store/premium';
import { MIN_TOUCH, space, useTheme } from '@/theme';
import { FEATURES } from '@/config/features';
import { tr } from '@/i18n';

import { PrimaryButton, TextButton } from './Buttons';
import Icon, { type IconName } from './Icon';

const VIOLET = ['#E9D5FF', '#A78BFA', '#38BDF8'] as const;
const GOLD = ['#FEF3C7', '#FBBF24', '#F59E0B'] as const;

/** The same things the paywall lists. */
const POINTS: { icon: IconName; text: () => string }[] = [
  { icon: 'shield', text: () => tr('Every app, and as many blocks as you need') },
  { icon: 'lock', text: () => tr('Strict mode: blocks you can’t stop halfway') },
  { icon: 'wave', text: () => tr('Scroll limit: your own time, and a darker screen') },
  { icon: 'globe', text: () => (FEATURES.ai ? tr('Block websites, and Think first on AI sites') : tr('Block websites in your browser')) },
  { icon: 'bars', text: () => tr('Your full weekly report and all your time back') },
];

function Diamond({ size, colors }: { size: number; colors: readonly [string, string, string] }) {
  const id = `dm${colors[1].slice(1)}`;
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Defs>
        <LinearGradient id={id} x1="0" y1="0" x2="1" y2="1">
          <Stop offset="0" stopColor={colors[0]} />
          <Stop offset="0.5" stopColor={colors[1]} />
          <Stop offset="1" stopColor={colors[2]} />
        </LinearGradient>
      </Defs>
      <Path d="M6 3h12l4 6-10 12L2 9z" fill={`url(#${id})`} stroke="#F3F6FF" strokeWidth={1.2} strokeLinejoin="round" />
      <Path d="M2 9h20M9 3 7.5 9 12 21 16.5 9 15 3" fill="none" stroke="rgba(255,255,255,0.75)" strokeWidth={1} strokeLinejoin="round" />
    </Svg>
  );
}

/**
 * The Premium diamond on Today (Geoff, 2026-09-29: design PD3). Free: "1 month
 * free", and a short sheet on the way to the paywall. During the free month:
 * until when it is free. With Premium: gold, to the subscription.
 */
export default function PremiumDiamond() {
  const { c, t } = useTheme();
  const insets = useSafeAreaInsets();
  const entitled = usePremium((s) => s.entitled);
  const entitlement = usePremium((s) => s.entitlement);
  const hadPremium = usePremium((s) => s.hadPremium);
  const [open, setOpen] = useState(false);
  const state = diamondState(entitled, entitlement, hadPremium);

  const trial = state.kind === 'trial';
  const free = state.kind === 'try' && state.free;
  const tag = free ? tr('1 month free') : state.kind === 'premium' ? null : 'Premium';
  const label = free
    ? tr('Try Premium, the first month free')
    : state.kind === 'try'
      ? tr('See Premium')
      : trial
        ? tr('Premium, free until {date}', { date: formatDay(state.until) })
        : tr('Your Premium subscription');

  // Free and during the trial: what Premium gives. Paid: the subscription.
  function press() {
    if (state.kind === 'premium') router.push('/settings/subscription');
    else setOpen(true);
  }

  return (
    <>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={label}
        onPress={press}
        style={({ pressed }) => [
          styles.button,
          state.kind === 'premium'
            ? { backgroundColor: 'rgba(251,191,36,0.14)', borderColor: 'rgba(251,191,36,0.5)' }
            : { backgroundColor: 'rgba(167,139,250,0.14)', borderColor: 'rgba(167,139,250,0.55)' },
          pressed && { opacity: 0.8 },
        ]}
      >
        <Diamond size={22} colors={state.kind === 'premium' ? GOLD : VIOLET} />
        {tag ? (
          <View style={styles.tag} importantForAccessibility="no-hide-descendants">
            <Text numberOfLines={1} style={[t.caption, styles.tagText]}>
              {tag}
            </Text>
          </View>
        ) : null}
      </Pressable>

      <Modal visible={open} transparent animationType="slide" onRequestClose={() => setOpen(false)}>
        <Pressable accessibilityRole="button" accessibilityLabel={tr('Close')} style={styles.scrim} onPress={() => setOpen(false)} />
        <View style={[styles.sheet, { backgroundColor: c.sheet, paddingBottom: insets.bottom + space.lg }]}>
          <View style={styles.handle} />
          <View style={styles.head}>
            <Diamond size={40} colors={VIOLET} />
            <View style={{ flex: 1, gap: 4 }}>
              <Text accessibilityRole="header" style={[t.display, { fontSize: 24, lineHeight: 28, color: c.textPrimary }]}>
                {tr('ScreenLimit Premium')}
              </Text>
              {trial || free ? (
                <View style={styles.freeTag}>
                  <Text style={[t.caption, { fontWeight: '800', color: '#E9D5FF' }]}>
                    {trial ? tr('Free until {date}', { date: formatDay(state.until) }) : tr('First month of the yearly plan free')}
                  </Text>
                </View>
              ) : null}
            </View>
          </View>
          {POINTS.map((p) => (
            <View key={p.icon} style={styles.point}>
              <Icon name={p.icon} size={18} color="#6EE7B7" />
              <Text style={[t.body, { flex: 1, fontSize: 15, color: c.textPrimary }]}>{p.text()}</Text>
            </View>
          ))}
          {trial ? (
            <Text style={[t.body, { fontSize: 15, color: c.textSecondary }]}>
              {tr('All of this is yours until {date}. After that you keep it, or go back to the free version: you choose.', { date: formatDay(state.until) })}
            </Text>
          ) : null}
          <PrimaryButton
            label={trial ? tr('Keep Premium') : free ? trialButton(TRIAL_DAYS) : tr('See Premium')}
            onPress={() => {
              setOpen(false);
              if (trial) router.push('/settings/subscription');
              else router.push({ pathname: '/paywall', params: { source: 'today' } });
            }}
          />
          <TextButton label={tr('Not now')} onPress={() => setOpen(false)} />
        </View>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  button: {
    width: MIN_TOUCH,
    height: MIN_TOUCH,
    borderRadius: MIN_TOUCH / 2,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tag: {
    position: 'absolute',
    bottom: -12,
    alignSelf: 'center',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 8,
    backgroundColor: '#A78BFA',
  },
  tagText: { fontSize: 10, fontWeight: '800', color: '#0B0620' },
  scrim: { flex: 1, backgroundColor: 'rgba(3,5,10,0.6)' },
  sheet: {
    gap: space.md,
    paddingHorizontal: space.xl,
    paddingTop: space.md,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    borderTopWidth: 1,
    borderColor: 'rgba(233,213,255,0.3)',
  },
  handle: { alignSelf: 'center', width: 40, height: 4, borderRadius: 2, backgroundColor: 'rgba(255,255,255,0.25)' },
  head: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  freeTag: { alignSelf: 'flex-start', paddingHorizontal: 8, paddingVertical: 2, borderRadius: 8, backgroundColor: 'rgba(167,139,250,0.22)' },
  point: { flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: 32 },
});
