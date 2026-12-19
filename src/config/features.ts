import { tr } from '@/i18n';

/**
 * Build-time feature flags (CLAUDE.md rule 9).
 *
 * Every module has BOTH a build-time flag here and a user toggle in Settings →
 * Modules (A5). If a flag is false the module is not compiled into the UI at
 * all, so a module that causes trouble in Google Play review can be shipped
 * disabled without blocking the launch.
 *
 * A module is active only when `FEATURES[x] && userModules[x]`; see
 * `src/lib/modules.ts`.
 */
export type ModuleKey =
  | 'scroll'
  | 'doomscroll'
  | 'ai'
  | 'budget'
  | 'nudges'
  | 'facts'
  | 'lab'
  | 'feed'
  | 'deep'
  | 'hard'
  | 'browserAi'
  | 'websites'
  | 'circle';

export const FEATURES: Record<ModuleKey, boolean> = {
  scroll: true,
  doomscroll: true,
  // Off (Geoff, 2026-10-12: "think first uit deze versie halen"). The code
  // stays, so it can come back later. Without Think first, AI apps get the
  // ordinary pause (src/data/apps.ts withThinkFirst).
  ai: false,
  budget: true,
  nudges: true,
  facts: true,
  // Off for v1 (Geoff, 2026-12-05: fewer features, a clearer app). The code
  // stays, so they can come back later.
  lab: false,
  feed: false,
  deep: true,
  hard: true,
  // Think first on AI sites in the browser: part of Think first, so off with it.
  browserAi: false,
  websites: true,
  // Off until accounts and invites exist (phase 4): a switch that does nothing
  // is a dead end. The screen stays in the code for then.
  circle: false,
};

/** Defaults for the user-facing toggles at first launch (SPEC.md §6, §7). */
export const MODULE_DEFAULTS: Record<ModuleKey, boolean> = {
  scroll: true,
  doomscroll: true,
  ai: true,
  budget: true,
  nudges: true,
  facts: true,
  lab: true,
  feed: false,
  deep: true,
  hard: false,
  browserAi: false,
  // Inert until the user adds a site; the address bar is read only then.
  websites: true,
  circle: false,
};

/**
 * `premium` marks a module that needs Premium as a whole. Deep Pause is free up
 * to one block and a 30-minute focus (src/lib/premium.ts FREE_LIMITS).
 */
export const MODULE_META: Record<ModuleKey, { title: string; description: string; premium: boolean }> = {
  scroll: {
    get title() { return tr('Scroll control'); },
    get description() { return tr('Pauses before your chosen apps open'); },
    premium: false,
  },
  doomscroll: {
    get title() { return tr('Scroll limit'); },
    get description() { return tr('A pause in the middle of a long scroll, a little longer each time'); },
    // Free for everyone at 15 minutes, day and evening; Premium chooses its own
    // times and dimming (Geoff, 2026-12-19: one pause, then the Scroll limit).
    premium: false,
  },
  ai: {
    get title() { return tr('Think first'); },
    get description() { return tr('Think first before AI apps open'); },
    premium: false,
  },
  budget: {
    get title() { return tr('App limit'); },
    get description() { return tr('Longer pauses once your time is up'); },
    premium: false,
  },
  nudges: {
    get title() { return tr('Nudges'); },
    get description() { return tr('Reminders about what you care about'); },
    premium: false,
  },
  facts: {
    get title() { return tr('Awareness facts'); },
    get description() { return tr('Short, sourced facts during pauses'); },
    premium: false,
  },
  lab: {
    get title() { return tr('The lab'); },
    get description() { return tr('Learns which pause works for you'); },
    premium: true,
  },
  feed: {
    get title() { return tr('Feed block'); },
    get description() { return tr('Hide Reels, Shorts and Explore'); },
    premium: true,
  },
  deep: {
    get title() { return tr('Focus'); },
    get description() { return tr('Scheduled or unbreakable focus sessions'); },
    premium: false,
  },
  hard: {
    get title() { return tr('Strict mode'); },
    get description() { return tr('Blocks you can’t stop halfway, only when you switch them on'); },
    premium: true,
  },
  browserAi: {
    get title() { return tr('Browser AI'); },
    get description() { return tr('Also think first on AI sites in your browser'); },
    premium: true,
  },
  websites: {
    get title() { return tr('Site block'); },
    get description() { return tr('Block the sites on your list in your browser'); },
    premium: true,
  },
  circle: {
    get title() { return tr('Your circle'); },
    get description() { return tr('Friend, partner or family, together'); },
    premium: true,
  },
};

/**
 * Modules without a switch of their own since the Modules screen went
 * (Geoff, 2026-12-05): they only act once set up (a timer, a Focus, a nudge
 * trigger), so they count as on, also for someone who switched one off before.
 */
export const MODULES_WITHOUT_SWITCH: ModuleKey[] = ['scroll', 'budget', 'nudges', 'deep'];

/** The order modules are listed in A5. */
export const MODULE_ORDER: ModuleKey[] = [
  'scroll',
  'doomscroll',
  'ai',
  'budget',
  'nudges',
  'facts',
  'lab',
  'feed',
  'deep',
  'hard',
  'browserAi',
  'websites',
  'circle',
];

/**
 * The optional "tips by email" card at the end of the challenge and in the
 * weekly report (docs/DECISIONS.md, 2026-09-25). False removes it and with it
 * the app's only request to our own website.
 */
export const NEWSLETTER_ENABLED = true;

/**
 * Gambling and adult sites, always blocked (docs/DECISIONS.md, 2026-10-04).
 * Free; the user's own switches decide, this only lets a build ship without it.
 */
export const SITE_GUARD_ENABLED = true;

/**
 * The moving pictures of the pause and block screens (docs/DECISIONS.md,
 * 2026-10-05: SP1–SP5, SP4, BS1–BS8). False brings back the plain breathing
 * shield and screens without intros, for a phone where they would stutter.
 */
export const PAUSE_SCENES_ENABLED = true;

/**
 * Settings → Pause style (doors, taking turns, northern lights, water, sand).
 * Off for v1 (Geoff, 2026-12-05): every ordinary pause is the shield closing.
 * A Focus, a block and a used-up timer keep their own picture.
 */
export const PAUSE_STYLE_PICKER_ENABLED = false;

/**
 * Your path (Start → Practice → …). Off for v1 (Geoff, 2026-12-05): Insights
 * already tells the story of the weeks. The screen stays in the code.
 */
export const PATH_ENABLED = false;

/**
 * Detox Together: a group of 2–6 friends who each cut down towards their own
 * goal (docs/DECISIONS.md, 2026-10-12). Off again (Geoff, 2026-10-12: "take it
 * out of the app"); the code stays. Off = nothing of it in the app: no screen,
 * no card, no request to any server. The group only ever sees day dots,
 * points, streaks and badges, never minutes or apps.
 */
export const DETOX_TOGETHER_ENABLED = false;
