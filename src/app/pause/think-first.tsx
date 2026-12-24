import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { BackHandler, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import * as Clipboard from 'expo-clipboard';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import {
  AppIcon,
  FactCard,
  GlassButton,
  GlassCard,
  Icon,
  IntroStage,
  PrimaryButton,
  Reveal,
  ScreenBackground,
  SparkToBulb,
  StrictShield,
  useIntro,
  type IconName,
} from '@/components';
import { THINK_TIMER_SEC } from '@/config/constants';
import { FACTS } from '@/data/facts';
import {
  THINK_KINDS,
  hintPrompt,
  kindLabel,
  questionIndex,
  thinkQuestions,
  type ThinkKind,
} from '@/lib/thinkFirst';
import { leavePause, thinkingStarted } from '@/services/foregroundWatcher';
import { usePause, type ActivePause } from '@/store/pause';
import { usePauseOnScreen } from '@/store/pauseOnScreen';
import { MIN_TOUCH, space, useTheme } from '@/theme';
import { tr } from '@/i18n';

type Step = 1 | 2 | 3;
type Kind = Exclude<ThinkKind, 'lookup'>;

const KIND_ICON: Record<ThinkKind, IconName> = { learn: 'book', write: 'pen', code: 'code', lookup: 'search' };

/** The web preview (`?demo=1&step=1|2|3&kind=…&fact=…`): nothing is recorded. */
function demoPause(factId: string | undefined): ActivePause {
  return {
    id: 0,
    packageName: 'com.openai.chatgpt',
    appLabel: 'ChatGPT',
    category: 'ai',
    shape: { loops: 1, holdToOpen: false, suggestHardBlock: false },
    arm: null,
    fact: FACTS.find((f) => f.id === (factId ?? 'mit-2025-cognitive-debt')) ?? null,
    openCountToday: 1,
    overBudget: false,
    block: null,
    site: null,
    startedAt: 0,
  };
}

/** The fact for step 3: why hints, unless step 2 already showed it. */
const HINTS_FACT = FACTS.find((f) => f.id === 'pnas-2025-hints') ?? null;

/** How long the spark turns into the light before the question comes in. */
const INTRO_MS = 2300;

/**
 * B3 — Think first (Geoff, 2026-09-28: design B3, in three steps). 1: what is
 * the AI for? Looking something up opens it straight away. 2: two minutes of
 * your own thinking — the shield fills, one question at a time, and a sourced
 * fact about AI. 3: a sentence to take along that asks for hints instead of
 * answers, copied for you. Opening the AI app stays possible at every step
 * (CLAUDE.md rule 5); nothing typed or copied leaves the phone through us.
 */
export default function ThinkFirstScreen() {
  const { c, t } = useTheme();
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{ demo?: string; step?: string; kind?: string; fact?: string }>();
  const demo = params.demo === '1';
  const stored = usePauseOnScreen();
  const demoActive = useMemo(() => (demo ? demoPause(params.fact) : null), [demo, params.fact]);
  const active = demoActive ?? stored;
  const resolve = usePause((s) => s.resolve);

  const initialKind = (THINK_KINDS as string[]).includes(params.kind ?? '') && params.kind !== 'lookup' ? (params.kind as Kind) : null;
  const [kind, setKind] = useState<Kind | null>(demo ? (initialKind ?? 'learn') : null);
  const [step, setStep] = useState<Step>(demo && ['1', '2', '3'].includes(params.step ?? '') ? (Number(params.step) as Step) : 1);
  // BS6: an AI spark turns into the shield with a light on: your own idea first.
  const firstTime = useIntro();
  const play = firstTime && step === 1;
  const [thought, setThought] = useState(demo && step > 1);
  const [startedAt, setStartedAt] = useState(Date.now() - (demo && step === 2 ? 46_000 : 0));
  const [now, setNow] = useState(Date.now());
  const [copied, setCopied] = useState(false);

  const app = active?.appLabel ?? 'AI';

  const done = useCallback(
    async (outcome: 'let-go' | 'opened', thoughtFirst: boolean) => {
      if (demo) {
        router.back();
        return;
      }
      await resolve(outcome, thoughtFirst ? { alternative: 'thought-first' } : undefined);
      await leavePause(outcome === 'let-go' ? 'home' : 'app');
    },
    [demo, resolve],
  );

  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      void done('let-go', thought);
      return true;
    });
    return () => sub.remove();
  }, [done, thought]);

  // Step 2's clock follows real time, so it is right after the screen was away.
  useEffect(() => {
    if (step !== 2) return;
    const tick = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(tick);
  }, [step]);

  function choose(k: ThinkKind) {
    if (k === 'lookup') {
      // Looking something up is what AI is good for: no brakes.
      void done('opened', false);
      return;
    }
    setKind(k);
    setStartedAt(Date.now());
    setNow(Date.now());
    setThought(true);
    setStep(2);
    // Going to the AI app during the timer counts as having thought first.
    if (!demo) thinkingStarted(THINK_TIMER_SEC);
  }

  async function copyAndOpen() {
    if (kind) await Clipboard.setStringAsync(hintPrompt(kind)).catch(() => undefined);
    setCopied(true);
    await done('opened', thought);
  }

  const elapsed = Math.max(0, Math.floor((now - startedAt) / 1000));
  const left = Math.max(0, THINK_TIMER_SEC - elapsed);
  const questions = kind ? thinkQuestions(kind) : [];
  const qi = questionIndex(elapsed, questions.length);
  const clock = `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`;
  const stepFact = step === 3 && HINTS_FACT && active?.fact?.id !== HINTS_FACT.id ? HINTS_FACT : active?.fact ?? null;

  return (
    <ScreenBackground>
      <ScrollView
        contentContainerStyle={[
          styles.content,
          { paddingTop: insets.top + space.lg, paddingBottom: insets.bottom + space.xl },
        ]}
      >
        <View style={styles.top}>
          {active ? <AppIcon packageName={active.packageName} label={app} size={32} site={active.site !== null} /> : null}
          <Text numberOfLines={1} style={[t.bodyMedium, { flex: 1, color: c.textSecondary }]}>
            {app}
          </Text>
          <Text style={[t.caption, { color: c.textMuted }]}>{demo ? tr('ScreenLimit · preview') : tr('Think first')}</Text>
        </View>

        <Reveal play={play} delay={INTRO_MS}>
        <View style={styles.steps} accessibilityRole="progressbar" accessibilityLabel={tr('Step {n} of 3', { n: step })}>
          <StepDot n={1} label={step > 1 && kind ? `${tr('What for?')}\n${kindLabel(kind)}` : tr('What for?')} state={step > 1 ? 'done' : 'now'} />
          <StepDot n={2} label={tr('Think yourself')} state={step > 2 ? 'done' : step === 2 ? 'now' : 'next'} />
          <StepDot n={3} label={tr('With hints to AI')} state={step === 3 ? 'now' : 'next'} />
        </View>
        </Reveal>

        {step === 1 ? (
          <>
            <Reveal play={play} delay={INTRO_MS + 150} style={styles.intro}>
            <Text accessibilityRole="header" style={[t.display, styles.title, { color: c.textPrimary }]}>
              {tr('What are you opening {app} for?', { app })}
            </Text>
            <Text style={[t.body, styles.sub, { color: c.textSecondary }]}>
              {tr('Not every question is the same. For looking something up, AI is fine. For learning, it helps to think first.')}
            </Text>
            </Reveal>
            <View style={styles.grid}>
              {THINK_KINDS.map((k, i) => (
                <Reveal key={k} play={play} delay={INTRO_MS + 350 + i * 120} style={styles.tileSlot}>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={kindLabel(k)}
                  onPress={() => choose(k)}
                  style={({ pressed }) => [
                    styles.tile,
                    styles.inSlot,
                    { borderColor: c.glassBorder, backgroundColor: pressed ? c.violetTint : c.glass },
                  ]}
                >
                  <Icon name={KIND_ICON[k]} size={24} color={c.violetText} />
                  <Text style={[t.heading, { color: c.textPrimary }]}>{kindLabel(k)}</Text>
                  {k === 'lookup' ? (
                    <Text style={[t.caption, { color: c.textSecondary }]}>{tr('Opens right away')}</Text>
                  ) : null}
                </Pressable>
                </Reveal>
              ))}
            </View>
            <View style={styles.spacer} />
            <GlassButton label={tr('Not now — close {app}', { app })} onPress={() => void done('let-go', false)} />
          </>
        ) : null}

        {step === 2 && kind ? (
          <>
            <Text accessibilityRole="header" style={[t.display, styles.title, { color: c.textPrimary }]}>
              {left > 0 ? tr('Think for 2 minutes yourself first.') : tr('Time’s up. Whatever you have is a start.')}
            </Text>
            <View style={styles.shield}>
              <StrictShield progress={elapsed / THINK_TIMER_SEC} size={120}>
                <Text
                  accessibilityRole="timer"
                  accessibilityLabel={tr('{seconds} seconds left', { seconds: left })}
                  style={[t.display, { fontSize: 30, lineHeight: 34, color: '#F1EDFF' }]}
                >
                  {clock}
                </Text>
              </StrictShield>
            </View>
            <GlassCard style={styles.card}>
              <View style={styles.qHead}>
                <Text style={[t.caption, { color: c.textSecondary }]}>
                  {tr('Question {n} of {total}', { n: qi + 1, total: questions.length })}
                </Text>
                <View style={styles.bars}>
                  {questions.map((q, i) => (
                    <View key={q} style={[styles.bar, { backgroundColor: i <= qi ? c.violetText : 'rgba(255,255,255,0.2)' }]} />
                  ))}
                </View>
              </View>
              <Text accessibilityLiveRegion="polite" style={[t.heading, { fontSize: 18, lineHeight: 24, color: c.textPrimary }]}>
                {questions[qi]}
              </Text>
            </GlassCard>
            {active?.fact ? <FactCard fact={active.fact} compact /> : null}
            <View style={styles.spacer} />
            <PrimaryButton label={tr('Got it — no AI needed')} onPress={() => void done('let-go', true)} />
            <GlassButton label={tr('On to step 3')} onPress={() => setStep(3)} />
          </>
        ) : null}

        {step === 3 && kind ? (
          <>
            <Text accessibilityRole="header" style={[t.display, styles.title, { color: c.textPrimary }]}>
              {tr('Ask for hints, not for the answer.')}
            </Text>
            <Text style={[t.body, styles.sub, { color: c.textSecondary }]}>
              {tr('Start your chat with this sentence. Then you do the thinking, and {app} helps you along.', { app })}
            </Text>
            <GlassCard style={[styles.card, { borderColor: c.accentBorder }]}>
              <View style={styles.qHead}>
                <Text style={[t.caption, { color: c.textSecondary }]}>{tr('Your opening sentence')}</Text>
                <View style={styles.copied}>
                  <Icon name="copy" size={14} color={c.accent} />
                  <Text style={[t.caption, { color: c.accent }]}>{copied ? tr('Copied') : tr('Copied when you open')}</Text>
                </View>
              </View>
              <Text style={[t.bodyMedium, { fontSize: 17, lineHeight: 24, color: c.textPrimary }]}>“{hintPrompt(kind)}”</Text>
            </GlassCard>
            {stepFact ? <FactCard fact={stepFact} compact /> : null}
            <View style={styles.spacer} />
            <PrimaryButton label={tr('Copy and open {app}', { app })} onPress={() => void copyAndOpen()} />
            <GlassButton label={tr('Not needed after all — close {app}', { app })} onPress={() => void done('let-go', true)} />
          </>
        ) : null}
      </ScrollView>
      <IntroStage play={play} hold={INTRO_MS - 250}>
        <SparkToBulb play={play} />
      </IntroStage>
    </ScreenBackground>
  );
}

