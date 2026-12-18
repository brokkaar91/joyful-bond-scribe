import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { BackHandler, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import {
  AppIcon,
  FactCard,
  GlassButton,
  GlassCard,
  HoldButton,
  keepingItUpLine,
  PauseBackdrop,
  PauseSceneView,
  PrimaryButton,
  ScreenBackground,
  TodayCard,
} from '@/components';
import { FACTS } from '@/data/facts';
import { formatClock, ordinal } from '@/lib/format';
import { holdSeconds as holdSecondsFor } from '@/lib/pauseDecision';
import { leavePause } from '@/services/foregroundWatcher';
import { doomscrollSettings } from '@/services/doomscroll';
import { startIntentionCheck } from '@/services/nudges';
import { openChoices, scrollLimitNow } from '@/lib/doomscroll';
import * as systemUsage from '@/services/usage';
import { choosePauseScene, type PauseScene, type PauseStyle } from '@/lib/pauseScene';
import { DETOX_TOGETHER_ENABLED } from '@/config/features';
import { dayKey } from '@/lib/day';
import { keepingItUp } from '@/lib/detox';
import { useDetox } from '@/store/detox';
import { usePause, type ActivePause } from '@/store/pause';
import { useSettings } from '@/store/settings';
import { MIN_TOUCH, space, useTheme } from '@/theme';
import { tr } from '@/i18n';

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
  shape: { loops: 2, holdToOpen: false, suggestHardBlock: false },
  arm: null,
  fact: FACTS.find((f) => f.id === 'pnas-nexus-2025-attention') ?? null,
  openCountToday: 2,
  overBudget: false,
  block: null,
  site: null,
  startedAt: 0,
};
/** What the preview pretends was spent in Instagram today. */
const DEMO_MINUTES = 72;

type DemoResult = { kind: 'closed' } | { kind: 'opened'; minutes: number };

/**
 * B1 — the pause (Geoff, 2026-09-28; 2026-10-13: everything on one screen).
 * The shield closes over the app and breathes while the seconds count down
 * inside it; they grow with every open of the app today (8 → 16 → 24 s).
 * Below it the minutes in the app today and the times opened, and a sourced
 * fact. Closing is the big button;
 * opening stays possible (CLAUDE.md rule 5) once the pause has run, for a
 * number of minutes the user picks. Nothing here shames.
 */
