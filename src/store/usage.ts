import { create } from 'zustand';

import {
  dailyAverageMinutes,
  getBudget,
  listApps,
  pauseStatsForDay,
  selectedUsageMinutesToday,
  setBudget,
  upsertApp,
  usageForDay,
  usageForLastDays,
  type AppRow,
  type PauseStats,
} from '@/db/repositories';
import { budgetStatus, type BudgetState } from '@/lib/budget';

export type UsageState = {
  apps: AppRow[];
  /** Minutes per package today. */
  today: Record<string, number>;
  selectedMinutesToday: number;
  budgetMin: number;
  budget: BudgetState;
  pauseStats: PauseStats;
  dailyAverage7d: number;
  week: { key: string; perPackage: Record<string, number>; total: number }[];

  refresh: () => Promise<void>;
  setApps: (apps: AppRow[]) => Promise<void>;
  toggleApp: (packageName: string) => Promise<void>;
  saveBudget: (min: number) => Promise<void>;
};

export const useUsage = create<UsageState>((set, get) => ({
  apps: [],
  today: {},
  selectedMinutesToday: 0,
  budgetMin: 0,
  budget: 'under',
  pauseStats: { total: 0, letGo: 0, alternatives: 0 },
  dailyAverage7d: 0,
  week: [],

  async refresh() {
    const [apps, today, selectedMinutesToday, budgetMin, pauseStats, dailyAverage7d, week] =
      await Promise.all([
        listApps(),
        usageForDay(new Date()),
        selectedUsageMinutesToday(),
        getBudget(),
        pauseStatsForDay(),
        dailyAverageMinutes(7),
        usageForLastDays(7),
      ]);
    set({
      apps,
      today,
      selectedMinutesToday,
      budgetMin,
      budget: budgetStatus(selectedMinutesToday, budgetMin),
      pauseStats,
      dailyAverage7d,
      week,
    });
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

  async saveBudget(min) {
    await setBudget(min);
    set({ budgetMin: min, budget: budgetStatus(get().selectedMinutesToday, min) });
  },
}));
