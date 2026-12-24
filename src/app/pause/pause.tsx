import React, { useCallback, useEffect, useState } from 'react';
import { BackHandler, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import {
  AppIcon,
  GlassButton,
  GlassCard,
  HoldButton,
  PauseBackdrop,
  PauseSceneView,
  PrimaryButton,
  ScreenBackground,
  TextButton,
  TodayCard,
  VioletButton,
} from '@/components';
import { GRACE_WINDOW_MIN } from '@/config/constants';
import { canUndo, doneUntil } from '@/lib/doneForToday';
import { formatClock, ordinal } from '@/lib/format';
import { holdSeconds as holdSecondsFor } from '@/lib/pauseDecision';
import { closeForToday, openAgainToday } from '@/services/doneForToday';
import { leavePause } from '@/services/foregroundWatcher';
import * as systemUsage from '@/services/usage';
import { choosePauseScene, type PauseScene, type PauseStyle } from '@/lib/pauseScene';
import { usePause, type ActivePause } from '@/store/pause';
import { useSettings } from '@/store/settings';
import { space, useTheme } from '@/theme';
import { tr } from '@/i18n';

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
  fact: null,
  openCountToday: 2,
  overBudget: false,
  block: null,
  site: null,
  startedAt: 0,
};
/** What the preview pretends was spent in Instagram today. */
const DEMO_MINUTES = 72;

type DemoResult = { kind: 'closed' } | { kind: 'opened' };

/** Under this height the picture is drawn smaller, so the numbers below it stay clear of the buttons. */
const SHORT_SCREEN = 820;

/**
 * B1 — the pause (Geoff, 2026-09-28; 2026-10-13: everything on one screen).
 * The shield closes over the app and breathes while the seconds count down
 * inside it; they grow with every open of the app today (8 → 16 → 24 s).
 * Below it the minutes in the app today and the times opened; no fact, those
 * are in Insights (2026-12-24). Three choices: do something else, open anyway
 * once the pause has run (CLAUDE.md rule 5), or "Done for today", which closes
 * the app until 06:00. One pause per opening: after that the Scroll limit
 * takes over (2026-12-19). Nothing here shames.
 */
