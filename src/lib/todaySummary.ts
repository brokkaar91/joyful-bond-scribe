import { tr, trCount } from '@/i18n';

import { formatBudgetLabel, formatDuration } from './format';
import { sumPackages, type DayUsage } from './usage';

/**
 * The numbers on Today, in words anyone reads at a glance (Geoff, 2026-09-27:
 * "the ring and the stat tiles don't mean anything"). Three plain bars — today
 * so far, yesterday, before ScreenLimit — the daily limit as minutes left, the
 * apps the time went to, and one sentence about the pauses. Pure, so every
 * figure is unit-tested; the screen only draws it.
 */

export type CompareBar = {
  id: 'today' | 'yesterday' | 'before';
  label: string;
  minutes: number;
  /** 0..1 against the longest bar, so the three read as one scale. */
  share: number;
};

export type LimitLine = {
  /** "26m left · your limit is 2 hours", "15m too much · your limit is 2 hours". */
  text: string;
  /** 0..1 of the limit used, capped. */
  used: number;
  tone: 'ok' | 'warning' | 'over';
};

export type AppShare = { packageName: string; minutes: number; share: number };

export type TodaySummary = {
  bars: CompareBar[];
  limit: LimitLine | null;
  topApps: AppShare[];
  pauses: string;
};

export function buildTodaySummary(params: {
  today: DayUsage;
  yesterday: DayUsage | null;
  /** The apps the user chose: every number here is about these. */
  chosen: ReadonlySet<string>;
  /** Minutes a day in those apps in the week before ScreenLimit, 0 if unknown. */
  beforeDaily: number;
  budgetMin: number;
  pauses: { total: number; letGo: number };
}): TodaySummary {
  const todayMin = sumPackages(params.today, params.chosen);
  const raw: Omit<CompareBar, 'share'>[] = [{ id: 'today', label: tr('Today so far'), minutes: todayMin }];
  if (params.yesterday) {
    raw.push({ id: 'yesterday', label: tr('Yesterday'), minutes: sumPackages(params.yesterday, params.chosen) });
  }
  if (params.beforeDaily > 0) {
    raw.push({ id: 'before', label: tr('Before ScreenLimit'), minutes: Math.round(params.beforeDaily) });
  }
  const longest = Math.max(1, ...raw.map((b) => b.minutes));
  const bars = raw.map((b) => ({ ...b, share: b.minutes / longest }));

  return {
    bars,
    limit: limitLine(todayMin, params.budgetMin),
    topApps: topApps(params.today, params.chosen),
    pauses: pauseSentence(params.pauses.total, params.pauses.letGo),
  };
}

function limitLine(usedMin: number, budgetMin: number): LimitLine | null {
  if (budgetMin <= 0) return null;
  const limit = formatBudgetLabel(budgetMin);
  const used = Math.min(1, usedMin / budgetMin);
  if (usedMin > budgetMin) {
    return { text: tr('{over} too much · your limit is {limit}', { over: formatDuration(usedMin - budgetMin), limit }), used, tone: 'over' };
  }
  const left = budgetMin - usedMin;
  return {
    text: tr('{left} left · your limit is {limit}', { left: formatDuration(left), limit }),
    used,
    // The same 80 % line the nudge uses.
    tone: usedMin >= budgetMin * 0.8 ? 'warning' : 'ok',
  };
}

/** The three chosen apps used most today, with their share of the biggest. */
function topApps(today: DayUsage, chosen: ReadonlySet<string>): AppShare[] {
  const list = [...chosen]
    .map((packageName) => ({ packageName, minutes: today.perPackage[packageName] ?? 0 }))
    .filter((a) => a.minutes > 0)
    .sort((a, b) => b.minutes - a.minutes || a.packageName.localeCompare(b.packageName))
    .slice(0, 3);
  const top = list[0]?.minutes ?? 1;
  return list.map((a) => ({ ...a, share: a.minutes / top }));
}

/** One sentence, never a ratio to decode. */
export function pauseSentence(total: number, letGo: number): string {
  if (total === 0) return tr('No pauses yet today.');
  if (letGo === 0) {
    return trCount(total, 'One pause today. You opened the app anyway — fine.', '{n} pauses today. You opened the app each time — fine.');
  }
  return trCount(total, 'One pause today, and you closed the app.', '{n} pauses today. You closed the app {letGo}×.', {
    letGo,
  });
}
