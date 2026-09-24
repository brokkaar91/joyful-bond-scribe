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
  ai: true,
  budget: true,
  nudges: true,
  facts: true,
  lab: true,
  feed: true,
  deep: true,
  hard: true,
  browserAi: true,
  websites: true,
  circle: true,
};

/** Defaults for the user-facing toggles at first launch (SPEC.md §6, §7). */
export const MODULE_DEFAULTS: Record<ModuleKey, boolean> = {
  scroll: true,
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
 * to one block and a 25-minute focus (src/lib/premium.ts FREE_LIMITS).
 */
export const MODULE_META: Record<ModuleKey, { title: string; description: string; premium: boolean }> = {
  scroll: { title: 'Scroll control', description: 'Pauses before your chosen apps open', premium: false },
  ai: { title: 'AI control', description: 'Think first before AI apps open', premium: false },
  budget: { title: 'Daily budget', description: 'Longer pauses once your time is up', premium: false },
  nudges: { title: 'Nudges', description: 'Reminders about what you care about', premium: false },
  facts: { title: 'Awareness facts', description: 'Short, sourced facts during pauses', premium: false },
  lab: { title: 'The lab', description: 'Learns which pause works for you', premium: true },
  feed: { title: 'Feed filter', description: 'Hide Reels, Shorts and Explore', premium: true },
  deep: { title: 'Deep Pause', description: 'Scheduled or unbreakable focus sessions', premium: false },
  hard: { title: 'Hard block', description: 'A firm stop when it goes too far (set in advance)', premium: true },
  browserAi: { title: 'Browser AI', description: 'Also think first on AI sites in your browser', premium: true },
  websites: { title: 'Websites', description: 'Block the sites on your list in your browser', premium: true },
  circle: { title: 'Your circle', description: 'Friend, partner or family, together', premium: true },
};

/** The order modules are listed in A5. */
export const MODULE_ORDER: ModuleKey[] = [
  'scroll',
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
