import { accountsAvailable } from '@/config/accounts';
import { FEATURES } from '@/config/features';

/**
 * The onboarding's steps, in order (docs/DECISIONS.md, 2026-10-06: the new
 * onboarding, canvas "Nieuwe onboarding: het hele verhaal"; 2026-10-12: without
 * the AI step while Think first is off; 2026-12-24: the widget has its own
 * step; 2026-12-25: one question, the agreement). Welcome has no number; a step
 * that is skipped (no usage access, no apps) keeps its number, so the bar never
 * jumps back.
 */
export type OnboardingStepKey =
  | 'access'
  | 'reveal'
  | 'years'
  | 'moves'
  | 'apps'
  | 'deal'
  | 'ai'
  | 'shield'
  | 'widget'
  | 'done'
  | 'account';

const ALL: OnboardingStepKey[] = ['access', 'reveal', 'years', 'moves', 'apps', 'deal', 'ai', 'shield', 'widget', 'done', 'account'];

/** The steps this build shows, in order. */
export function onboardingOrder(withAi: boolean, withAccount = false): OnboardingStepKey[] {
  return ALL.filter((k) => (k !== 'ai' || withAi) && (k !== 'account' || withAccount));
}

const ORDER = onboardingOrder(FEATURES.ai, accountsAvailable());

export const ONBOARDING_STEPS = ORDER.length;

/** Each step's number. A step the build leaves out shares the number of the step before it. */
export const STEP = Object.fromEntries(
  ALL.map((key, i) => [key, Math.max(1, ALL.slice(0, i + 1).filter((k) => ORDER.includes(k)).length)]),
) as Record<OnboardingStepKey, number>;

/** Where the agreement leads: the AI step, or straight to switching the shield on. */
export const AFTER_DEAL = FEATURES.ai ? ('/onboarding/ai' as const) : ('/onboarding/shield' as const);
