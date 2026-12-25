import React, { useCallback, useEffect, useState } from 'react';
import { BackHandler, StyleSheet, Text, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';

import {
  AppIcon,
  BottomSheet,
  ClosedShield,
  GlassButton,
  GlassCard,
  HoldButton,
  Icon,
  NumbersCard,
  PauseLayout,
  PrimaryButton,
  TextButton,
  useIntro,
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
import { appName } from '@/lib/appName';
import { formatClock, formatDuration } from '@/lib/format';
import {
  cancelStrictCooldown,
  leavePause,
  openAfterCooldown,
  openInEmergency,
  startStrictCooldown,
  strictCooldownState,
  strictEmergencies,
} from '@/services/foregroundWatcher';
import { usePermissions } from '@/store/permissions';
import { space, useTheme } from '@/theme';
import { dateLocale, tr } from '@/i18n';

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
 * The strict block (DECISIONS.md 2026-09-28, S2): a rule or a Strict block the
 * user set in advance. The same screen as every pause (2026-12-25,
 * `PauseLayout`), with a lock in the shield, because there is no "Open anyway".
 * The way out is a wait — 15 minutes, longer each time today — after which the
 * app may open for 10 minutes. An urge usually fades while you wait. It is
 * always possible, so no one is locked in, and we never use Device Admin or
 * stop the user uninstalling the app (CLAUDE.md rules 4 and 5). For a real need
 * that cannot wait there is the emergency open: right away, a few times a week.
 * Both ask their question in a sheet, so the screen itself stays as it is.
 */
export default function HardBlockScreen() {
  const { c, t } = useTheme();
  const params = useLocalSearchParams<{
    package?: string;
    label?: string;
    source?: string;
    rule?: string;
    until?: string;
    blockLabel?: string;
    demo?: string;
  }>();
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
  // The doors close once per block; coming back to it (after a notification,
  // say) shows it shut already. Only on a closed block, never on a wait.
  const firstTime = useIntro(`${pkg}|${params.rule ?? params.blockLabel ?? ''}|${params.until ?? new Date().toDateString()}`);
  const play = firstTime && pkg !== '' && (!demo || demo === 'closed');
  const [opensAt, setOpensAt] = useState<Date | null>(
    params.until ? new Date(Number(params.until)) : demo ? new Date(Date.now() + 134 * 60_000) : null,
  );

  // Asked for only after the first pause, so it may well be off (2026-12-24).
  const canNotify = usePermissions((p) => p.notifications);

  // The wait comes from what is stored, never from the link that opened this
  // screen: a hand-made link must not open anything.
  const reload = useCallback(async () => {
    if (demo || !pkg) return;
    const [state, used] = await Promise.all([strictCooldownState(pkg), strictEmergencies()]);
    setCooldown(state.cooldown);
    setEarlyOpens(state.earlyOpensToday);
    setEmergencies(used);
    setLoaded(true);
  }, [demo, pkg]);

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
    await leavePause('home');
  }, [demo]);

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
    setEmergency(false);
    if (demo) {
      router.back();
      return;
    }
    if (await openInEmergency(pkg)) await leavePause('app');
    else await reload();
  }

  const emergencyLeft = emergenciesLeft(emergencies, now);
  const emergencyBack = nextEmergencyAt(emergencies, now);

  // Strict mode started by hand has no name of its own.
  const named = params.blockLabel && params.blockLabel !== tr('Strict mode') ? params.blockLabel : null;
  // The block ended while this screen was still up (a phone left on the table).
  const over = !demo && opensAt !== null && now >= opensAt.getTime();
  const remaining = opensAt && !over ? Math.max(1, Math.ceil((opensAt.getTime() - now) / 60_000)) : null;
  const waiting = phase.kind === 'waiting' && !over;
  const ready = phase.kind === 'ready' && !over;

  let title: string;
  let sub: string;
  if (over) {
    title = tr('{label} is open again', { label });
    sub = tr('The block is over. You made it.');
  } else if (waiting) {
    title = tr('You’re waiting a moment');
    sub = tr('At {time}, {label} may open for {open} minutes. You decide, not the urge.', {
      time: formatClock(new Date(cooldown!.readyAt)),
      label,
      open: EARLY_OPEN_MIN,
    });
  } else if (ready) {
    title = tr('You waited {minutes} minutes', { minutes: waited });
    sub = tr('Still need it? Then {label} opens for {open} minutes, and closes again after.', { label, open: EARLY_OPEN_MIN });
  } else {
    title = opensAt
      ? tr('{label} is closed until {time}', { label, time: formatClock(opensAt) })
      : tr('{label} is closed for now', { label });
    sub =
      params.source === 'deep-pause'
        ? named
          ? tr('You set {block} to strict yourself. Calls and messages still work.', { block: named })
          : tr('You switched Strict mode on yourself. Calls and messages still work.')
        : loosenedToday
          ? tr('You switched this rule off today. That starts at midnight, so a weak moment can’t undo it. Calls and messages still work.')
          : tr('A rule you set yourself. Calls and messages still work.');
  }

  // One card at a time, like on every pause.
  let card: React.ReactNode = null;
  if (waiting)
    card = (
      <Note
        text={
          canNotify
            ? tr('You can put your phone down. We’ll send a notification when it’s time.')
            : tr('You can put your phone down. Just open {app} again when it’s time.', { app: label })
        }
      />
    );
  else if (ready) card = <Note text={tr('If you open it, the next wait today is {minutes} minutes.', { minutes: cooldownMinutes(earlyOpens + 1) })} />;
  else if (remaining !== null) {
    const left = formatDuration(remaining);
    card = <NumbersCard label={tr('Opens again in {time}', { time: left })} first={{ value: left, caption: tr('until {app} opens again', { app: label }) }} />;
  }

  return (
    <>
      <PauseLayout
        icon={pkg ? <AppIcon packageName={pkg} label={label} size={40} /> : null}
        name={label}
        preview={!!demo}
        title={title}
        sub={sub}
        shield={
          <ClosedShield
            play={play}
            packageName={pkg}
            label={label}
            progress={waiting ? phase.progress : 1}
            caption={over || ready ? tr('Well done.') : waiting ? tr('It usually passes.') : tr('Closed')}
          >
            {(size) =>
              over || ready ? (
                <Icon name="check" size={size * 0.4} color="#6EE7B7" strokeWidth={2.6} />
              ) : waiting ? (
                <Text style={[t.display, { fontSize: size * 0.25, lineHeight: size * 0.32, color: '#F1EDFF' }]}>{mmss(phase.leftMs)}</Text>
              ) : (
                <Icon name="lock" size={size * 0.36} color="#F1EDFF" strokeWidth={2.4} />
              )
            }
          </ClosedShield>
        }
        actions={
          over ? (
            <>
              <PrimaryButton label={tr('Do something else')} onPress={() => void goHome()} />
              <GlassButton label={tr('Open {label}', { label })} onPress={() => void leavePause('app')} />
            </>
          ) : waiting ? (
            <>
              <PrimaryButton label={tr('Do something else')} onPress={() => void goHome()} />
              <GlassButton label={tr('Keep it closed')} onPress={() => void keepClosed()} />
              <TextButton label={tr('Emergency? Open it now')} onPress={() => setEmergency(true)} />
            </>
          ) : ready ? (
            <>
              <PrimaryButton label={tr('Don’t need it anymore')} onPress={() => void keepClosed()} />
              <GlassButton label={tr('Open {label} · {open} min', { label, open: EARLY_OPEN_MIN })} onPress={() => void open()} />
            </>
          ) : (
            <>
              <PrimaryButton label={tr('Do something else')} onPress={() => void goHome()} />
              <GlassButton
                label={tr('Still need it? Wait {minutes} minutes', { minutes: nextWait })}
                disabled={!loaded || (!pkg && !demo)}
                onPress={() => setAsking(true)}
              />
              <TextButton label={tr('Emergency? Open it now')} onPress={() => setEmergency(true)} />
            </>
          )
        }
      >
        {card}
      </PauseLayout>

      <BottomSheet
        visible={asking && !over}
        onClose={() => setAsking(false)}
        footer={
          <>
            <PrimaryButton label={tr('Keep it closed')} onPress={() => void keepClosed()} />
            <GlassButton label={tr('Start waiting')} onPress={() => void startWaiting()} />
          </>
        }
      >
        <Text accessibilityRole="header" style={[t.heading, styles.sheetTitle, { color: c.textPrimary }]}>
          {tr('Open {label} earlier?', { label })}
        </Text>
        <Text style={[t.body, styles.sheetText, { color: c.textSecondary }]}>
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
      </BottomSheet>

      <BottomSheet
        visible={emergency && !over}
        onClose={() => setEmergency(false)}
        footer={
          <>
            {emergencyLeft > 0 ? (
              <HoldButton
                label={tr('Hold to open {label} now', { label })}
                seconds={3}
                disabled={!loaded || (!pkg && !demo)}
                onConfirm={() => void openNow()}
              />
            ) : null}
            <GlassButton label={tr('Never mind')} onPress={() => setEmergency(false)} />
          </>
        }
      >
        <Text accessibilityRole="header" style={[t.heading, styles.sheetTitle, { color: c.textPrimary }]}>
          {tr('Emergency open')}
        </Text>
        <Text style={[t.body, styles.sheetText, { color: c.textSecondary }]}>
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
      </BottomSheet>
    </>
  );
}

/** The card with a sentence in it, with the same edges as the one with numbers. */
function Note({ text }: { text: string }) {
  const { c, t } = useTheme();
  return (
    <GlassCard style={styles.card}>
      <Text style={[t.body, { fontSize: 15, lineHeight: 21, color: c.textSecondary }]}>{text}</Text>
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
  card: { borderRadius: 22, paddingVertical: space.md, paddingHorizontal: space.base },
  sheetTitle: { fontSize: 22 },
  sheetText: { fontSize: 15, lineHeight: 22 },
  steps: { flexDirection: 'row', gap: space.sm },
  step: { flex: 1, alignItems: 'center', gap: 6 },
  stepDot: { width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center' },
});
