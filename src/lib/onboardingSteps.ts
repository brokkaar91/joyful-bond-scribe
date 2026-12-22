import { accountsAvailable } from '@/config/accounts';
import { FEATURES } from '@/config/features';
import { PROEF } from '@/config/trial';

/**
 * The onboarding's steps, in order (docs/DECISIONS.md, 2026-10-06: the new
 * onboarding, canvas "Nieuwe onboarding: het hele verhaal"; 2026-10-12: without
 * the pact and without the pause demo ("How ScreenLimit helps" shows how it
 * works, Geoff 2026-10-12), and without the AI step while Think first is off). Welcome has no
 * number; a step that is skipped (no usage access, no late night) keeps its
 * number, so the bar never jumps back.
 */
export type OnboardingStepKey =
  | 'access'
  | 'reveal'
  | 'years'
  | 'moves'
  | 'apps'
  | 'timers'
  | 'evenings'
  | 'ai'
  | 'shield'
  | 'done'
  | 'account';

const ALL: OnboardingStepKey[] = ['access', 'reveal', 'years', 'moves', 'apps', 'timers', 'evenings', 'ai', 'shield', 'done', 'account'];

/** The steps this build shows, in order. */
export function onboardingOrder(withAi: boolean, withAccount = false): OnboardingStepKey[] {
  return ALL.filter((k) => (k !== 'ai' || withAi) && (k !== 'account' || withAccount));
}

// The trial app asks for all permissions on one screen before the first step (docs/PROEF.md).
const ORDER = onboardingOrder(FEATURES.ai, accountsAvailable()).filter((k) => !PROEF || (k !== 'access' && k !== 'shield'));

/** After the last question: switching the shield on, or in the trial app straight to the end. */
export const AFTER_QUESTIONS = PROEF ? ('/onboarding/done' as const) : ('/onboarding/shield' as const);

export const ONBOARDING_STEPS = ORDER.length;

/** Each step's number. A step the build leaves out shares the number of the step before it. */
export const STEP = Object.fromEntries(
  ALL.map((key, i) => [key, Math.max(1, ALL.slice(0, i + 1).filter((k) => ORDER.includes(k)).length)]),
) as Record<OnboardingStepKey, number>;

/** Where the evening step goes next: the AI step, or straight to switching the shield on. */
export const AFTER_EVENINGS = FEATURES.ai ? ('/onboarding/ai' as const) : AFTER_QUESTIONS;

/** The evening block the "two evenings" step sets up (23:00–07:00). */
export const EVENING_BLOCK_ID = 'evening';
