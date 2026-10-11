import React, { useState } from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { router, type Href } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import {
  CHALLENGE_DAYS,
  CHALLENGE_UNLOCKS,
  isChallengeOver,
  shownDay,
  unlockForDay,
  type Challenge,
  type ChallengeUnlock,
} from '@/lib/challenge';
import { FREE_LIMITS } from '@/lib/premium';
import { space, useTheme } from '@/theme';
import { tr } from '@/i18n';

import { PrimaryButton, TextButton } from './Buttons';
import Icon, { type IconName } from './Icon';

type Info = { icon: IconName; title: () => string; short: () => string; steps: () => string[]; href: Href };

/** One feature a day, with the three steps of how it works (C3, Geoff 2026-10-03). */
export const UNLOCKS: Record<ChallengeUnlock, Info> = {
  strict: {
    icon: 'lock',
    title: () => tr('Strict mode'),
    short: () => tr('Blocks that hold'),
    steps: () => [
      tr('Slide how long it should last and start it.'),
      tr('Your chosen apps stay closed. It can’t be stopped halfway.'),
      tr('A real need? Wait a moment, or use an emergency open.'),
    ],
    href: '/settings/hard-block',
  },
  feed: {
    icon: 'filter',
    title: () => tr('Feed filter'),
    short: () => tr('Reels gone'),
    steps: () => [
      tr('Pick the feeds to hide: Reels, Shorts, Explore.'),
      tr('Messages and the rest of the app keep working.'),
      tr('Open a feed anyway and it closes again after 10 minutes.'),
    ],
    href: '/settings/feed-filter',
  },
  websites: {
    icon: 'globe',
    title: () => tr('Websites'),
    short: () => tr('Blocked too'),
    steps: () => [
      tr('Add the sites you drift to.'),
      tr('They’re blocked in Chrome, Samsung Internet, Firefox, Brave and Edge.'),
      tr('Switch on Think first for AI sites like ChatGPT.'),
    ],
    href: '/blocks?tab=websites',
  },
  doomscroll: {
    icon: 'wave',
    title: () => tr('Doomscroll limit'),
    short: () => tr('Your own limit'),
    steps: () => [
      tr('After a long scroll in one of your apps, a pause opens right there.'),
      tr('Choose after how many minutes it comes, by day and late in the evening.'),
      tr('If you like, the screen slowly gets darker after “5 more minutes”.'),
    ],
    href: '/settings/doomscroll',
  },
  timeBack: {
    icon: 'bars',
    title: () => tr('Time back'),
    short: () => tr('Week, month, since the start'),
    steps: () => [
      tr('Your chosen apps, compared with the week before you started.'),
      tr('Switch between this week, this month and since the start.'),
      tr('Measured on this phone, never estimated.'),
    ],
    href: '/settings/time-back',
  },
  apps: {
    icon: 'shield',
    title: () => tr('Every app'),
    short: () => tr('No limit of 3'),
    steps: () => [
      tr('Free pauses 3 apps. Now add every app you want.'),
      tr('Each app gets its own timer.'),
      tr('Together they add up to your time back each week.'),
    ],
    href: '/settings/apps',
  },
  schedules: {
    icon: 'cal',
    title: () => tr('Blocks on a schedule'),
    short: () => tr('Bedtime, work, study'),
    steps: () => [
      tr('Pick a template, or make your own block.'),
      tr('Slide the hours and choose the days.'),
      tr('It switches on by itself, every week.'),
    ],
    href: '/blocks',
  },
  focus: {
    icon: 'wave',
    title: () => tr('Longer focus'),
    short: () => tr('Up to 4 hours'),
    steps: () => [
      tr('Slide past {n} minutes, up to 4 hours.', { n: FREE_LIMITS.focusMinutes }),
      tr('Your chosen apps stay closed while you focus.'),
      tr('Make it unbreakable for the hours that really matter.'),
    ],
    href: '/settings/deep-pause',
  },
};

