import { PLAN_AMOUNTS } from '../../config/billing';
import { monthlyCost, planKindOf, valueSummary, waysToSee } from '../value';

const DAY = 24 * 60 * 60 * 1000;
const NOW = new Date(2026, 9, 4, 12).getTime();
const paid = (productId: string, kind: 'subscription' | 'lifetime' = 'subscription', purchasedAt: number | null = null) => ({
  active: true,
  kind,
  productId,
  purchasedAt,
});

describe('planKindOf', () => {
  it('reads the plan from the store product id', () => {
    expect(planKindOf('screenlimit_premium:yearly')).toBe('yearly');
    expect(planKindOf('screenlimit_premium:monthly')).toBe('monthly');
    expect(planKindOf('screenlimit_student:yearly')).toBe('student');
    expect(planKindOf('screenlimit_lifetime')).toBe('lifetime');
    expect(planKindOf(null)).toBeNull();
  });
});

describe('monthlyCost', () => {
  it('spreads a yearly plan over 12 months', () => {
    expect(monthlyCost(paid('screenlimit_premium:yearly'), PLAN_AMOUNTS, NOW, NOW).perMonth).toBeCloseTo(3.3325);
    expect(monthlyCost(paid('screenlimit_student:yearly'), PLAN_AMOUNTS, NOW, NOW).perMonth).toBeCloseTo(1.6658, 3);
  });

  it('takes a monthly plan as it is', () => {
    expect(monthlyCost(paid('screenlimit_premium:monthly'), PLAN_AMOUNTS, NOW, NOW)).toEqual({ perMonth: 6.99, plan: 'monthly' });
  });

  it('spreads a lifetime purchase over the months since it was bought', () => {
    expect(monthlyCost(paid('screenlimit_lifetime', 'lifetime', NOW - 5 * DAY), PLAN_AMOUNTS, NOW, NOW).perMonth).toBeCloseTo(89.99);
    expect(monthlyCost(paid('screenlimit_lifetime', 'lifetime', NOW - 95 * DAY), PLAN_AMOUNTS, NOW, NOW).perMonth).toBeCloseTo(89.99 / 4);
    // An entitlement saved before the purchase date was kept: count from the start.
    expect(monthlyCost(paid('screenlimit_lifetime', 'lifetime', null), PLAN_AMOUNTS, NOW, NOW - 40 * DAY).perMonth).toBeCloseTo(89.99 / 2);
  });

  it('costs nothing for free and during the free trial', () => {
    expect(monthlyCost({ active: false, kind: 'free', productId: null }, PLAN_AMOUNTS, NOW, NOW)).toEqual({ perMonth: 0, plan: 'free' });
    expect(monthlyCost({ active: true, kind: 'trial', productId: 'screenlimit_premium:yearly' }, PLAN_AMOUNTS, NOW, NOW)).toEqual({ perMonth: 0, plan: 'trial' });
    // An expired subscription is free again.
    expect(monthlyCost({ ...paid('screenlimit_premium:yearly'), active: false }, PLAN_AMOUNTS, NOW, NOW).perMonth).toBe(0);
  });
});

describe('valueSummary', () => {
  const yearly = { perMonth: 39.99 / 12, plan: 'yearly' as const };
  // 30 days, 62.4 minutes back each = 31 h 12 m.
  const month = Array.from({ length: 30 }, () => 62.4);

  it('gives the design example: 31 h back for €3.33, at €15 an hour', () => {
    const v = valueSummary(month, yearly, 15);
    expect(v.minutesBack).toBeCloseTo(1872);
    expect(v.cost).toBeCloseTo(3.3325);
    expect(v.perHour).toBeCloseTo(0.1068, 3);
    expect(v.valueBack).toBeCloseTo(468);
    expect(Math.round(v.multiple!)).toBe(140);
    expect(v.breakEvenDay).toBe(1);
    expect(Math.round(v.costInMinutes)).toBe(13);
  });

  it('charges only the days measured', () => {
    const v = valueSummary([60, 60, 60], yearly, 15);
    expect(v.cost).toBeCloseTo((39.99 / 12) * (3 / 30));
  });

  it('never counts a day over the "before" as negative time', () => {
    expect(valueSummary([-30, 60], yearly, 15).minutesBack).toBe(60);
  });

  it('finds the day it tipped, or none yet', () => {
    const slow = valueSummary([1, 1, 1, 30], { perMonth: 6.99, plan: 'monthly' }, 10);
    // cost for 4 days = 0.932; needs 5.6 minutes at €10/h: day 4.
    expect(slow.breakEvenDay).toBe(4);
    expect(valueSummary([0, 0], yearly, 15).breakEvenDay).toBeNull();
    expect(valueSummary([0, 0], yearly, 15).perHour).toBeNull();
  });

  it('when it cost nothing, there is no multiple and it was worth it from day 0', () => {
    const v = valueSummary(month, { perMonth: 0, plan: 'free' }, 15);
    expect(v.multiple).toBeNull();
    expect(v.breakEvenDay).toBe(0);
    expect(v.perHour).toBe(0);
  });
});

describe('waysToSee', () => {
  it('rounds every comparison down', () => {
    expect(waysToSee(1872)).toEqual({ films: 20, nights: 3, books: 4 });
    expect(waysToSee(89)).toEqual({ films: 0, nights: 0, books: 0 });
    expect(waysToSee(-5)).toEqual({ films: 0, nights: 0, books: 0 });
  });
});
