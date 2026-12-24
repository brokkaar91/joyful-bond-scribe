import { useEffect, useMemo } from 'react';
import { create } from 'zustand';

import { isNeverPaused } from '@/data/apps';
import { BRAND_ICONS } from '@/data/brandIcons';
import type { PickerApp } from '@/lib/appGroups';

import { PauseLoopNative } from '@/native/PauseLoopNative';

/**
 * The real app icons, read once from the phone's own launcher list (the
 * <queries> block, never QUERY_ALL_PACKAGES). Kept in memory only: they are
 * the phone's own pictures and there is no reason to store them.
 */
type IconsState = {
  icons: Record<string, string>;
  /** The names the phone shows under each icon. */
  labels: Record<string, string>;
  /** Android's own category per app, for grouping (src/lib/appGroups.ts). */
  categories: Record<string, number>;
  loaded: boolean;
  load: () => Promise<void>;
};

let loading: Promise<void> | null = null;

export const useAppIcons = create<IconsState>((set, get) => ({
  icons: {},
  labels: {},
  categories: {},
  loaded: false,

  load() {
    if (get().loaded) return Promise.resolve();
    loading ??= (async () => {
      try {
        const apps = await PauseLoopNative.getInstalledApps();
        const icons: Record<string, string> = {};
        const labels: Record<string, string> = {};
        const categories: Record<string, number> = {};
        for (const a of apps) {
          if (a.iconBase64) icons[a.packageName] = a.iconBase64;
          labels[a.packageName] = a.label;
          if (typeof a.category === 'number') categories[a.packageName] = a.category;
        }
        set({ icons, labels, categories, loaded: true });
      } finally {
        loading = null;
      }
    })();
    return loading;
  },
}));

/**
 * The first of these apps with a picture people recognize: the phone's own
 * icon, or the built-in one. Where an app stands alone in a picture its first
 * letter says nothing (Geoff, 2026-12-24: "what is that A?").
 */
export function firstWithPicture<T extends { pkg: string }>(apps: T[], icons: Record<string, string>): T | undefined {
  return apps.find((a) => a.pkg in icons || a.pkg in BRAND_ICONS);
}

/** ScreenLimit itself never appears in its own lists. */
const SELF = 'com.getscreenlimit.app';

/**
 * Every app on the phone that can be picked (launcher apps, minus the dialer,
 * messages and maps that are never paused, and ScreenLimit itself), joined
 * with `known` so apps ScreenLimit already has keep their stored name.
 */
export function usePhoneApps(known: { package: string; label: string }[] = []): PickerApp[] {
  const labels = useAppIcons((s) => s.labels);
  const load = useAppIcons((s) => s.load);
  useEffect(() => {
    void load();
  }, [load]);
  return useMemo(() => {
    const out = new Map<string, string>();
    for (const a of known) out.set(a.package, a.label);
    for (const [pkg, label] of Object.entries(labels)) if (!out.has(pkg)) out.set(pkg, label);
    return [...out]
      .filter(([pkg]) => !isNeverPaused(pkg) && pkg !== SELF)
      .map(([packageName, label]) => ({ packageName, label }));
  }, [known, labels]);
}
