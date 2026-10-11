import React, { useMemo, useState } from 'react';
import { router } from 'expo-router';

import { GlassCard, OnboardingStep, PactPartSheet, PactSentence, PactTurnsInto, ReasonChips, ShieldHold } from '@/components';
import { AFTER_PACT, STEP } from '@/lib/onboardingSteps';
import { tr } from '@/i18n';
import { defaultPact, type Pact, type PactPart } from '@/lib/pact';
import { usePact } from '@/store/pact';
import { useSettings } from '@/store/settings';
import { useUsage } from '@/store/usage';
import { space } from '@/theme';

/**
 * O3b — the pact with yourself (Geoff, 2026-10-05: PA1). Right after the
 * timers: one sentence in your own words, tappable where it can change, then
 * what it sets up and a hold to sign. Signing turns it into the timers and an
 * evening block. Skipping is always possible.
 */
export default function PactStep() {
  const settings = useSettings();
  const apps = useUsage((s) => s.apps);
  const existing = usePact((s) => s.pact);
  const sign = usePact((s) => s.sign);
  const chosen = useMemo(() => apps.filter((a) => a.selected && a.category === 'scroll').map((a) => a.package), [apps]);
  const [draft, setDraft] = useState<Pact>(
    () => existing ?? defaultPact(chosen, settings.baseline?.perAppDailyMinutes ?? {}, Date.now()),
  );
  const [part, setPart] = useState<PactPart | null>(null);
  const [phase, setPhase] = useState<'write' | 'sign'>('write');

  const next = () => router.push(AFTER_PACT);
  const [signed, setSigned] = useState(false);

  if (draft.apps.length === 0) {
    // No apps to make a pact about: nothing to promise yet.
    return (
      <OnboardingStep step={STEP.pact} title={tr('Your pact')} subtitle={tr('Choose the apps that pull you in first. You can make your pact later, from Today.')} onContinue={next} />
    );
  }

  if (phase === 'write') {
    return (
      <OnboardingStep
        step={STEP.pact}
        title={tr('Your pact')}
        subtitle={tr('A promise to yourself, in one sentence. Tap an underlined word to change it.')}
        ctaLabel={tr('This is my pact')}
        onContinue={() => setPhase('sign')}
        skipLabel={tr('Not now')}
        onSkip={next}
      >
        <GlassCard style={{ gap: space.sm, borderColor: 'rgba(52,211,153,0.35)' }}>
          <PactSentence pact={draft} onEdit={setPart} />
        </GlassCard>
        <ReasonChips pact={draft} onChange={setDraft} />
        <PactPartSheet part={part} pact={draft} onChange={setDraft} onClose={() => setPart(null)} />
      </OnboardingStep>
    );
  }

  return (
    <OnboardingStep
      step={STEP.pact}
      title={tr('Your pact, set up')}
      subtitle={tr('ScreenLimit turns your words into this. Nothing else to set.')}
      onContinue={next}
      ctaLabel={tr('Continue')}
      ctaDisabled={!signed}
      footnote={tr('You can change your pact any time. Making it lighter starts tomorrow.')}
      skipLabel={signed ? undefined : tr('Change my words')}
      onSkip={() => setPhase('write')}
    >
      <GlassCard style={{ borderColor: 'rgba(52,211,153,0.35)' }}>
        <PactSentence pact={draft} size={17} />
      </GlassCard>
      <PactTurnsInto pact={draft} />
      {/* NO10: you sign by holding the shield; its rim fills in 3 seconds. */}
      <ShieldHold
        onSigned={() => {
          void sign({ ...draft, signedAt: Date.now() }).then(() => {
            setSigned(true);
            setTimeout(next, 1400);
          });
        }}
      />
    </OnboardingStep>
  );
}
