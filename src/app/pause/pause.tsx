import React, { useCallback, useEffect, useState } from 'react';
import { BackHandler, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppIcon, GlassCard, HoldButton, Icon, PrimaryButton, ScreenBackground, type IconName } from '@/components';
import { miniLabel, type NeedKey } from '@/data/goals';
import { getSetting, listGoals } from '@/db/repositories';
import type { FeedFilterEnabled } from '@/lib/feedFilter';
import { formatClock, ordinal } from '@/lib/format';
import { leavePause } from '@/services/foregroundWatcher';
import { startIntentionCheck } from '@/services/nudges';
import { usePause, type ActivePause } from '@/store/pause';
import { MIN_TOUCH, space, useTheme } from '@/theme';
import { tr } from '@/i18n';

type Need = 'msg' | 'look' | 'scroll';

/** What each answer is stored as, so Insights' "Why you reach" keeps working. */
const NEED_KEY: Record<Need, NeedKey> = { msg: 'connection', look: 'specific', scroll: 'bored' };

const NEEDS: { id: Need; label: string; icon: IconName }[] = [
  { id: 'msg', get label() { return tr('Reply to a message'); }, icon: 'msg' },
  { id: 'look', get label() { return tr('Look something up'); }, icon: 'search' },
  { id: 'scroll', get label() { return tr('Just scrolling'); }, icon: 'wave' },
];

const MINUTES = [5, 10, 15];

/**
 * The preview from onboarding ("Try the pause"): the real screen with a
 * made-up Instagram open, so people feel how it works before they grant
 * anything. Nothing is recorded, scheduled or closed.
 */
const DEMO: ActivePause = {
  id: 0,
  packageName: 'com.instagram.android',
  appLabel: 'Instagram',
  category: 'scroll',
  shape: { loops: 1, holdToOpen: true, askNeed: true, suggestHardBlock: false },
  arm: null,
  fact: null,
  openCountToday: 1,
  overBudget: false,
  block: null,
  site: null,
  startedAt: 0,
};

type DemoResult = { kind: 'closed' } | { kind: 'opened'; minutes: number };

/**
 * B1 — the block screen (v2), shown instead of the app the user opened.
 *
 * Closing the app is the big, easy button. Opening stays possible — every
 * block is escapable (CLAUDE.md rule 5) — but first one question, a chosen
 * number of minutes and a short hold. Nothing here shames: the count of tries
 * is information, not a verdict.
 */
