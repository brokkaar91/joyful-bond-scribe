import { create } from 'zustand';

/**
 * Chosen apps that an iPhone can no longer cover, after its permission was taken away
 * and given back for example. They open without a pause until they are chosen again.
 * Filled by src/services/foregroundWatcher.ios.ts, so always empty on Android.
 */
export const useLostApps = create<{ ids: readonly string[] }>(() => ({ ids: [] }));
