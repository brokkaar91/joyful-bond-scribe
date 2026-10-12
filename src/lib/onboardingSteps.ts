/**
 * The onboarding's steps, in order (docs/DECISIONS.md, 2026-10-06: the new
 * onboarding, canvas "Nieuwe onboarding: het hele verhaal"). Welcome has no
 * number; a step that is skipped (no usage access, no AI apps, no late night)
 * keeps its number, so the bar never jumps back.
 */
export const ONBOARDING_STEPS = 11;

export const STEP = {
  access: 1,
  reveal: 2,
  years: 3,
  feel: 4,
  moves: 5,
  apps: 6,
  timers: 7,
  evenings: 8,
  ai: 9,
  shield: 10,
  done: 11,
} as const;

/** The evening block the "two evenings" step sets up (23:00–07:00). */
export const EVENING_BLOCK_ID = 'evening';
