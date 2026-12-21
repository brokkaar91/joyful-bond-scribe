import type { Href } from 'expo-router';
import { create } from 'zustand';

import { PROEF } from '@/config/trial';
import { getSetting, setSetting } from '@/db/repositories';

/** The two versions of the trial app (docs/PROEF.md): "Eenvoudig" and "Regels". */
export type TrialVersion = 'simple' | 'rules';

/**
 * Which version of the trial app is on, and how it is tried. In the real app
 * nothing here is ever loaded: `version` stays null there.
 */
type TrialState = {
  version: TrialVersion | null;
  /** Try it as a free customer; otherwise everything is open. */
  asFree: boolean;
  /** The note about the real app next to this one was shown. */
  toldAboutReal: boolean;
  load: () => Promise<void>;
  setVersion: (version: TrialVersion) => Promise<void>;
  setAsFree: (asFree: boolean) => Promise<void>;
  setTold: () => Promise<void>;
};

export const useTrial = create<TrialState>((set) => ({
  version: null,
  asFree: false,
  toldAboutReal: false,

  async load() {
    const [version, asFree, toldAboutReal] = await Promise.all([
      getSetting<TrialVersion | null>('trial.version', null),
      getSetting('trial.asFree', false),
      getSetting('trial.toldAboutReal', false),
    ]);
    set({ version, asFree, toldAboutReal });
  },
  async setVersion(version) {
    set({ version });
    await setSetting('trial.version', version);
  },
  async setAsFree(asFree) {
    set({ asFree });
    await setSetting('trial.asFree', asFree);
  },
  async setTold() {
    set({ toldAboutReal: true });
    await setSetting('trial.toldAboutReal', true);
  },
}));

/** The version that is on, or null in the real app. For components. */
export function useVersion(): TrialVersion | null {
  const version = useTrial((s) => s.version);
  return PROEF ? version : null;
}

/** The trial app before a version was picked. */
export const needsVersion = (): boolean => PROEF && useTrial.getState().version === null;

/** Where someone starts who has not set the app up yet. */
export function firstRunRoute(): Href {
  if (needsVersion()) return '/proef/choose';
  return PROEF && useTrial.getState().version === 'simple' ? '/proef/start' : '/onboarding/welcome';
}
