import React, { useCallback, useEffect, useState } from 'react';
import { BackHandler, StyleSheet, Text } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';

import {
  AppIcon,
  BreathingShield,
  EmergencyOpen,
  GlassButton,
  GlassCard,
  HoldButton,
  PauseLayout,
  PrimaryButton,
  TextButton,
  TodayCard,
  VioletButton,
} from '@/components';
import { GRACE_WINDOW_MIN } from '@/config/constants';
import { canUndo, doneUntil } from '@/lib/doneForToday';
import { formatClock, ordinal } from '@/lib/format';
import { holdSeconds as holdSecondsFor } from '@/lib/pauseDecision';
import { closeForToday, openAgainToday } from '@/services/doneForToday';
import { leavePause, openInEmergency } from '@/services/foregroundWatcher';
import * as systemUsage from '@/services/usage';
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

/**
 * The pause on opening an app (Geoff, 2026-09-28), and the same one while a
 * Focus or a block runs or the app is done for today: one screen for all of
 * them (2026-12-25, `PauseLayout`). The shield closes over the app and breathes
 * while the seconds count down inside it; they grow with every open of the app
 * today (8 → 16 → 24 s). Below it the minutes in the app today and the times
 * opened; no fact, those are in Insights (2026-12-24). Three choices: do
 * something else, open anyway once the pause has run (CLAUDE.md rule 5), or
 * "Done for today", which closes the app until 06:00. One pause per opening:
 * after that the Scroll limit takes over (2026-12-19). Nothing here shames.
 */
export default function BlockScreen() {
  const { c, t } = useTheme();
  const params = useLocalSearchParams<{ demo?: string; from?: string; block?: string }>();
  const demo = params.demo === '1';
  const stored = usePause((s) => s.active);
  // `&block=1` previews the pause during a Focus, `&block=today` an app that is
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
  const [demoResult, setDemoResult] = useState<DemoResult | null>(null);

  const [paused, setPaused] = useState(true);
  const [minutesToday, setMinutesToday] = useState<number | null>(demo ? DEMO_MINUTES : null);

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

  async function openNow() {
    if (!active) return;
    if (demo) {
      setDemoResult({ kind: 'opened' });
      return;
    }
    if (!(await openInEmergency(active.packageName, new Date(), active.site !== null))) return;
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

  const actions = demoResult ? (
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
  );

  return (
    <PauseLayout
      icon={<AppIcon packageName={active.packageName} label={app} size={40} site={active.site !== null} />}
      name={app}
      feature={active.site !== null ? tr('Site block') : block === null ? tr('Pause') : block.label === tr('Focus') ? tr('Focus') : tr('App block')}
      emergency={demoResult ? null : <EmergencyOpen label={app} preview={demo} onConfirm={() => void openNow()} />}
      preview={demo}
      title={intro.title}
      sub={intro.sub}
      shield={
        <BreathingShield
          key={active.id}
          seconds={seconds}
          onDone={() => setPaused(false)}
          packageName={active.packageName}
          label={app}
          site={active.site !== null}
          // One fixed color per kind of pause: blue where a block of your own closes it.
          tone={block !== null || active.site !== null ? 'blue' : 'violet'}
        />
      }
      actions={actions}
    >
      {spent > 0 ? <TodayCard appLabel={app} minutes={spent} opens={active.openCountToday} /> : null}
    </PauseLayout>
  );
}

const styles = StyleSheet.create({
  card: { gap: 10, borderRadius: 24, padding: space.base },
});