export default function BlockScreen() {
  const { c, t, isNight } = useTheme();
  const insets = useSafeAreaInsets();
  const demo = useLocalSearchParams<{ demo?: string }>().demo === '1';
  const stored = usePause((s) => s.active);
  const active = demo ? DEMO : stored;
  const resolve = usePause((s) => s.resolve);
  const [demoResult, setDemoResult] = useState<DemoResult | null>(null);

  const [need, setNeed] = useState<Need | null>(null);
  const [minutes, setMinutes] = useState(5);
  const [feedHidden, setFeedHidden] = useState(false);
  const [instead, setInstead] = useState<string | null>(null);

  const closeApp = useCallback(async () => {
    if (demo) {
      setDemoResult({ kind: 'closed' });
      return;
    }
    await resolve('let-go', need ? { need: NEED_KEY[need] } : undefined);
    await leavePause('home');
  }, [resolve, need, demo]);

  // Back never opens the app: it does the same as closing it.
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (demo) router.back();
      else void closeApp();
      return true;
    });
    return () => sub.remove();
  }, [closeApp, demo]);

  // "Messages only" can promise a hidden feed only when the filter is on for it.
  useEffect(() => {
    if (!active) return;
    void getSetting<FeedFilterEnabled>('feedFilter', {}).then((f) =>
      setFeedHidden(Object.entries(f).some(([k, on]) => on && k.startsWith(`${active.packageName}:`))),
    );
  }, [active]);

  // One of the user's own mini goals, as something better to reach for.
  useEffect(() => {
    void listGoals().then((goals) => {
      const minis = goals.map((g) => g.mini).filter(Boolean);
      setInstead(minis.length ? minis[Math.floor(Math.random() * minis.length)]! : null);
    });
  }, []);

  // Only for the moment between the choice being recorded and the screen
  // closing (see leavePause).
  if (!active) return null;

  const app = active.appLabel;
  const block = active.block;
  const until = block ? formatClock(new Date(block.until)) : null;

  async function open() {
    if (!active || !need) return;
    if (demo) {
      setDemoResult({ kind: 'opened', minutes });
      return;
    }
    await resolve('intention', { intentionMin: minutes, need: NEED_KEY[need] });
    await startIntentionCheck(active.packageName, app, minutes);
    await leavePause('app');
  }

  const title =
    need === 'scroll'
      ? isNight
        ? tr('Tomorrow-you says thanks.')
        : block
          ? tr('That’s what {block} is for.', { block: block.label })
          : tr('Worth a second look.')
      : block
        ? tr('{app} is paused', { app })
        : tr('{app} can wait a moment', { app });

  const body =
    need === 'scroll'
      ? block
        ? tr('You set {block} yourself, for days like the one you want.', { block: block.label })
        : tr('Scrolling is fine when you choose it. Is this one of those times?')
      : block
        ? tr('{block} runs until {until}. Messages and calls still reach you.', { block: block.label, until })
        : active.overBudget
          ? tr('Your daily limit is used up. You can still open it — it’s your call.')
          : tr('You chose to take a moment before opening {app}.', { app });

  const openCopy: Record<Need, { title: string; button: string; note: string }> = {
    msg: {
      title: tr('Straight to your messages'),
      button: tr('open for {minutes} min', { minutes }),
      note: feedHidden
        ? tr('The feed stays hidden. When the time is up, we check in.')
        : tr('When the time is up, we check in.'),
    },
    look: {
      title: tr('Open for a quick look'),
      button: tr('open for {minutes} min', { minutes }),
      note: tr('When the time is up, we check in.'),
    },
    scroll: {
      title: block ? tr('Still want to open it?') : tr('Open with a limit'),
      button: tr('open anyway for {minutes} min', { minutes }),
      note: block
        ? tr('Still your call. It shows as a skipped {block} in your week.', { block: block.label })
        : tr('When the time is up, we check in.'),
    },
  };

  const holdSeconds = 3 * Math.max(1, active.shape.loops);
  const tryLabel = isNight
    ? tr('{nth} try tonight', { nth: ordinal(active.openCountToday) })
    : tr('{nth} try today', { nth: ordinal(active.openCountToday) });

  return (
    <ScreenBackground>
      <ScrollView
        contentContainerStyle={[
          styles.content,
          { paddingTop: insets.top + space.xl, paddingBottom: insets.bottom + space.xl },
        ]}
      >
        <View style={styles.top}>
          <View style={styles.reason}>
            <Icon name={block ? (isNight ? 'moon' : 'shield') : 'shield'} size={16} color={c.textSecondary} />
            <Text style={[t.caption, { fontSize: 14, fontWeight: '600', color: c.textSecondary }]}>
              {block ? tr('{label} · until {until}', { label: block.label, until }) : demo ? tr('ScreenLimit · preview') : 'ScreenLimit'}
            </Text>
          </View>
          {active.openCountToday > 1 ? (
            <View style={[styles.tries, { backgroundColor: c.amberTint }]}>
              <Text style={[t.caption, { fontWeight: '700', color: c.amber }]}>{tryLabel}</Text>
            </View>
          ) : null}
        </View>

        <View style={styles.hero}>
          <AppIcon packageName={active.packageName} label={app} size={64} site={active.site !== null} />
          <Text accessibilityRole="header" style={[t.display, { fontSize: 34, lineHeight: 38, color: c.textPrimary }]}>
            {title}
          </Text>
          <Text style={[t.body, { color: '#C9D0E0' }]}>{body}</Text>
          {instead && need !== 'msg' && need !== 'look' ? (
            <View style={[styles.instead, { backgroundColor: c.accentTint, borderColor: c.accentBorder }]}>
              <Icon name="bulb" size={18} color={c.accent} />
              <Text style={[t.body, { flex: 1, fontSize: 15, color: c.textPrimary }]}>{tr('Instead: {instead}', { instead: miniLabel(instead) })}</Text>
            </View>
          ) : null}
        </View>

        <View style={styles.spacer} />

        {demoResult ? (
          <GlassCard accessibilityRole="summary" style={[styles.card, { borderColor: c.accentBorder }]}>
            <Text accessibilityRole="header" style={[t.heading, { fontSize: 17, color: c.textPrimary }]}>
              {tr('That’s the pause.')}
            </Text>
            <Text style={[t.body, { fontSize: 15, lineHeight: 22, color: '#C9D0E0' }]}>
              {demoResult.kind === 'closed'
                ? tr('In real life, Instagram now closes and you’re back on your home screen. No lecture, no streak lost.')
                : tr('In real life, Instagram now opens for {minutes} minutes, and ScreenLimit checks in when the time is up.', { minutes: demoResult.minutes })}
            </Text>
            <PrimaryButton label={tr('Set it up for my apps')} onPress={() => router.back()} />
          </GlassCard>
        ) : need === null ? (
          <GlassCard style={styles.card}>
            <Text accessibilityRole="header" style={[t.heading, { fontSize: 15, color: c.textPrimary }]}>
              {tr('What do you need it for?')}
            </Text>
            {NEEDS.map((n) => (
              <Pressable
                key={n.id}
                accessibilityRole="button"
                onPress={() => setNeed(n.id)}
                style={({ pressed }) => [
                  styles.needRow,
                  { borderColor: 'rgba(255,255,255,0.14)', backgroundColor: pressed ? 'rgba(255,255,255,0.1)' : 'rgba(255,255,255,0.05)' },
                ]}
              >
                <Icon name={n.icon} size={20} color={c.link} />
                <Text style={[t.bodyMedium, { flex: 1, fontSize: 15, color: c.textPrimary }]}>{n.label}</Text>
                <Icon name="chev" size={18} color={c.textSecondary} />
              </Pressable>
            ))}
          </GlassCard>
        ) : (
          <GlassCard style={styles.card}>
            <View style={styles.between}>
              <Text accessibilityRole="header" style={[t.heading, { fontSize: 15, flex: 1, color: c.textPrimary }]}>
                {openCopy[need].title}
              </Text>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={tr('Change what you need')}
                onPress={() => setNeed(null)}
                style={styles.change}
              >
                <Text style={[t.button, { fontSize: 14, color: c.link }]}>{tr('Change')}</Text>
              </Pressable>
            </View>
            <View accessibilityRole="radiogroup" accessibilityLabel={tr('How long')} style={styles.mins}>
              {MINUTES.map((m) => {
                const on = m === minutes;
                return (
                  <Pressable
                    key={m}
                    accessibilityRole="radio"
                    accessibilityState={{ selected: on }}
                    accessibilityLabel={tr('{m} minutes', { m })}
                    onPress={() => setMinutes(m)}
                    style={[
                      styles.min,
                      { backgroundColor: on ? c.textPrimary : 'transparent', borderColor: on ? c.textPrimary : 'rgba(255,255,255,0.18)' },
                    ]}
                  >
                    <Text style={[t.button, { fontSize: 15, color: on ? c.textOnAccent : c.textPrimary }]}>{tr('{m} min', { m })}</Text>
                  </Pressable>
                );
              })}
            </View>
            <HoldButton
              label={tr('Hold {holdSeconds} s · {button}', { holdSeconds, button: openCopy[need].button })}
              seconds={holdSeconds}
              onConfirm={() => void open()}
            />
            <Text style={[t.caption, { color: c.textSecondary }]}>{openCopy[need].note}</Text>
          </GlassCard>
        )}

        {demoResult ? null : <PrimaryButton label={tr('Close {app}', { app })} onPress={() => void closeApp()} />}
      </ScrollView>
    </ScreenBackground>
  );
}

const styles = StyleSheet.create({
  content: { flexGrow: 1, paddingHorizontal: space.xl, gap: space.lg },
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space.sm },
  reason: { flexDirection: 'row', alignItems: 'center', gap: space.sm, flexShrink: 1 },
  tries: { paddingHorizontal: space.md, paddingVertical: 5, borderRadius: 12 },
  hero: { gap: 14, paddingTop: space.md },
  spacer: { flexGrow: 1 },
  instead: { flexDirection: 'row', alignItems: 'center', gap: space.sm, borderWidth: 1, borderRadius: 16, paddingHorizontal: 14, paddingVertical: 10 },
  card: { gap: 10, borderRadius: 24, padding: space.base },
  needRow: {
    minHeight: 52,
    borderRadius: 16,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    paddingHorizontal: 14,
  },
  between: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  change: { minHeight: MIN_TOUCH, justifyContent: 'center', paddingHorizontal: space.xs },
  mins: { flexDirection: 'row', gap: space.sm },
  min: {
    flex: 1,
    minHeight: MIN_TOUCH,
    borderRadius: MIN_TOUCH / 2,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
