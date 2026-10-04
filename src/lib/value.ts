import type { PlanKind } from '@/config/billing';

import type { Entitlement } from './premium';

/**
 * "What ScreenLimit brings you" (Geoff, 2026-10-04: VV1). What the plan costs
 * against the time that came back, told in a few ways. Pure, so every number
 * on the screen is tested. Honest by construction: the hours are the measured
 * time back (src/lib/usage.ts timeBack), the price is the listed price of the
 * plan this person has, and euros for time only appear with an hour value the
 * person chose themselves.
 */

/** The plan behind a store product id ("screenlimit_premium:yearly", "screenlimit_lifetime"…). */
export function planKindOf(productId: string | null | undefined): PlanKind | null {
  if (!productId) return null;
  const id = productId.toLowerCase();
  if (id.includes('lifetime')) return 'lifetime';
  if (id.includes('student')) return 'student';
  if (id.includes('month')) return 'monthly';
  return 'yearly';
}

export type Cost = {
  /** What the plan costs per 30 days, in euro. 0 for free and during the free trial. */
  perMonth: number;
  plan: PlanKind | 'free' | 'trial';
};

const DAY_MS = 24 * 60 * 60 * 1000;
const MONTH_DAYS = 30;

/**
 * What this person pays per month. A yearly plan is its price spread over 12
 * months. A lifetime purchase is spread over the months since it was bought
 * (at least one), so the cost a month goes down the longer it is used, which
 * is simply true.
 */
export function monthlyCost(
  entitlement: Pick<Entitlement, 'active' | 'kind' | 'productId' | 'purchasedAt'>,
  amounts: Record<PlanKind, number>,
  now: number,
  startedAt: number,
): Cost {
  if (!entitlement.active || entitlement.kind === 'free') return { perMonth: 0, plan: 'free' };
  if (entitlement.kind === 'trial') return { perMonth: 0, plan: 'trial' };
  const plan = entitlement.kind === 'lifetime' ? 'lifetime' : (planKindOf(entitlement.productId) ?? 'yearly');
  const amount = amounts[plan];
  if (plan === 'monthly') return { perMonth: amount, plan };
  if (plan === 'lifetime') {
    const since = entitlement.purchasedAt ?? startedAt;
    const months = Math.max(1, Math.floor((now - since) / (MONTH_DAYS * DAY_MS)) + 1);
    return { perMonth: amount / months, plan };
  }
  return { perMonth: amount / 12, plan };
}

export type ValueSummary = {
  /** Days measured (complete days since the start, at most 30). */
  days: number;
  /** Minutes back on each of those days, oldest first. */
  perDay: number[];
  minutesBack: number;
  /** What those days cost: the monthly price, pro rata. */
  cost: number;
  /** Euro per hour won back; null when nothing came back yet. */
  perHour: number | null;
  /** The hours back in euro at the chosen hour value. */
  valueBack: number;
  /** How many times the money came back at that hour value; null when it cost nothing. */
  multiple: number | null;
  /** 1-based day on which the time back first outweighed the cost; 0 when it cost nothing; null when not yet. */
  breakEvenDay: number | null;
  /** Minutes of your time the cost equals, at the chosen hour value. */
  costInMinutes: number;
};

export function valueSummary(perDayMinutes: readonly number[], cost: Cost, hourValue: number): ValueSummary {
  const perDay = perDayMinutes.map((m) => Math.max(0, m));
  const days = perDay.length;
  const minutesBack = perDay.reduce((a, b) => a + b, 0);
  const periodCost = (cost.perMonth * days) / MONTH_DAYS;
  const hours = minutesBack / 60;
  const value = Math.max(0, hourValue);
  const valueBack = hours * value;
  let breakEvenDay: number | null = null;
  if (periodCost === 0) breakEvenDay = 0;
  else if (value > 0) {
    // The cost of the whole period against the time back so far: when did it tip?
    let sum = 0;
    for (let i = 0; i < perDay.length; i++) {
      sum += perDay[i]!;
      if ((sum / 60) * value >= periodCost) {
        breakEvenDay = i + 1;
        break;
      }
    }
  }
  return {
    days,
    perDay,
    minutesBack,
    cost: periodCost,
    perHour: hours > 0 && periodCost > 0 ? periodCost / hours : hours > 0 ? 0 : null,
    valueBack,
    multiple: periodCost > 0 ? valueBack / periodCost : null,
    breakEvenDay,
    costInMinutes: value > 0 ? (periodCost / value) * 60 : 0,
  };
}

/** The other ways to see the same time, each rounded down so nothing is exaggerated. */
export const FILM_MINUTES = 90;
export const NIGHT_MINUTES = 8 * 60;
/** A 250-page book at 1.5 minutes a page (the pace src/lib/everyday.ts uses). */
export const BOOK_MINUTES = 250 * 1.5;

export function waysToSee(minutesBack: number): { films: number; nights: number; books: number } {
  const m = Math.max(0, minutesBack);
  return {
    films: Math.floor(m / FILM_MINUTES),
    nights: Math.floor(m / NIGHT_MINUTES),
    books: Math.floor(m / BOOK_MINUTES),
  };
}

/** The hour values the slider offers, in euro. */
export const HOUR_VALUE_STOPS = [5, 7.5, 10, 12.5, 15, 17.5, 20, 25, 30, 35, 40, 45, 50] as const;
export const DEFAULT_HOUR_VALUE = 15;
