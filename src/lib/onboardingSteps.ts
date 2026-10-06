/**
 * The onboarding's steps, in order (docs/DECISIONS.md, 2026-10-06: the new
 * onboarding, canvas "Nieuwe onboarding: het hele verhaal"). Welcome has no
 * number; a step that is skipped (no usage access, no AI apps, no late night)
 * keeps its number, so the bar never jumps back.
 */
export const ONBOARDING_STEPS = 12;

export const STEP = {
  access: 1,
  reveal: 2,
  years: 3,
  feel: 4,
  moves: 5,
  apps: 6,
  timers: 7,
  evenings: 8,
  pact: 9,
  ai: 10,
  shield: 11,
  done: 12,
} as const;
