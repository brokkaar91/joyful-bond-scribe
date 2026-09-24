import { create } from 'zustand';

import { PauseLoopNative } from '@/native/PauseLoopNative';

/**
 * The real app icons, read once from the phone's own launcher list (the
 * <queries> block, never QUERY_ALL_PACKAGES). Kept in memory only: they are
 * the phone's own pictures and there is no reason to store them.
 */
type IconsState = {
  icons: Record<string, string>;
  loaded: boolean;
  load: () => Promise<void>;
};

let loading: Promise<void> | null = null;

export const useAppIcons = create<IconsState>((set, get) => ({
  icons: {},
  loaded: false,

  load() {
    if (get().loaded) return Promise.resolve();
    loading ??= (async () => {
      try {
        const apps = await PauseLoopNative.getInstalledApps();
        const icons: Record<string, string> = {};
        for (const a of apps) if (a.iconBase64) icons[a.packageName] = a.iconBase64;
        set({ icons, loaded: true });
      } finally {
        loading = null;
      }
    })();
    return loading;
  },
}));
