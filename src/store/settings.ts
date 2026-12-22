import { create } from 'zustand';

import { FEATURES, MODULE_DEFAULTS, MODULES_WITHOUT_SWITCH, PAUSE_STYLE_PICKER_ENABLED, type ModuleKey } from '@/config/features';
import { getSetting, setSetting } from '@/db/repositories';
import { timersTotal, type AppTimers } from '@/lib/appTimers';
import type { Firmness } from '@/lib/firmness';
import { DEFAULT_NUDGE_SETTINGS, type NudgeSettings } from '@/lib/nudges';
import { DEFAULT_PAUSE_STYLE, PAUSE_STYLES, type PauseStyle } from '@/lib/pauseScene';
import { moduleAllowed } from '@/lib/premium';
import { applyLanguage, type LanguageChoice } from '@/i18n/detect';
import { isPremium } from '@/store/premium';

/**
 * Screen time in the 7 complete days before ScreenLimit was set up, read from
 * Android's own log during onboarding. "Time back" is measured against this —
 * never against an estimate — and the onboarding numbers all come from it, so
 * the apps screen and the years screen can no longer disagree.
 */
export type Baseline = {
  capturedAt: number;
  /** Whole phone, minutes per day (launcher and keyboards excluded). */
  phoneDailyMinutes: number;
  /** Minutes per day for every app that was used, by package. */
  perAppDailyMinutes: Record<string, number>;
  /** How many of the 7 days had any use; fewer on a new phone. */
  daysMeasured: number;
};

export type SettingsState = {
  loaded: boolean;
  onboardingDone: boolean;
  /** User toggles. A module is only live when its build flag is on too. */
  modules: Record<ModuleKey, boolean>;
  firmness: { scroll: Firmness; ai: Firmness };
  /** 0 means "measure a week first" (O4). */
  budgetMin: number;
  /** Minutes a day per chosen app (GM1); they add up to budgetMin. */
  appTimers: AppTimers;
  /** The one app that is paused on the free version: null = the most used, '' = none, on purpose. */
  freeApp: string | null;
  /** What they said they want back (O1), by key. */
  reaches: string[];
  /** Age range midpoint from O4b, used by the years projection. */
  age: number;
  nudges: NudgeSettings;
  nightModeEnabled: boolean;
  hapticsEnabled: boolean;
  /** The picture of the pause: taking turns, or one always (SP1–SP5). */
  pauseStyle: PauseStyle;
  /** The app's language: the phone's, or one picked in Settings. */
  language: LanguageChoice;
  startedAt: number;
  baseline: Baseline | null;

  load: () => Promise<void>;
  setBaseline: (baseline: Baseline) => Promise<void>;
  setModule: (key: ModuleKey, value: boolean) => Promise<void>;
  setFirmness: (which: 'scroll' | 'ai', value: Firmness) => Promise<void>;
  setBudgetMin: (min: number) => Promise<void>;
  /** Saves the app timers, and their total as the daily budget. */
  setAppTimers: (timers: AppTimers) => Promise<void>;
  setReaches: (keys: string[]) => Promise<void>;
  setAge: (age: number) => Promise<void>;
  setNudges: (patch: Partial<NudgeSettings>) => Promise<void>;
  setNightMode: (on: boolean) => Promise<void>;
  setHaptics: (on: boolean) => Promise<void>;
  setPauseStyle: (style: PauseStyle) => Promise<void>;
  setLanguage: (choice: LanguageChoice) => Promise<void>;
  setFreeApp: (packageName: string) => Promise<void>;
  completeOnboarding: () => Promise<void>;
  /**
   * True when the build flag and the user's toggle allow this module, and
   * Premium is active for a Premium module.
   */
  isModuleOn: (key: ModuleKey) => boolean;
};

