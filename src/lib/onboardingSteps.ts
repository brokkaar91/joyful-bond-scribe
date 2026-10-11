import { FEATURES } from '@/config/features';

/**
 * The onboarding's steps, in order (docs/DECISIONS.md, 2026-10-06: the new
 * onboarding; 2026-10-11: shorter for v1, without "three moves" and, while
 * Think first is off, without the AI step). Welcome has no number; a step that
 * is skipped (no usage access, no late night) keeps its number, so the bar
 * never jumps back.
 */
export type OnboardingStepKey =
  | 'access'
  | 'reveal'
  | 'years'
  | 'feel'
  | 'apps'
  | 'timers'
  | 'evenings'
  | 'pact'
  | 'ai'
  | 'shield'
  | 'done';

/** The steps this build shows, in order. */
export function onboardingOrder(withAi: boolean): OnboardingStepKey[] {
  return ['access', 'reveal', 'years', 'feel', 'apps', 'timers', 'evenings', 'pact', ...(withAi ? (['ai'] as const) : []), 'shield', 'done'];
}

const ORDER = onboardingOrder(FEATURES.ai);

export const ONBOARDING_STEPS = ORDER.length;

/** Each step's number. A step the build leaves out shares the number of the step before it. */
export const STEP = Object.fromEntries(
  (['access', 'reveal', 'years', 'feel', 'apps', 'timers', 'evenings', 'pact', 'ai', 'shield', 'done'] as const).map((key, i, all) => {
    const shown = all.slice(0, i + 1).filter((k) => ORDER.includes(k)).length;
    return [key, Math.max(1, shown)];
  }),
) as Record<OnboardingStepKey, number>;

/** Where "Continue" on the pact step goes. */
export const AFTER_PACT = FEATURES.ai ? ('/onboarding/ai' as const) : ('/onboarding/shield' as const);
