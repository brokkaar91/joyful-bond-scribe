import { create } from 'zustand';

import { FEATURES, MODULE_DEFAULTS, type ModuleKey } from '@/config/features';
import { FIRST_LANGUAGE } from '@/config/trial';
import { getSetting, setSetting } from '@/db/repositories';
import type { Firmness } from '@/lib/firmness';
import { moduleAllowed } from '@/lib/premium';
import { applyLanguage, type LanguageChoice } from '@/i18n/detect';
import { isPremium } from '@/store/premium';
import type { Look } from '@/theme/ThemeProvider';

/**
 * Screen time in the 7 complete days before Turtle Mode was set up, read from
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
  /** The one app that is paused on the free version: null = the most used, '' = none, on purpose. */
  freeApp: string | null;
  /** What they said they want back (O1), by key. */
  reaches: string[];
  /** Age range midpoint from O4b, used by the years projection. */
  age: number;
  /** "1 minute left", before the shield comes back (src/services/deal.ts). */
  headsUp: boolean;
  /** The minutes left next to the phone's clock, while in an app (src/services/turnClock.ts). */
  turnClock: boolean;
  nightModeEnabled: boolean;
  hapticsEnabled: boolean;
  /** Light, dark, or as the phone is. */
  look: Look;
  /** The app's language: the phone's, or one picked in Settings. */
  language: LanguageChoice;
  startedAt: number;
  baseline: Baseline | null;

  load: () => Promise<void>;
  setBaseline: (baseline: Baseline) => Promise<void>;
  setModule: (key: ModuleKey, value: boolean) => Promise<void>;
  setFirmness: (which: 'scroll' | 'ai', value: Firmness) => Promise<void>;
  setReaches: (keys: string[]) => Promise<void>;
  setAge: (age: number) => Promise<void>;
  setHeadsUp: (on: boolean) => Promise<void>;
  setTurnClock: (on: boolean) => Promise<void>;
  setNightMode: (on: boolean) => Promise<void>;
  setHaptics: (on: boolean) => Promise<void>;
  setLook: (look: Look) => Promise<void>;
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
  freeApp: null,
  reaches: [],
  age: 24,
  headsUp: true,
  turnClock: true,
  nightModeEnabled: true,
  hapticsEnabled: true,
  look: 'auto',
  // English first (Geoff, 2026-09-25); Dutch is one tap away on Welcome and in Settings.
  language: FIRST_LANGUAGE,
  startedAt: Date.now(),
  baseline: null,

  async load() {
    const [onboardingDone, modules, firmness, reaches, age, headsUp, turnClock, night, haptics, look, startedAt, baseline, language, freeApp] =
      await Promise.all([
        getSetting('onboardingDone', false),
        getSetting('modules', { ...MODULE_DEFAULTS }),
        getSetting('firmness', { scroll: 'balanced' as Firmness, ai: 'balanced' as Firmness }),
        getSetting<string[]>('reaches', []),
        getSetting('age', 24),
        getSetting('headsUp', true),
        getSetting('turnClock', true),
        getSetting('nightModeEnabled', true),
        getSetting('hapticsEnabled', true),
        getSetting<Look>('look', 'auto'),
        getSetting('startedAt', Date.now()),
        getSetting<Baseline | null>('baseline', null),
        getSetting<LanguageChoice>('language', FIRST_LANGUAGE),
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
      // One pause for everyone (Geoff, 2026-12-25): a style chosen before no longer counts.
      firmness: { ...firmness, scroll: 'balanced' },
      freeApp,
      reaches,
      age,
      headsUp,
      turnClock,
      nightModeEnabled: night,
      hapticsEnabled: haptics,
      look,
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

  async setReaches(keys) {
    set({ reaches: keys });
    await setSetting('reaches', keys);
  },

  async setAge(age) {
    set({ age });
    await setSetting('age', age);
  },

  async setHeadsUp(on) {
    set({ headsUp: on });
    await setSetting('headsUp', on);
  },

  async setTurnClock(on) {
    set({ turnClock: on });
    await setSetting('turnClock', on);
  },

  async setNightMode(on) {
    set({ nightModeEnabled: on });
    await setSetting('nightModeEnabled', on);
  },

  async setHaptics(on) {
    set({ hapticsEnabled: on });
    await setSetting('hapticsEnabled', on);
  },

  async setLook(look) {
    set({ look });
    await setSetting('look', look);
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
    return FEATURES[key] && get().modules[key] && moduleAllowed(key, isPremium());
  },
}));
