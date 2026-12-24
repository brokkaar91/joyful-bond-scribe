import { create } from 'zustand';

import {
  getBudget,
  listApps,
  pauseStatsForDay,
  setBudget,
  upsertApp,
  type AppRow,
  type PauseStats,
} from '@/db/repositories';
import { IPHONE } from '@/config/phone';
import { categoryFor } from '@/data/apps';
import { limitedApps } from '@/lib/appTimers';
import { budgetStatus, type BudgetState } from '@/lib/budget';
import { averageDaily, sumPackages, type DayUsage } from '@/lib/usage';
import * as systemUsage from '@/services/usage';
import { useSettings } from '@/store/settings';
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
  /** Minutes today in the chosen apps with a limit — what the daily total counts. */
  selectedMinutesToday: number;
  budgetMin: number;
  budget: BudgetState;
  pauseStats: PauseStats;
  /** The last 7 days including today, oldest first. */
  week: DayUsage[];
  /** Average minutes a day in the chosen apps, over the last 7 complete days. */
  selectedDailyAvg: number;
  /** Average minutes a day on the whole phone, over the last 7 complete days. */
  phoneDailyAvg: number;
  loading: boolean;

  refresh: () => Promise<void>;
  setApps: (apps: AppRow[]) => Promise<void>;
  toggleApp: (packageName: string) => Promise<void>;
  /** Adds an app from the phone's app list, switched on. */
  addApp: (app: { packageName: string; label: string }) => Promise<void>;
  saveBudget: (min: number) => Promise<void>;
};

const EMPTY_DAY: DayUsage = { key: '', perPackage: {}, total: 0 };

export const useUsage = create<UsageState>((set, get) => ({
  apps: [],
  today: EMPTY_DAY,
  selectedMinutesToday: 0,
  budgetMin: 0,
  budget: 'under',
  pauseStats: { total: 0, letGo: 0, alternatives: 0 },
  week: [],
  selectedDailyAvg: 0,
  phoneDailyAvg: 0,
  loading: false,

  async refresh() {
    set({ loading: true });
    try {
      // What is our own does not wait for Apple's minutes.
      if (IPHONE) set({ apps: await listApps(), budgetMin: await getBudget(), pauseStats: await pauseStatsForDay() });
      const [apps, budgetMin, pauseStats, week, complete] = await Promise.all([
        listApps(),
        getBudget(),
        pauseStatsForDay(),
        systemUsage.week(),
        systemUsage.completeDays(7),
      ]);
      const selected = new Set(apps.filter((a) => a.selected).map((a) => a.package));
      const today = week[week.length - 1] ?? EMPTY_DAY;
      const selectedMinutesToday = sumPackages(today, limitedApps(selected, useSettings.getState().appTimers));

      set({
        apps,
        today,
        selectedMinutesToday,
        budgetMin,
        budget: budgetStatus(selectedMinutesToday, budgetMin),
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

  async saveBudget(min) {
    await setBudget(min);
    set({ budgetMin: min, budget: budgetStatus(get().selectedMinutesToday, min) });
  },
}));
