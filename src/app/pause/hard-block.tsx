import React, { useCallback, useEffect, useState } from 'react';
import { BackHandler, ScrollView, StyleSheet, Text, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import {
  AppIcon,
  DoorsShield,
  GlassButton,
  GlassCard,
  HoldButton,
  Icon,
  IntroStage,
  LiftAway,
  PrimaryButton,
  Reveal,
  ScreenBackground,
  StrictShield,
  TextButton,
  useIntro,
  type IconName,
} from '@/components';
import { listHardBlockRules } from '@/db/repositories';
import {
  COOLDOWN_STEPS_MIN,
  EARLY_OPEN_MIN,
  EMERGENCY_OPEN_MIN,
  EMERGENCY_PER_WEEK,
  cooldownMinutes,
  cooldownPhase,
  emergenciesLeft,
  nextEmergencyAt,
  opensAgainAt,
  pendingVersions,
  type Cooldown,
} from '@/lib/hardBlock';
import { GRACE_WINDOW_MIN } from '@/config/constants';
import { appName } from '@/lib/appName';
import type { ClosedWhy } from '@/lib/closed';
import { formatClock, formatDuration } from '@/lib/format';
import {
  cancelStrictCooldown,
  leaveClosedApp,
  leavePause,
  openAfterCooldown,
  openClosedApp,
  openInEmergency,
  startStrictCooldown,
  strictCooldownState,
  strictEmergencies,
} from '@/services/foregroundWatcher';
import { space, useTheme } from '@/theme';
import { dateLocale, tr } from '@/i18n';

/** How long "Open anyway" waits on a closed app: one breath, like the shortest pause. */
const CLOSED_WAIT_MS = 8000;

/** Why the app is closed and when it opens again (docs/PROEF.md §2). */
function closedLines(why: ClosedWhy, label: string, until: Date | null, block: string): { title: string; sub: string } {
  const time = until ? formatClock(until) : '';
  const reach = tr('Calls and messages still work.');
  switch (why) {
    case 'focus':
      return { title: tr('{label} is closed until {time}', { label, time }), sub: tr('Focus is on. Calls and messages still work.') };
    case 'moment':
      return { title: tr('{block}. Open again at {time}', { block, time }), sub: reach };
    case 'closed':
      return { title: tr('You closed {label}', { label }), sub: tr('You can change that in ScreenLimit whenever you like.') };
    case 'time-up':
      return { title: tr('Your time for today is up'), sub: tr('{label} opens again tomorrow. Calls and messages still work.', { label }) };
    case 'not-today':
      return { title: tr('Not today anymore. Open again at {time}', { time }), sub: tr('You chose that yourself today. Calls and messages still work.') };
  }
}

/** "mm:ss" for the time left in a wait. */
function mmss(ms: number): string {
  const s = Math.ceil(ms / 1000);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

/** The web preview (`?demo=closed|asking|waiting|ready`): a made-up block, nothing stored. */
function demoCooldown(demo: string | undefined, now: number): Cooldown | null {
  if (demo === 'waiting') return { startedAt: now - 3 * 60_000 - 18_000, readyAt: now + 11 * 60_000 + 42_000 };
  if (demo === 'ready') return { startedAt: now - 15 * 60_000, readyAt: now };
  return null;
}

/**
 * B2 — the strict block (DECISIONS.md 2026-09-28, S2): a rule or a Strict block
 * the user set in advance. Unlike the pause there is no "Open anyway". The way
 * out is a wait — 15 minutes, longer each time today — after which the app may
 * open for 10 minutes. An urge usually fades while you wait. It is always
 * possible, so no one is locked in, and we never use Device Admin or stop the
 * user uninstalling the app (CLAUDE.md rules 4 and 5). For a real need that
 * cannot wait there is the emergency open: right away, a few times a week.
 */
export default function HardBlockScreen() {
  const { c, t } = useTheme();
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{
    package?: string;
    label?: string;
    source?: string;
    rule?: string;
    until?: string;
    blockLabel?: string;
    /** Closed by the user, and it can be opened anyway (the trial, src/lib/closed.ts). */
    why?: ClosedWhy;
    demo?: string;
  }>();
  const why = params.why || null;
  const demo = params.demo;
  const pkg = params.package ?? '';
  const label = pkg ? appName(pkg, params.label) : params.label ?? tr('That app');

  const [now, setNow] = useState(Date.now());
  const [loaded, setLoaded] = useState(!!demo);
  const [loosenedToday, setLoosenedToday] = useState(false);
  const [cooldown, setCooldown] = useState<Cooldown | null>(() => demoCooldown(demo, Date.now()));
  const [earlyOpens, setEarlyOpens] = useState(0);
  const [asking, setAsking] = useState(demo === 'asking');
  const [emergency, setEmergency] = useState(demo === 'emergency');
  const [emergencies, setEmergencies] = useState<number[]>([]);
  // SP4: the doors close once per block; coming back to it (after a
  // notification, say) shows it settled. Only on a closed block, never on a wait.
  const firstTime = useIntro(`${pkg}|${params.why ?? params.rule ?? params.blockLabel ?? ''}|${params.until ?? new Date().toDateString()}`);
  const play = firstTime && pkg !== '' && (!demo || demo === 'closed');
  const [opensAt, setOpensAt] = useState<Date | null>(
    params.until ? new Date(Number(params.until)) : demo ? new Date(Date.now() + 134 * 60_000) : null,
  );

  // The wait comes from what is stored, never from the link that opened this
  // screen: a hand-made link must not open anything.
  const reload = useCallback(async () => {
    if (demo || !pkg || why) return;
    const [state, used] = await Promise.all([strictCooldownState(pkg), strictEmergencies()]);
    setCooldown(state.cooldown);
    setEarlyOpens(state.earlyOpensToday);
    setEmergencies(used);
    setLoaded(true);
  }, [demo, pkg, why]);

  useEffect(() => {
    void reload();
  }, [reload]);

  // A rule's end comes from the rule itself; a Strict block's end was passed in.
  useEffect(() => {
    if (params.until || !params.rule) return;
    void listHardBlockRules().then((rules) => {
      const rule = rules.find((r) => r.id === params.rule);
      if (!rule) return;
      setOpensAt(opensAgainAt(rule, new Date()));
      // Switched off or made lighter today: it still holds until midnight. Say
      // so, or it looks like blocking that ignores its own switch.
      setLoosenedToday(pendingVersions(rule, new Date()).length > 0);
    });
  }, [params.rule, params.until]);

  // The countdown follows the clock, so it is right after the screen was away.
  useEffect(() => {
    const tick = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(tick);
  }, []);

  const goHome = useCallback(async () => {
    if (demo) {
      router.back();
      return;
    }
    if (why) await leaveClosedApp(pkg);
    else await leavePause('home');
  }, [demo, why, pkg]);

  // Closed, but not strict: "Open anyway" after a breath, as on the pause.
  const [shownAt] = useState(() => Date.now());
  const breathLeft = Math.max(0, Math.ceil((shownAt + CLOSED_WAIT_MS + (play ? 2750 : 0) - now) / 1000));

  async function openAnyway() {
    if (demo) {
      router.back();
      return;
    }
    await openClosedApp(pkg);
  }

  // Back means "okay, I'm done" — it never opens the blocked app.
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      void goHome();
      return true;
    });
    return () => sub.remove();
  }, [goHome]);

  const phase = cooldownPhase(cooldown, now);
  const nextWait = cooldownMinutes(earlyOpens);
  const waited = cooldown ? Math.round((cooldown.readyAt - cooldown.startedAt) / 60_000) : nextWait;

  async function startWaiting() {
    setAsking(false);
    if (demo) {
      setCooldown(demoCooldown('waiting', Date.now()));
      return;
    }
    setCooldown(await startStrictCooldown(pkg, label));
  }

  async function keepClosed() {
    if (!demo) await cancelStrictCooldown(pkg);
    setCooldown(null);
    await goHome();
  }

  async function open() {
    if (demo) {
      router.back();
      return;
    }
    if (await openAfterCooldown(pkg)) await leavePause('app');
    else await reload();
  }

  async function openNow() {
    if (demo) {
      router.back();
      return;
    }
    if (await openInEmergency(pkg)) await leavePause('app');
    else await reload();
  }

  const emergencyLeft = emergenciesLeft(emergencies, now);
  const emergencyBack = nextEmergencyAt(emergencies, now);

  const source = why ? 'ScreenLimit' :
    params.source === 'deep-pause'
      ? tr('{block} · strict', { block: params.blockLabel || tr('A strict block') })
      : tr('A rule you set yourself');
  // The block ended while this screen was still up (a phone left on the table).
  const over = !demo && opensAt !== null && now >= opensAt.getTime();
  const remaining = opensAt && !over ? Math.max(1, Math.ceil((opensAt.getTime() - now) / 60_000)) : null;

  let title: string;
  let sub: string;
  let shield: React.ReactNode;
  let progress = 1;
  if (over) {
    title = tr('{label} is open again.', { label });
    sub = tr('The block is over. You made it.');
    shield = <Icon name="check" size={46} color="#6EE7B7" strokeWidth={2.6} />;
  } else if (phase.kind === 'waiting') {
    title = tr('You’re waiting a moment.');
    sub = tr('At {time}, {label} may open for {open} minutes. You decide, not the urge.', {
      time: formatClock(new Date(cooldown!.readyAt)),
      label,
      open: EARLY_OPEN_MIN,
    });
    progress = phase.progress;
    shield = (
      <View style={styles.inside}>
        <Text style={[t.display, { fontSize: 36, lineHeight: 40, color: '#F1EDFF' }]}>{mmss(phase.leftMs)}</Text>
        <Text style={[t.caption, { color: c.textSecondary }]}>{tr('left')}</Text>
      </View>
    );
  } else if (phase.kind === 'ready') {
    title = tr('You waited {minutes} minutes.', { minutes: waited });
    sub = tr('Still need it? Then {label} opens for {open} minutes, and closes again after.', { label, open: EARLY_OPEN_MIN });
    shield = <Icon name="check" size={46} color="#6EE7B7" strokeWidth={2.6} />;
  } else if (why) {
    ({ title, sub } = closedLines(why, label, opensAt, params.blockLabel ?? ''));
    shield = <Icon name="lock" size={40} color="#F1EDFF" strokeWidth={2.4} />;
  } else {
    title = opensAt
      ? tr('{label} is closed until {time}.', { label, time: formatClock(opensAt) })
      : tr('{label} is closed for now.', { label });
    sub =
      params.source === 'deep-pause'
        ? tr('You set {block} to strict yourself. Calls and messages still work.', { block: params.blockLabel || tr('this block') })
        : loosenedToday
          ? tr('You switched this rule off today. That starts at midnight, so a weak moment can’t undo it. Calls and messages still work.')
          : tr('A rule you set yourself. Calls and messages still work.');
    shield = <Icon name="lock" size={40} color="#F1EDFF" strokeWidth={2.4} />;
  }

  return (
    <ScreenBackground>
      <ScrollView
        contentContainerStyle={[
          styles.content,
          { paddingTop: insets.top + space.lg, paddingBottom: insets.bottom + space.xl },
        ]}
      >
        <View style={styles.top}>
          {pkg ? <AppIcon packageName={pkg} label={label} size={32} /> : null}
          <Text numberOfLines={1} style={[t.bodyMedium, { flex: 1, color: c.textSecondary }]}>
            {label}
          </Text>
          <Text numberOfLines={1} style={[t.caption, { color: c.textMuted, flexShrink: 1 }]}>
            {demo ? tr('ScreenLimit · preview') : source}
          </Text>
        </View>

        <Reveal play={play} delay={2750} kind="pop" style={styles.shield}>
          <StrictShield
            progress={progress}
            size={phase.kind === 'waiting' && !over ? 150 : 110}
            tone={over || phase.kind === 'ready' ? 'mint' : phase.kind === 'waiting' ? 'amber' : 'violet'}
          >
            {shield}
          </StrictShield>
        </Reveal>

        <Reveal play={play} delay={2950} style={styles.hero}>
          <Text accessibilityRole="header" style={[t.display, { fontSize: 30, lineHeight: 34, color: c.textPrimary }]}>
            {title}
          </Text>
          <Text style={[t.body, { fontSize: 15, lineHeight: 21, color: c.textSecondary }]}>{sub}</Text>
        </Reveal>

        <Reveal play={play} delay={3150} style={styles.rest}>

        {phase.kind === 'none' && remaining !== null && !why ? (
          <GlassCard style={styles.card}>
            <Text style={[t.caption, { color: c.textSecondary }]}>{tr('Opens again in')}</Text>
            <Text style={[t.stat, { color: c.textPrimary }]}>{formatDuration(remaining)}</Text>
          </GlassCard>
        ) : null}

        {phase.kind === 'waiting' && !over ? (
          <>
            <Note icon="msg" text={tr('You can put this screen away and do something else. We’ll send a notification when it’s time.')} />
            <Note icon="wave" text={tr('No longer needed? Tap “Keep it closed”. An urge usually passes on its own.')} />
          </>
        ) : null}

        {phase.kind === 'ready' && !over ? (
          <Note icon="alert" text={tr('If you open it, the next wait today is {minutes} minutes.', { minutes: cooldownMinutes(earlyOpens + 1) })} />
        ) : null}

        {asking && !over ? (
          <GlassCard accessibilityRole="alert" style={[styles.card, { borderColor: 'rgba(243,179,122,0.45)' }]}>
            <Text accessibilityRole="header" style={[t.heading, { fontSize: 18, color: c.textPrimary }]}>
              {tr('Open {label} earlier?', { label })}
            </Text>
            <Text style={[t.body, { fontSize: 15, lineHeight: 22, color: c.textSecondary }]}>
              {tr('You can, after a wait. An urge comes like a wave: it usually fades on its own while you wait. If you still need {label} after that, it opens for {open} minutes.', {
                label,
                open: EARLY_OPEN_MIN,
              })}
            </Text>
            <View style={styles.steps}>
              <Step n={1} text={tr('Wait {minutes} min', { minutes: nextWait })} on />
              <Step n={2} text={tr('Open {open} min', { open: EARLY_OPEN_MIN })} />
              <Step n={3} text={tr('Closed again')} />
            </View>
            <Text style={[t.caption, { color: c.textSecondary }]}>
              {tr('Each time today the wait gets longer: {a}, {b}, then {c} minutes. Tomorrow it starts at {a} again.', {
                a: COOLDOWN_STEPS_MIN[0],
                b: COOLDOWN_STEPS_MIN[1],
                c: COOLDOWN_STEPS_MIN[2],
              })}
            </Text>
            <PrimaryButton label={tr('Keep it closed')} onPress={() => void keepClosed()} />
            <GlassButton label={tr('Start waiting')} onPress={() => void startWaiting()} />
          </GlassCard>
        ) : null}

        {emergency && !over ? (
          <GlassCard accessibilityRole="alert" style={[styles.card, { borderColor: 'rgba(243,179,122,0.45)' }]}>
            <View style={styles.note}>
              <Icon name="alert" size={22} color={c.amber} />
              <Text accessibilityRole="header" style={[t.heading, { flex: 1, fontSize: 18, color: c.textPrimary }]}>
                {tr('Emergency open')}
              </Text>
            </View>
            <Text style={[t.body, { fontSize: 15, lineHeight: 22, color: c.textSecondary }]}>
              {tr('For a real need that can’t wait: a ticket, a code, a message about something urgent. {label} opens right away for {open} minutes, without a wait.', {
                label,
                open: EMERGENCY_OPEN_MIN,
              })}
            </Text>
            <Text style={[t.caption, { color: c.textSecondary }]}>
              {emergencyLeft > 0
                ? tr('{left} of {max} emergency opens left this week.', { left: emergencyLeft, max: EMERGENCY_PER_WEEK })
                : tr('You’ve used your {max} emergency opens this week. The next one comes back on {day}. Waiting still works.', {
                    max: EMERGENCY_PER_WEEK,
                    day: new Date(emergencyBack ?? now).toLocaleDateString(dateLocale(), { weekday: 'long' }),
                  })}
            </Text>
            {emergencyLeft > 0 ? (
              <HoldButton
                label={tr('Hold to open {label} now', { label })}
                seconds={3}
                disabled={!loaded || (!pkg && !demo)}
                onConfirm={() => void openNow()}
              />
            ) : null}
            <GlassButton label={tr('Never mind')} onPress={() => setEmergency(false)} />
          </GlassCard>
        ) : null}

        <View style={styles.spacer} />

        {over ? (
          <>
            <PrimaryButton label={tr('Do something else')} onPress={() => void goHome()} />
            <GlassButton label={tr('Open {label}', { label })} onPress={() => void leavePause('app')} />
          </>
        ) : asking || emergency ? null : phase.kind === 'waiting' ? (
          <>
            <PrimaryButton label={tr('Keep it closed')} onPress={() => void keepClosed()} />
            <GlassButton label={tr('Put it away')} onPress={() => void goHome()} />
          </>
        ) : phase.kind === 'ready' ? (
          <>
            <PrimaryButton label={tr('Don’t need it anymore')} onPress={() => void keepClosed()} />
            <GlassButton label={tr('Open {label} · {open} min', { label, open: EARLY_OPEN_MIN })} onPress={() => void open()} />
          </>
        ) : why ? (
          <>
            <PrimaryButton label={tr('Do something else')} onPress={() => void goHome()} />
            <GlassButton
              label={
                breathLeft > 0
                  ? tr('Open anyway · in {seconds} s', { seconds: breathLeft })
                  : tr('Open anyway · {minutes} min', { minutes: GRACE_WINDOW_MIN })
              }
              disabled={breathLeft > 0 || (!pkg && !demo)}
              onPress={() => void openAnyway()}
            />
          </>
        ) : (
          <>
            <PrimaryButton label={tr('Do something else')} onPress={() => void goHome()} />
            <GlassButton
              label={tr('Still need it? Wait {minutes} minutes', { minutes: nextWait })}
              disabled={!loaded || (!pkg && !demo)}
              onPress={() => setAsking(true)}
            />
          </>
        )}
        {!why && !over && !asking && !emergency && phase.kind !== 'ready' ? (
          <TextButton label={tr('Emergency? Open it now')} onPress={() => setEmergency(true)} />
        ) : null}
        </Reveal>
      </ScrollView>
      <IntroStage play={play} hold={2700}>
        <LiftAway play={play} at={2350}>
          <DoorsShield play={play} size={200} packageName={pkg} label={label}>
            <Icon name="lock" size={64} color="#F1EDFF" strokeWidth={2.4} />
          </DoorsShield>
          <Reveal play={play} delay={1500} style={{ marginTop: space.lg }}>
            <Text style={[t.display, { fontSize: 26, lineHeight: 32, color: c.textPrimary, textAlign: 'center' }]}>
              {tr('{label} is closed.', { label })}
            </Text>
          </Reveal>
        </LiftAway>
      </IntroStage>
    </ScreenBackground>
  );
}