function StepDot({ n, label, state }: { n: number; label: string; state: 'done' | 'now' | 'next' }) {
  const { c, t } = useTheme();
  const bg = state === 'done' ? c.accent : state === 'now' ? '#A78BFA' : 'rgba(255,255,255,0.12)';
  const fg = state === 'next' ? c.textPrimary : '#0B0F1A';
  return (
    <View style={styles.step}>
      <View style={[styles.dot, { backgroundColor: bg }]}>
        {state === 'done' ? <Icon name="check" size={16} color={fg} strokeWidth={2.6} /> : <Text style={[t.button, { fontSize: 14, color: fg }]}>{n}</Text>}
      </View>
      <Text style={[t.caption, { textAlign: 'center', color: state === 'now' ? c.textPrimary : c.textSecondary }]}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  content: { flexGrow: 1, paddingHorizontal: space.xl, gap: space.base },
  top: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  steps: { flexDirection: 'row', gap: space.sm },
  step: { flex: 1, alignItems: 'center', gap: 4 },
  dot: { width: 30, height: 30, borderRadius: 15, alignItems: 'center', justifyContent: 'center' },
  title: { fontSize: 28, lineHeight: 32 },
  sub: { fontSize: 15, lineHeight: 21 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  intro: { gap: space.sm },
  tileSlot: { flexBasis: '47%', flexGrow: 1 },
  inSlot: { flexBasis: 'auto', flexGrow: 1 },
  tile: {
    flexBasis: '47%',
    flexGrow: 1,
    minHeight: 96,
    minWidth: MIN_TOUCH,
    borderRadius: 18,
    borderWidth: 1,
    padding: space.base,
    gap: 6,
    justifyContent: 'center',
  },
  shield: { alignItems: 'center' },
  card: { gap: 10, borderRadius: 22, padding: space.base },
  qHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  bars: { flexDirection: 'row', gap: 6 },
  bar: { width: 18, height: 6, borderRadius: 3 },
  copied: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  spacer: { flexGrow: 1 },
});