/** "How it works" for one feature, then straight to it. */
export function UnlockSheet({ unlock, onClose }: { unlock: ChallengeUnlock | null; onClose: () => void }) {
  const { c, t } = useTheme();
  const insets = useSafeAreaInsets();
  const info = unlock ? UNLOCKS[unlock] : null;
  return (
    <Modal visible={!!info} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable accessibilityRole="button" accessibilityLabel={tr('Close')} style={styles.scrim} onPress={onClose} />
      {info ? (
        <View style={[styles.sheet, { backgroundColor: c.sheet, paddingBottom: insets.bottom + space.lg }]}>
          <View style={styles.handle} />
          <View style={styles.head}>
            <View style={[styles.badge, { backgroundColor: c.accentTint }]}>
              <Icon name={info.icon} size={22} color={c.accent} />
            </View>
            <View style={{ flex: 1, gap: 2 }}>
              <Text style={[t.label, { color: c.textMuted }]}>{tr('How it works')}</Text>
              <Text accessibilityRole="header" style={[t.display, { fontSize: 24, lineHeight: 28, color: c.textPrimary }]}>
                {info.title()}
              </Text>
            </View>
          </View>
          {info.steps().map((step, i) => (
            <View key={step} style={styles.step}>
              <View style={[styles.num, { borderColor: c.accentBorder }]}>
                <Text style={[t.button, { fontSize: 14, color: c.accent }]}>{i + 1}</Text>
              </View>
              <Text style={[t.body, { flex: 1, fontSize: 15, lineHeight: 21, color: c.textPrimary }]}>{step}</Text>
            </View>
          ))}
          <PrimaryButton
            label={tr('Try {feature}', { feature: info.title() })}
            onPress={() => {
              onClose();
              router.push(info.href);
            }}
          />
          <TextButton label={tr('Later')} onPress={onClose} />
        </View>
      ) : null}
    </Modal>
  );
}

/**
 * The week at a glance: six features and the report. On the paywall `day`
 * is 1; in the challenge it is today's day, and every tile opens its how-to.
 */
export function UnlockGrid({ day, onPick }: { day: number; onPick?: (unlock: ChallengeUnlock) => void }) {
  const { c, t } = useTheme();
  return (
    <View style={styles.gridWrap}>
      <View style={styles.grid}>
        {CHALLENGE_UNLOCKS.map((u, i) => {
          const n = i + 1;
          const state = n < day ? 'done' : n === day ? 'today' : 'next';
          const info = UNLOCKS[u];
          return (
            <Pressable
              key={u}
              accessibilityRole={onPick ? 'button' : 'text'}
              accessibilityLabel={tr('Day {n}: {feature}', { n, feature: info.title() })}
              disabled={!onPick}
              onPress={() => onPick?.(u)}
              style={[
                styles.tile,
                {
                  backgroundColor: state === 'done' ? c.accentTint : state === 'today' ? 'rgba(167,139,250,0.16)' : c.glass,
                  borderColor: state === 'done' ? c.accentBorder : state === 'today' ? '#A78BFA' : c.glassBorder,
                },
              ]}
            >
              <View style={styles.tileTop}>
                <Text style={[t.caption, { fontSize: 10, fontWeight: '800', color: c.textMuted }]}>{tr('DAY {n}', { n })}</Text>
                {state === 'done' ? <Icon name="check" size={13} color={c.accent} strokeWidth={2.6} /> : null}
              </View>
              <Text numberOfLines={2} style={[t.bodyMedium, { fontSize: 13, lineHeight: 16, color: c.textPrimary }]}>
                {info.title()}
              </Text>
              <Text numberOfLines={1} style={[t.caption, { fontSize: 11, color: c.textSecondary }]}>
                {info.short()}
              </Text>
            </Pressable>
          );
        })}
      </View>
      <View
        style={[
          styles.report,
          { borderColor: day >= CHALLENGE_DAYS ? '#A78BFA' : 'rgba(233,213,255,0.45)', backgroundColor: 'rgba(167,139,250,0.16)' },
        ]}
      >
        <Icon name="bars" size={22} color="#E9D5FF" />
        <View style={{ flex: 1 }}>
          <Text style={[t.caption, { fontSize: 10, fontWeight: '800', color: '#E9D5FF' }]}>{tr('DAY {n}', { n: CHALLENGE_DAYS })}</Text>
          <Text style={[t.bodyMedium, { color: c.textPrimary }]}>{tr('Your report')}</Text>
          <Text style={[t.caption, { color: c.textSecondary }]}>{tr('What you won back this week')}</Text>
        </View>
      </View>
    </View>
  );
}

