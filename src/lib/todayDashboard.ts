import { tr } from '@/i18n';

import { sumPackages, type DayUsage } from './usage';

/**
 * The numbers behind Today's tiles (Geoff, 2026-09-29: design K1a). Where the
 * time went, per app, for today, the week or the month, each next to what the
 * user did before ScreenLimit; the week as bars against that "before"; and the
 * time won back day by day. Pure, so every figure is tested; the screen only
 * draws it.
 */

export type Period = 'day' | 'week' | 'month';

export type AppRow = {
  packageName: string;
  minutes: number;
  /** Share of the period's total, 0–1. */
  share: number;
  /** Percent against the user's usual for this app over the same days; null without a usual. */
  deltaPct: number | null;
  /** Minutes per day over the last seven days, oldest first. */
  trend: number[];
};

export type WhereItWent = {
  total: number;
  /** Percent against the usual for all these apps over the period; null without one. */
  deltaPct: number | null;
  rows: AppRow[];
  /** How many apps had any time at all, for "see all N apps". */
  appCount: number;
};

function pct(now: number, usual: number): number | null {
  if (usual <= 0) return null;
  return Math.round(((now - usual) / usual) * 100);
}

/**
 * Where the time went over `days` (today alone, or more), for the chosen
 * apps — or every app when none are chosen. `usualPerApp` is the daily
 * average per app in the week before ScreenLimit.
 */
export function whereItWent(params: {
  days: DayUsage[];
  trendDays: DayUsage[];
  chosen: ReadonlySet<string>;
  usualPerApp: Record<string, number>;
  /**
   * How many "usual days" the period is worth: today counts only for the part
   * of the day that has passed (see dayFraction), so 11:00 is not compared
   * with a whole day. Defaults to one per day.
   */
  usualDays?: number;
  limit?: number;
}): WhereItWent {
  const { days, trendDays, chosen, usualPerApp } = params;
  const limit = params.limit ?? 4;
  const counted = (pkg: string) => chosen.size === 0 || chosen.has(pkg);

  const minutes = new Map<string, number>();
  for (const day of days) {
    for (const [pkg, m] of Object.entries(day.perPackage)) {
      if (!counted(pkg) || m <= 0) continue;
      minutes.set(pkg, (minutes.get(pkg) ?? 0) + m);
    }
  }
  const total = [...minutes.values()].reduce((a, b) => a + b, 0);
  const sorted = [...minutes.entries()].sort((a, b) => b[1] - a[1]);

  const n = Math.max(0.05, params.usualDays ?? days.length);
  const rows = sorted.slice(0, limit).map(([pkg, m]) => ({
    packageName: pkg,
    minutes: Math.round(m),
    share: total > 0 ? m / total : 0,
    deltaPct: pct(m, (usualPerApp[pkg] ?? 0) * n),
    trend: trendDays.map((d) => Math.round(d.perPackage[pkg] ?? 0)),
  }));

  // Every chosen app, also one that was not opened at all: that is a win, too.
  const compared = chosen.size > 0 ? [...chosen] : [...minutes.keys()];
  const usualAll = compared.reduce((acc, pkg) => acc + (usualPerApp[pkg] ?? 0), 0) * n;
  return { total: Math.round(total), deltaPct: pct(total, usualAll), rows, appCount: minutes.size };
}

/**
 * One line about the app that improved most against its usual, or null when
 * none dropped by at least 10%.
 */
export function biggestWin(rows: AppRow[], label: (pkg: string) => string): string | null {
  const best = rows
    .filter((r) => r.deltaPct !== null && r.deltaPct <= -10)
    .sort((a, b) => (a.deltaPct ?? 0) - (b.deltaPct ?? 0))[0];
  if (!best) return null;
  return tr('Biggest win: {app}, {pct}% less than your usual.', { app: label(best.packageName), pct: Math.abs(best.deltaPct!) });
}

export type WeekBar = { key: string; minutes: number; before: number; under: boolean };

/** The last seven days as bars, each next to the daily "before". */
export function weekBars(days: DayUsage[], chosen: ReadonlySet<string>, beforeDaily: number): WeekBar[] {
  return days.map((d) => {
    const minutes = Math.round(sumPackages(d, chosen));
    return { key: d.key, minutes, before: Math.round(beforeDaily), under: beforeDaily <= 0 || minutes <= beforeDaily };
  });
}

/** Minutes won back per day (never below 0), for the sparkline under "time back". */
export function wonBackSeries(days: DayUsage[], chosen: ReadonlySet<string>, beforeDaily: number): number[] {
  if (beforeDaily <= 0) return [];
  return days.map((d) => Math.max(0, Math.round(beforeDaily - sumPackages(d, chosen))));
}

/**
 * How much of a usual waking day (07:00–23:00) has passed, 0.1–1: the share of
 * the usual that today's minutes are fairly compared with.
 */
export function dayFraction(now: Date): number {
  const hours = now.getHours() + now.getMinutes() / 60;
  return Math.min(1, Math.max(0.1, (hours - 7) / 16));
}