export const useSettings = create<SettingsState>((set, get) => ({
  loaded: false,
  onboardingDone: false,
  modules: { ...MODULE_DEFAULTS },
  firmness: { scroll: 'balanced', ai: 'balanced' },
  budgetMin: 0,
  appTimers: {},
  freeApp: null,
  reaches: [],
  age: 24,
  nudges: { ...DEFAULT_NUDGE_SETTINGS },
  nightModeEnabled: true,
  hapticsEnabled: true,
  pauseStyle: DEFAULT_PAUSE_STYLE,
  // English first (Geoff, 2026-09-25); Dutch is one tap away on Welcome and in Settings.
  language: 'en',
  startedAt: Date.now(),
  baseline: null,

  async load() {
    const [onboardingDone, modules, firmness, budgetMin, reaches, age, nudges, night, haptics, startedAt, baseline, language, appTimers, pauseStyle, freeApp] =
      await Promise.all([
        getSetting('onboardingDone', false),
        getSetting('modules', { ...MODULE_DEFAULTS }),
        getSetting('firmness', { scroll: 'balanced' as Firmness, ai: 'balanced' as Firmness }),
        getSetting('budgetMin', 0),
        getSetting<string[]>('reaches', []),
        getSetting('age', 24),
        getSetting('nudges', { ...DEFAULT_NUDGE_SETTINGS }),
        getSetting('nightModeEnabled', true),
        getSetting('hapticsEnabled', true),
        getSetting('startedAt', Date.now()),
        getSetting<Baseline | null>('baseline', null),
        getSetting<LanguageChoice>('language', 'en'),
        getSetting<AppTimers>('appTimers', {}),
        getSetting<PauseStyle>('pauseStyle', DEFAULT_PAUSE_STYLE),
        getSetting<string | null>('freeApp', null),
      ]);
    // Before anything renders, so every screen starts in the right language.
    applyLanguage(language);

    // A module added in a later release must default sensibly, not undefined.
    const merged = { ...MODULE_DEFAULTS, ...modules };
    set({
      loaded: true,
      onboardingDone,
      modules: merged,
      firmness,
      budgetMin,
      appTimers,
      freeApp,
      reaches,
      age,
      nudges: { ...DEFAULT_NUDGE_SETTINGS, ...nudges, sleepIsGoal: reaches.includes('sleep') },
      nightModeEnabled: night,
      hapticsEnabled: haptics,
      // A style that no longer exists (the pact's) falls back to the default.
      // Without the picker every ordinary pause is the default, whatever was chosen before.
      pauseStyle: PAUSE_STYLE_PICKER_ENABLED && PAUSE_STYLES.includes(pauseStyle) ? pauseStyle : DEFAULT_PAUSE_STYLE,
      language,
      startedAt,
      baseline,
    });
    await setSetting('startedAt', startedAt);
  },

  async setBaseline(baseline) {
    set({ baseline });
    await setSetting('baseline', baseline);
  },

  async setModule(key, value) {
    const modules = { ...get().modules, [key]: value };
    set({ modules });
    await setSetting('modules', modules);
  },

  async setFreeApp(packageName) {
    set({ freeApp: packageName });
    await setSetting('freeApp', packageName);
  },

  async setFirmness(which, value) {
    const firmness = { ...get().firmness, [which]: value };
    set({ firmness });
    await setSetting('firmness', firmness);
  },

  async setAppTimers(timers) {
    const budgetMin = timersTotal(timers);
    set({ appTimers: timers, budgetMin });
    await Promise.all([setSetting('appTimers', timers), setSetting('budgetMin', budgetMin)]);
  },

  async setBudgetMin(min) {
    set({ budgetMin: min });
    await setSetting('budgetMin', min);
  },

  async setReaches(keys) {
    // Sleep as a goal is the one thing that lets a nudge into quiet hours.
    const nudges = { ...get().nudges, sleepIsGoal: keys.includes('sleep') };
    set({ reaches: keys, nudges });
    await Promise.all([setSetting('reaches', keys), setSetting('nudges', nudges)]);
  },

  async setAge(age) {
    set({ age });
    await setSetting('age', age);
  },

  async setNudges(patch) {
    const nudges = { ...get().nudges, ...patch };
    set({ nudges });
    await setSetting('nudges', nudges);
  },

  async setNightMode(on) {
    set({ nightModeEnabled: on });
    await setSetting('nightModeEnabled', on);
  },

  async setHaptics(on) {
    set({ hapticsEnabled: on });
    await setSetting('hapticsEnabled', on);
  },

  async setPauseStyle(style) {
    set({ pauseStyle: style });
    await setSetting('pauseStyle', style);
  },

  async setLanguage(choice) {
    applyLanguage(choice);
    // The screens are rebuilt in the new language, and app/_layout.tsx
    // brings the person back to Settings, where they made the change.
    set({ language: choice });
    await setSetting('language', choice);
  },

  async completeOnboarding() {
    set({ onboardingDone: true });
    await setSetting('onboardingDone', true);
  },

  isModuleOn(key) {
    const on = MODULES_WITHOUT_SWITCH.includes(key) || get().modules[key];
    return FEATURES[key] && on && moduleAllowed(key, isPremium());
  },
}));