export default function BlockScreen() {
  const { c, t } = useTheme();
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{ demo?: string; from?: string; style?: PauseStyle; block?: string }>();
  const demo = params.demo === '1';
  const stored = usePause((s) => s.active);
  // `&block=1` previews the pause during a Focus (BS1).
  const [demoPause] = useState<ActivePause>(() =>
    params.block === '1' ? { ...DEMO, block: { label: tr('Focus'), until: Date.now() + 47 * 60_000 } } : DEMO,
  );
  const active = demo ? demoPause : stored;
  const resolve = usePause((s) => s.resolve);
  const appTimers = useSettings((s) => s.appTimers);
  const pauseStyle = useSettings((s) => s.pauseStyle);
  const league = useDetox((s) => s.league);
  const detoxLoaded = useDetox((s) => s.loaded);
  const [demoResult, setDemoResult] = useState<DemoResult | null>(null);

  const [minutes, setMinutes] = useState(5);
  // The "Open for …" choices never go past the Scroll limit (a limit goes before a pause).
  const [choices, setChoices] = useState<number[]>([...MINUTES]);
  const scrollLimitOn = useSettings((s) => s.isModuleOn('doomscroll'));
  useEffect(() => {
    if (demo || !scrollLimitOn) return;
    let alive = true;
    void doomscrollSettings().then((s) => {
      if (!alive) return;
      const next = openChoices(MINUTES, scrollLimitNow(new Date(), s));
      setChoices(next);
      setMinutes((m) => (next.includes(m) ? m : next[0]!));
    });
    return () => {
      alive = false;
    };
  }, [demo, scrollLimitOn]);
  const [paused, setPaused] = useState(true);
  const [choosing, setChoosing] = useState(false);
  const [minutesToday, setMinutesToday] = useState<number | null>(demo ? DEMO_MINUTES : null);
  // The picture is chosen once, when today's minutes are in (or after a short
  // wait without them), so it never changes halfway through the breath.
  const [picked, setPicked] = useState<{ id: number; scene: PauseScene } | null>(null);
  const scene = picked && active && picked.id === active.id ? picked.scene : null;
  const [waited, setWaited] = useState(demo);

  // Detox Together: friends who kept their goal yesterday, from the league as last seen (no network here).
  useEffect(() => {
    if (DETOX_TOGETHER_ENABLED && !detoxLoaded) void useDetox.getState().load();
  }, [detoxLoaded]);
  const together = useMemo(
    () => (DETOX_TOGETHER_ENABLED && !demo && league ? keepingItUpLine(keepingItUp(league.members, league.you, dayKey(new Date()))) : null),
    [league, demo],
  );

  // Time already spent in this app today, from the phone's own log.
  useEffect(() => {
    if (demo || !active) return;
    void systemUsage.today().then((day) => setMinutesToday(day.perPackage[active.packageName] ?? 0));
  }, [active, demo]);

  const closeApp = useCallback(async () => {
    if (demo) {
      setDemoResult({ kind: 'closed' });
      return;
    }
    await resolve('let-go');
    await leavePause('home');
  }, [resolve, demo]);

  // Back never opens the app: it does the same as closing it.
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (demo) router.back();
      else void closeApp();
      return true;
    });
    return () => sub.remove();
  }, [closeApp, demo]);

  useEffect(() => {
    const timer = setTimeout(() => setWaited(true), 800);
    return () => clearTimeout(timer);
  }, []);

  useEffect(() => {
    if (scene || !active || (minutesToday === null && !waited)) return;
    setPicked({
      id: active.id,
      scene: choosePauseScene({
        style: params.style ?? pauseStyle,
        block: active.block !== null,
        overBudget: active.overBudget,
        minutesKnown: (minutesToday ?? 0) > 0,
        turn: active.openCountToday + new Date().getDate(),
      }),
    });
  }, [scene, active, minutesToday, waited, params.style, pauseStyle]);

  // Only for the moment between the choice being recorded and the screen
  // closing (see leavePause).
  if (!active) return null;

  const app = active.appLabel;
  const block = active.block;
  const until = block ? formatClock(new Date(block.until)) : null;
  // openCountToday includes this open.
  const priorOpens = Math.max(0, active.openCountToday - 1);
  const seconds = Math.max(1, active.shape.loops) * 8;
  const spent = minutesToday ?? 0;

  // The top says plainly what this screen is, and why the pause is this long.
  const timer = active.site === null ? appTimers[active.packageName] ?? 0 : 0;
  const intro = block
    ? {
        title: tr('{app} is paused', { app }),
        sub: tr('{block} runs until {until}. Messages and calls still reach you.', { block: block.label, until }),
      }
    : {
        title: tr('A pause before {app}', { app }),
        sub: active.overBudget
          ? timer > 0
            ? tr('{app}’s {min} minutes are up for today, so this pause takes {seconds} s. Breathe along, then you choose.', { app, min: timer, seconds })
            : tr('Your Daily limit is used up, so this pause takes {seconds} s. Breathe along, then you choose.', { seconds })
          : priorOpens > 0
            ? tr('{nth} time today, so this pause takes {seconds} s. Breathe along, then you choose.', {
                nth: ordinal(priorOpens + 1),
                seconds,
              })
            : tr('Breathe along for {seconds} s. Then you choose: let it go, or open it anyway.', { seconds }),
      };

  async function open() {
    if (!active) return;
    if (demo) {
      setDemoResult({ kind: 'opened', minutes });
      return;
    }
    await resolve('intention', { intentionMin: minutes });
    await startIntentionCheck(active.packageName, app, minutes);
    await leavePause('app');
  }

  const holdSeconds = holdSecondsFor(active.shape.loops);

  return (
    <ScreenBackground>
      {scene ? <PauseBackdrop scene={scene} /> : null}
      <ScrollView
        contentContainerStyle={[
          styles.content,
          { paddingTop: insets.top + space.lg, paddingBottom: insets.bottom + space.base },
        ]}
      >
        <View style={styles.top}>
          <AppIcon packageName={active.packageName} label={app} size={40} site={active.site !== null} />
          <Text numberOfLines={1} style={[t.bodyMedium, { flex: 1, color: c.textSecondary }]}>
            {block ? tr('{label} · until {until}', { label: block.label, until }) : app}
          </Text>
          <Text style={[t.caption, { color: c.textMuted }]}>{demo ? tr('ScreenLimit · preview') : 'ScreenLimit'}</Text>
        </View>

        <View style={styles.hero}>
          <Text accessibilityRole="header" style={[t.display, { fontSize: 30, lineHeight: 34, color: c.textPrimary }]}>
            {intro.title}
          </Text>
          <Text style={[t.body, { fontSize: 15, lineHeight: 21, color: c.textSecondary }]}>{intro.sub}</Text>
        </View>

        <View style={styles.shield}>
          {scene ? (
            <PauseSceneView
              scene={scene}
              seconds={seconds}
              onDone={() => setPaused(false)}
              packageName={active.packageName}
              appLabel={app}
              site={active.site !== null}
              minutesToday={spent}
            />
          ) : (
            <View style={styles.scenePlace} />
          )}
          {together ? <Text style={[t.caption, styles.message, { color: c.textSecondary }]}>🤝 {together}</Text> : null}
        </View>

        {spent > 0 ? (
          <TodayCard
            appLabel={app}
            minutes={spent}
            opens={active.openCountToday}
          />
        ) : null}

        {active.fact ? <FactCard fact={active.fact} compact small /> : null}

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
            <PrimaryButton label={params.from === 'help' ? tr('Back to the manual') : tr('Set it up for my apps')} onPress={() => router.back()} />
          </GlassCard>
        ) : (
          <>
            <PrimaryButton label={tr('Let it go')} onPress={() => void closeApp()} />
            {choosing ? (
              <GlassCard style={styles.card}>
                <Text accessibilityRole="header" style={[t.heading, { fontSize: 15, color: c.textPrimary }]}>
                  {tr('How long do you want?')}
                </Text>
                <View accessibilityRole="radiogroup" accessibilityLabel={tr('How long')} style={styles.mins}>
                  {choices.map((m) => {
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
                        <Text style={[t.button, { fontSize: 15, textAlign: 'center', color: on ? c.textOnAccent : c.textPrimary }]}>
                          {tr('{m} min', { m })}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
                {active.shape.holdToOpen ? (
                  <HoldButton
                    label={tr('Hold {holdSeconds} s · open for {minutes} min', { holdSeconds, minutes })}
                    seconds={holdSeconds}
                    onConfirm={() => void open()}
                  />
                ) : (
                  <GlassButton label={tr('Open for {minutes} min', { minutes })} onPress={() => void open()} />
                )}
                <Text style={[t.caption, { color: c.textSecondary }]}>{tr('When the time is up, we check in.')}</Text>
              </GlassCard>
            ) : (
              <GlassButton
                label={paused ? tr('Open anyway (after the pause)') : tr('Open anyway')}
                disabled={paused}
                onPress={() => setChoosing(true)}
              />
            )}
          </>
        )}
      </ScrollView>
    </ScreenBackground>
  );
}

const styles = StyleSheet.create({
  content: { flexGrow: 1, paddingHorizontal: space.xl, gap: space.md },
  top: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  hero: { gap: 6 },
  shield: { alignItems: 'center', gap: space.sm, paddingVertical: space.xs },
  // Holds the place for the moment before the picture is chosen.
  scenePlace: { height: 190 },
  message: { fontSize: 15, lineHeight: 21, fontStyle: 'italic', textAlign: 'center', paddingHorizontal: space.base },
  spacer: { flexGrow: 1 },
  card: { gap: 10, borderRadius: 24, padding: space.base },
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
