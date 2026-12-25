/**
 * Build-time feature flags (CLAUDE.md rule 9).
 *
 * A module has BOTH a build-time flag here and the user's own switch. If a flag
 * is false the module is not in the UI at all, so one that causes trouble in
 * Google Play review can be shipped disabled without blocking the launch.
 *
 * The agreement per app, set times and "Quiet time" have no flag: they are
 * ScreenLimit (docs/AFSPRAAK.md).
 */
export type ModuleKey = 'ai' | 'facts' | 'lab' | 'browserAi' | 'websites' | 'circle';

export const FEATURES: Record<ModuleKey, boolean> = {
  // Off (Geoff, 2026-10-12: "think first uit deze versie halen"). The code
  // stays, so it can come back later. Without Think first, AI apps are apps
  // like any other (src/data/apps.ts withThinkFirst).
  ai: false,
  facts: true,
  // Off for v1 (Geoff, 2026-12-05: fewer features, a clearer app). The code
  // stays, so they can come back later.
  lab: false,
  // Think first on AI sites in the browser: part of Think first, so off with it.
  browserAi: false,
  websites: true,
  // Off until accounts and invites exist (phase 4): a switch that does nothing
  // is a dead end. The screen stays in the code for then.
  circle: false,
};

/** The user's own switches at first launch. */
export const MODULE_DEFAULTS: Record<ModuleKey, boolean> = {
  ai: true,
  facts: true,
  lab: true,
  browserAi: false,
  // Inert until the user adds a site; the address bar is read only then.
  websites: true,
  circle: false,
};

/** Modules that need Premium as a whole. Everything else is free, whole, for one app (src/lib/premium.ts). */
export const PREMIUM_MODULES: ModuleKey[] = ['lab', 'browserAi', 'circle'];

/**
 * Gambling and adult sites, always blocked (docs/DECISIONS.md, 2026-10-04).
 * Free; the user's own switches decide, this only lets a build ship without it.
 */
export const SITE_GUARD_ENABLED = true;

/**
 * Movement on the pause and in the setup: the shield that closes and breathes,
 * numbers that count up. False shows everything still, in its last frame, for a
 * phone where it would stutter.
 */
export const MOTION_ENABLED = true;

/**
 * Your path (Start → Practice → …). Off for v1 (Geoff, 2026-12-05): Insights
 * already tells the story of the weeks. The screen stays in the code.
 */
export const PATH_ENABLED = false;