export default function BlockScreen() {
  const { c, t } = useTheme();
  const insets = useSafeAreaInsets();
  const short = useWindowDimensions().height < SHORT_SCREEN;
  const params = useLocalSearchParams<{ demo?: string; from?: string; style?: PauseStyle; block?: string }>();
  const demo = params.demo === '1';
  const stored = usePause((s) => s.active);
  // `&block=1` previews the pause during a Focus (BS1), `&block=today` an app that is
  // done for today, and `&block=now` that same one right after the tap.
  const [demoPause] = useState<ActivePause>(() =>
    params.block === 'today' || params.block === 'now'
      ? {
          ...DEMO,
          block: {
            label: tr('Done for today'),
            until: doneUntil(new Date()).getTime(),
            today: true,
            since: params.block === 'now' ? Date.now() : 0,
          },
        }
      : params.block === '1'
        ? { ...DEMO, block: { label: tr('Focus'), until: Date.now() + 47 * 60_000 } }
        : DEMO,
  );
  const active = demo ? demoPause : stored;
  const resolve = usePause((s) => s.resolve);
  const leaveBlock = usePause((s) => s.leaveBlock);
  const appTimers = useSettings((s) => s.appTimers);
  const pauseStyle = useSettings((s) => s.pauseStyle);
  const [demoResult, setDemoResult] = useState<DemoResult | null>(null);

  const [paused, setPaused] = useState(true);
  const [minutesToday, setMinutesToday] = useState<number | null>(demo ? DEMO_MINUTES : null);
  // The picture is chosen once, when today's minutes are in (or after a short
  // wait without them), so it never changes halfway through the breath.
  const [picked, setPicked] = useState<{ id: number; scene: PauseScene } | null>(null);
  const scene = picked && active && picked.id === active.id ? picked.scene : null;
  const [waited, setWaited] = useState(demo);

  // Time already spent in this app today, from the phone's own log. Not for a
  // website: the log only knows the browser, not the minutes on that site.
  useEffect(() => {
    if (demo || !active || active.site !== null) return;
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
  const intro = block?.today
    ? {
        title: tr('Done for today'),
        sub: tr('{app} opens again at {until}. You chose that yourself. Messages and calls still reach you.', { app, until }),
      }
    : block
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
            : tr('Breathe along for {seconds} s. Then you choose: do something else, or open it anyway.', { seconds }),
      };

  async function open() {
    if (!active) return;
    if (demo) {
      setDemoResult({ kind: 'opened' });
      return;
    }
    // One pause per opening: after this the Scroll limit takes over while you
    // stay in the app (Geoff, 2026-12-19), so there is no time to choose.
    await resolve('opened');
    await leavePause('app');
  }

  async function doneForToday() {
    if (!active) return;
    if (demo) {
      setDemoResult({ kind: 'closed' });
      return;
    }
    await resolve('let-go');
    await closeForToday(active.packageName);
    await leavePause('home');
  }

  async function undo() {
    if (!active) return;
    if (demo) {
      router.back();
      return;
    }
    await openAgainToday(active.packageName);
    leaveBlock();
  }

  const holdSeconds = holdSecondsFor(active.shape.loops);
  // Inside a block, or on a blocked site, opening lasts ten minutes and then
  // the block is back; say so on the button. A plain pause has no timer.
  const forTen = block !== null || active.site !== null;
  const openLabel = forTen ? tr('Open anyway · {minutes} min', { minutes: GRACE_WINDOW_MIN }) : tr('Open anyway');

  return (
    <ScreenBackground>
      {scene ? <PauseBackdrop scene={scene} /> : null}
      <ScrollView
        contentContainerStyle={[styles.content, { paddingTop: insets.top + space.lg, paddingBottom: space.md }]}
      >
        <View style={styles.top}>
          <AppIcon packageName={active.packageName} label={app} size={40} site={active.site !== null} />
          <Text numberOfLines={1} style={[t.bodyMedium, { flex: 1, color: c.textSecondary }]}>
            {app}
          </Text>
          <Text style={[t.caption, { color: c.textMuted }]}>{demo ? tr('ScreenLimit · preview') : 'ScreenLimit'}</Text>
        </View>

        <View style={styles.hero}>
          <Text accessibilityRole="header" style={[t.display, { fontSize: 30, lineHeight: 34, color: c.textPrimary }]}>
            {intro.title}
          </Text>
          <Text style={[t.body, { fontSize: 15, lineHeight: 21, color: c.textSecondary }]}>{intro.sub}</Text>
        </View>

        <View style={[styles.shield, short && styles.shieldSmall]}>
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
        </View>

        {spent > 0 ? (
          <TodayCard
            appLabel={app}
            minutes={spent}
            opens={active.openCountToday}
          />
        ) : null}

      </ScrollView>

      {/* Outside the scrolling part: on a small phone "Open anyway" fell below the
          edge, and both choices have to be there at once (CLAUDE.md rule 5). */}
      <View style={[styles.actions, { paddingBottom: insets.bottom + space.base }]}>
        {demoResult ? (
          <GlassCard accessibilityRole="summary" style={[styles.card, { borderColor: c.accentBorder }]}>
            <Text accessibilityRole="header" style={[t.heading, { fontSize: 17, color: c.textPrimary }]}>
              {tr('That’s the pause.')}
            </Text>
            <Text style={[t.body, { fontSize: 15, lineHeight: 22, color: '#C9D0E0' }]}>
              {demoResult.kind === 'closed'
                ? tr('In real life, Instagram now closes and you’re back on your home screen. No lecture, no streak lost.')
                : tr('In real life, Instagram now opens. Keep scrolling, and the Scroll limit pauses you in the middle of it.')}
            </Text>
            <PrimaryButton label={params.from === 'help' ? tr('Back to the manual') : tr('Set it up for my apps')} onPress={() => router.back()} />
          </GlassCard>
        ) : (
          <>
            <PrimaryButton label={tr('Do something else')} onPress={() => void closeApp()} />
            {active.shape.holdToOpen && !paused ? (
              <HoldButton
                label={
                  forTen
                    ? tr('Hold {holdSeconds} s · {minutes} min open', { holdSeconds, minutes: GRACE_WINDOW_MIN })
                    : tr('Hold {holdSeconds} s to open', { holdSeconds })
                }
                seconds={holdSeconds}
                onConfirm={() => void open()}
              />
            ) : (
              <GlassButton
                label={paused ? tr('Open anyway (after the pause)') : openLabel}
                disabled={paused}
                onPress={() => void open()}
              />
            )}
            {/* Not on a site, and not where the app is closed already. */}
            {block === null && active.site === null ? (
              <VioletButton label={tr('Done for today')} accessibilityHint={tr('{app} stays closed until {time}', { app, time: formatClock(doneUntil(new Date())) })} onPress={() => void doneForToday()} />
            ) : null}
            {/* The purple button is where a thumb lands: a slip must not cost the evening. */}
            {block?.today && canUndo(block.since) ? (
              <TextButton label={tr('Tapped by mistake? Undo')} onPress={() => void undo()} />
            ) : null}
          </>
        )}
      </View>
    </ScreenBackground>
  );
}

const styles = StyleSheet.create({
  content: { flexGrow: 1, paddingHorizontal: space.xl, gap: space.md },
  top: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  hero: { gap: 6 },
  shield: { alignItems: 'center', gap: space.sm, paddingVertical: space.xs },
  shieldSmall: { transform: [{ scale: 0.84 }], marginVertical: -18 },
  // Holds the place for the moment before the picture is chosen.
  scenePlace: { height: 190 },
  actions: { gap: 10, paddingHorizontal: space.xl, paddingTop: space.sm },
  card: { gap: 10, borderRadius: 24, padding: space.base },
});