function Note({ icon, text }: { icon: IconName; text: string }) {
  const { c, t } = useTheme();
  return (
    <GlassCard style={[styles.card, styles.note]}>
      <Icon name={icon} size={20} color={c.violetText} />
      <Text style={[t.body, { flex: 1, fontSize: 14, lineHeight: 20, color: c.textSecondary }]}>{text}</Text>
    </GlassCard>
  );
}

function Step({ n, text, on = false }: { n: number; text: string; on?: boolean }) {
  const { c, t } = useTheme();
  return (
    <View style={styles.step}>
      <View style={[styles.stepDot, { backgroundColor: on ? c.amber : 'rgba(255,255,255,0.10)' }]}>
        <Text style={[t.button, { fontSize: 15, color: on ? '#2A1604' : c.textPrimary }]}>{n}</Text>
      </View>
      <Text style={[t.caption, { textAlign: 'center', color: c.textSecondary }]}>{text}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  content: { flexGrow: 1, paddingHorizontal: space.xl, gap: space.base },
  top: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  shield: { alignItems: 'center', paddingTop: space.xs },
  inside: { alignItems: 'center' },
  hero: { gap: 6 },
  rest: { flexGrow: 1, gap: space.base },
  card: { gap: 10, borderRadius: 22, padding: space.base },
  note: { flexDirection: 'row', alignItems: 'flex-start', gap: space.md },
  steps: { flexDirection: 'row', gap: space.sm },
  step: { flex: 1, alignItems: 'center', gap: 6 },
  stepDot: { width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center' },
  spacer: { flexGrow: 1 },
});
