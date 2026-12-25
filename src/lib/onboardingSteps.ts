import { accountsAvailable } from '@/config/accounts';
import { FEATURES } from '@/config/features';
import { DEAL_DEFAULT } from '@/config/trial';

/**
 * The onboarding's steps, in order (docs/DECISIONS.md, 2026-10-06: the new
 * onboarding, canvas "Nieuwe onboarding: het hele verhaal"; 2026-10-12: without
 * the pact and without the pause demo ("How ScreenLimit helps" shows how it
 * works, Geoff 2026-10-12), and without the AI step while Think first is off;
 * 2026-12-24: the widget has its own step). Welcome has no number; a step that
 * is skipped (no usage access, no late night, no limits) keeps its number, so
 * the bar never jumps back.
 */
export type OnboardingStepKey =
  | 'access'
  | 'reveal'
  | 'years'
  | 'moves'
  | 'apps'
  | 'deal'
  | 'timers'
  | 'evenings'
  | 'ai'
  | 'shield'
  | 'widget'
  | 'done'
  | 'account';

const ALL: OnboardingStepKey[] = ['access', 'reveal', 'years', 'moves', 'apps', 'deal', 'timers', 'evenings', 'ai', 'shield', 'widget', 'done', 'account'];

/** The steps this build shows, in order. One agreement per app is one step instead of a limit and an evening. */
export function onboardingOrder(withAi: boolean, withAccount = false, withDeal = false): OnboardingStepKey[] {
  const skipped: OnboardingStepKey[] = withDeal ? ['timers', 'evenings'] : ['deal'];
  return ALL.filter((k) => (k !== 'ai' || withAi) && (k !== 'account' || withAccount) && !skipped.includes(k));
}

const ORDER = onboardingOrder(FEATURES.ai, accountsAvailable(), DEAL_DEFAULT);

export const ONBOARDING_STEPS = ORDER.length;

/** Each step's number. A step the build leaves out shares the number of the step before it. */
export const STEP = Object.fromEntries(
  ALL.map((key, i) => [key, Math.max(1, ALL.slice(0, i + 1).filter((k) => ORDER.includes(k)).length)]),
) as Record<OnboardingStepKey, number>;

/** Where choosing the apps leads: the one sentence, or how much time each gets. */
export const AFTER_APPS = DEAL_DEFAULT ? ('/onboarding/deal' as const) : ('/onboarding/timers' as const);

/** Where the evening step goes next: the AI step, or straight to switching the shield on. */
export const AFTER_EVENINGS = FEATURES.ai ? ('/onboarding/ai' as const) : ('/onboarding/shield' as const);

/** The evening block the "two evenings" step sets up (23:00–07:00). */
export const EVENING_BLOCK_ID = 'evening';