/** C3T: the challenge on Today, with today's feature to try. */
export function ChallengeTodayCard({ challenge, now }: { challenge: Challenge; now: Date }) {
  const { c, t } = useTheme();
  const [open, setOpen] = useState<ChallengeUnlock | null>(null);
  const over = isChallengeOver(challenge, now);
  const day = shownDay(challenge, now);
  const today = unlockForDay(day);
  const feature = today === 'report' ? null : today;

  const openChallenge = () => router.push('/challenge');
  const label = over ? tr('Your result is ready') : tr('7-day challenge, day {day} of {total}', { day, total: CHALLENGE_DAYS });

  // Not one big button around "Try it": TalkBack reads a button as one item, so
  // a button inside it could never be reached. The top (and the day bars) open
  // the challenge; "Try it" is its own button.
  return (
    <>
      <View style={[styles.card, { backgroundColor: c.glass, borderColor: c.accentBorder }]}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={label}
          onPress={openChallenge}
          style={({ pressed }) => [styles.cardHead, { opacity: pressed ? 0.8 : 1 }]}
        >
          <View style={styles.cardTop}>
            <Text style={[t.label, { color: '#E9D5FF' }]}>
              {over ? tr('7-day challenge') : tr('Challenge · day {day}', { day })}
            </Text>
            <Icon name="chev" size={16} color={c.textSecondary} />
          </View>
          {over || !feature ? (
            <Text style={[t.heading, { color: c.textPrimary }]}>{over ? tr('Your result is ready') : tr('Last day. Your report comes tomorrow.')}</Text>
          ) : null}
        </Pressable>

        {!over && feature ? (
          <View style={[styles.unlock, { borderColor: '#A78BFA', backgroundColor: 'rgba(167,139,250,0.14)' }]}>
            <Icon name={UNLOCKS[feature].icon} size={20} color="#E9D5FF" />
            <View style={{ flex: 1, gap: 2 }}>
              <Text style={[t.bodyMedium, { color: c.textPrimary }]}>{tr('Today: {feature}', { feature: UNLOCKS[feature].title() })}</Text>
              <Text style={[t.caption, { color: c.textSecondary }]}>{UNLOCKS[feature].steps()[0]}</Text>
            </View>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={tr('Try {feature}', { feature: UNLOCKS[feature].title() })}
              onPress={() => setOpen(feature)}
              hitSlop={6}
              style={[styles.try, { backgroundColor: c.textPrimary }]}
            >
              <Text style={[t.button, { fontSize: 13, color: c.textOnAccent }]}>{tr('Try it')}</Text>
            </Pressable>
          </View>
        ) : null}

        <Pressable onPress={openChallenge} accessible={false} importantForAccessibility="no-hide-descendants" style={styles.bars}>
          {Array.from({ length: CHALLENGE_DAYS }, (_, i) => (
            <View
              key={i}
              style={[
                styles.bar,
                { backgroundColor: i + 1 < day || over ? c.accent : i + 1 === day ? '#A78BFA' : 'rgba(255,255,255,0.12)' },
              ]}
            />
          ))}
        </Pressable>
      </View>
      <UnlockSheet unlock={open} onClose={() => setOpen(null)} />
    </>
  );
}

const styles = StyleSheet.create({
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
  badge: { width: 48, height: 48, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  step: { flexDirection: 'row', alignItems: 'flex-start', gap: space.md },
  num: { width: 28, height: 28, borderRadius: 14, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center' },
  gridWrap: { gap: space.sm },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  tile: { width: '31.5%', flexGrow: 1, minHeight: 78, borderRadius: 14, borderWidth: 1.5, padding: 10, gap: 2 },
  tileTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  report: { flexDirection: 'row', alignItems: 'center', gap: space.md, borderRadius: 18, borderWidth: 1.5, padding: space.md },
  card: { gap: space.md, borderRadius: 22, borderWidth: 1, padding: space.base },
  cardHead: { gap: space.md, minHeight: 44, justifyContent: 'center' },
  cardTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  unlock: { flexDirection: 'row', alignItems: 'center', gap: space.md, padding: space.md, borderRadius: 16, borderWidth: 1 },
  try: { minHeight: 44, paddingHorizontal: space.md, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  bars: { flexDirection: 'row', gap: 4, paddingVertical: 8 },
  bar: { flex: 1, height: 6, borderRadius: 3 },
});
