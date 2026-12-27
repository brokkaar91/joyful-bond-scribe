import { create } from 'zustand';

import { listApps, pauseStatsForDay, upsertApp, type AppRow, type PauseStats } from '@/db/repositories';
import { categoryFor } from '@/data/apps';
import { averageDaily, type DayUsage } from '@/lib/usage';
import * as systemUsage from '@/services/usage';
import { updateScreenTimeWidget } from '@/widgets/screenTimeState';

/**
 * Every screen-time number the UI shows comes from this store, and the store
 * gets them from Android's own usage log (src/services/usage.ts). Nothing here
 * is estimated.
 */
export type UsageState = {
  apps: AppRow[];
  /** Today so far: minutes per package, and the whole-phone total. */
  today: DayUsage;
  pauseStats: PauseStats;
  /** The last 7 days including today, oldest first. */
  week: DayUsage[];
  /** Average minutes a day in the chosen apps, over the last 7 complete days. */
  selectedDailyAvg: number;
  /** Average minutes a day on the whole phone, over the last 7 complete days. */
  phoneDailyAvg: number;
  loading: boolean;

  refresh: () => Promise<void>;
  /** The same, for a screen that came into view: its parts ask together, and Android's log is read once. */
  show: () => Promise<void>;
  setApps: (apps: AppRow[]) => Promise<void>;
  toggleApp: (packageName: string) => Promise<void>;
  /** Adds an app from the phone's app list, switched on. */
  addApp: (app: { packageName: string; label: string }) => Promise<void>;
};

const EMPTY_DAY: DayUsage = { key: '', perPackage: {}, total: 0 };

let showing: Promise<void> | null = null;

export const useUsage = create<UsageState>((set, get) => ({
  apps: [],
  today: EMPTY_DAY,
  pauseStats: { total: 0, letGo: 0, alternatives: 0 },
  week: [],
  selectedDailyAvg: 0,
  phoneDailyAvg: 0,
  loading: false,

  async refresh() {
    set({ loading: true });
    try {
      const [apps, pauseStats, week, complete] = await Promise.all([
        listApps(),
        pauseStatsForDay(),
        systemUsage.week(),
        systemUsage.completeDays(7),
      ]);
      const selected = new Set(apps.filter((a) => a.selected).map((a) => a.package));
      const today = week[week.length - 1] ?? EMPTY_DAY;

      set({
        apps,
        today,
        pauseStats,
        week,
        selectedDailyAvg: averageDaily(complete, selected).minutes,
        phoneDailyAvg: averageDaily(complete).minutes,
      });
      // The screen-time widget on the home screen shows the same numbers.
      void updateScreenTimeWidget(week, complete);
    } finally {
      set({ loading: false });
    }
  },

  show() {
    showing ??= get().refresh().finally(() => {
      showing = null;
    });
    return showing;
  },

  async setApps(apps) {
    await Promise.all(apps.map(upsertApp));
    set({ apps });
  },

  async toggleApp(packageName) {
    const app = get().apps.find((a) => a.package === packageName);
    if (!app) return;
    const next = { ...app, selected: !app.selected };
    await upsertApp(next);
    set({ apps: get().apps.map((a) => (a.package === packageName ? next : a)) });
    await get().refresh();
  },

  async addApp({ packageName, label }) {
    const row: AppRow = {
      package: packageName,
      label,
      category: categoryFor(packageName) === 'ai' ? 'ai' : 'scroll',
      selected: true,
    };
    await upsertApp(row);
    set({ apps: [...get().apps.filter((a) => a.package !== packageName), row] });
    await get().refresh();
  },
}));
