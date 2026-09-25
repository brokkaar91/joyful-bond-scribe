import { dayKey, startOfDay } from '../day';
import {
  canEmergencyUnlock,
  isRuleActive,
  opensAgainAt,
  rulePackages,
  scheduleRuleChange,
  type HardBlockContext,
  type HardBlockRule,
} from '../hardBlock';

const NOW = new Date(2026, 8, 21, 20, 0);

function rule(over: Partial<HardBlockRule> = {}): HardBlockRule {
  return {
    id: 'r1',
    trigger: 'over-budget-1h',
    packages: ['com.instagram.android'],
    firmness: 'until-rule-ends',
    enabled: true,
    effectiveFrom: NOW.getTime() - 1000,
    ...over,
  };
}

function ctx(over: Partial<HardBlockContext> = {}): HardBlockContext {
  return {
    now: NOW,
    packageName: 'com.instagram.android',
    budgetUsedMin: 120,
    budgetMin: 120,
    deepPauseActive: false,
    cooldownUntil: null,
    ...over,
  };
}

describe('isRuleActive', () => {
  it('needs the rule enabled and the app listed', () => {
    expect(isRuleActive(rule({ enabled: false }), ctx({ budgetUsedMin: 200 }))).toBe(false);
    expect(
      isRuleActive(rule(), ctx({ packageName: 'com.snapchat.android', budgetUsedMin: 200 })),
    ).toBe(false);
  });

  it('fires an hour past the budget, not before', () => {
    expect(isRuleActive(rule(), ctx({ budgetUsedMin: 150 }))).toBe(false);
    expect(isRuleActive(rule(), ctx({ budgetUsedMin: 179 }))).toBe(false);
    expect(isRuleActive(rule(), ctx({ budgetUsedMin: 180 }))).toBe(true);
  });

  it('fires between 23:00 and 07:00 for the night rule', () => {
    const night = rule({ trigger: 'after-23' });
    expect(isRuleActive(night, ctx({ now: new Date(2026, 8, 21, 23, 10) }))).toBe(true);
    expect(isRuleActive(night, ctx({ now: new Date(2026, 8, 22, 2, 0) }))).toBe(true);
    expect(isRuleActive(night, ctx({ now: new Date(2026, 8, 22, 8, 0) }))).toBe(false);
  });

  it('fires during a Deep Pause', () => {
    const dp = rule({ trigger: 'deep-pause' });
    expect(isRuleActive(dp, ctx({ deepPauseActive: true }))).toBe(true);
    expect(isRuleActive(dp, ctx({ deepPauseActive: false }))).toBe(false);
  });

  it('"always" fires whatever the budget says', () => {
    expect(isRuleActive(rule({ trigger: 'always' }), ctx({ budgetUsedMin: 0 }))).toBe(true);
  });

  it('ignores a rule that is not in effect yet', () => {
    const tomorrow = rule({ effectiveFrom: NOW.getTime() + 60_000 });
    expect(isRuleActive(tomorrow, ctx({ budgetUsedMin: 200 }))).toBe(false);
  });
});

describe('scheduleRuleChange', () => {
  it('tightening takes effect immediately', () => {
    const current = rule({ firmness: 'cooldown15' });
    const next = scheduleRuleChange(
      current,
      { ...current, firmness: 'until-rule-ends' },
      NOW,
    );
    expect(next.effectiveFrom).toBe(NOW.getTime());
  });

  it('enabling a rule takes effect immediately', () => {
    const current = rule({ enabled: false });
    const next = scheduleRuleChange(current, { ...current, enabled: true }, NOW);
    expect(next.effectiveFrom).toBe(NOW.getTime());
  });

  it('switching a rule off only takes effect tomorrow', () => {
    const current = rule({ enabled: true });
    const next = scheduleRuleChange(current, { ...current, enabled: false }, NOW);
    const tomorrow = startOfDay(new Date(2026, 8, 22));
    expect(next.effectiveFrom).toBe(tomorrow.getTime());
    expect(dayKey(new Date(next.effectiveFrom))).toBe('2026-09-22');
  });

  it('making a rule softer only takes effect tomorrow', () => {
    const current = rule({ firmness: 'ask-circle' });
    const next = scheduleRuleChange(current, { ...current, firmness: 'cooldown15' }, NOW);
    expect(dayKey(new Date(next.effectiveFrom))).toBe('2026-09-22');
  });

  it('removing an app only takes effect tomorrow', () => {
    const current = rule({ packages: ['a', 'b'] });
    const next = scheduleRuleChange(current, { ...current, packages: ['a'] }, NOW);
    expect(dayKey(new Date(next.effectiveFrom))).toBe('2026-09-22');
  });

  it('adding an app takes effect immediately', () => {
    const current = rule({ packages: ['a'] });
    const next = scheduleRuleChange(current, { ...current, packages: ['a', 'b'] }, NOW);
    expect(next.effectiveFrom).toBe(NOW.getTime());
  });
});

describe('opensAgainAt', () => {
  it('an over-budget block lifts at the next midnight', () => {
    expect(dayKey(opensAgainAt(rule(), NOW))).toBe('2026-09-22');
    expect(opensAgainAt(rule(), NOW).getHours()).toBe(0);
  });

  it('a night block lifts at 07:00', () => {
    const night = rule({ trigger: 'after-23' });
    const at = opensAgainAt(night, new Date(2026, 8, 21, 23, 30));
    expect(at.getHours()).toBe(7);
    expect(dayKey(at)).toBe('2026-09-22');
  });

  it('a night block seen before 07:00 lifts the same morning', () => {
    const night = rule({ trigger: 'after-23' });
    const at = opensAgainAt(night, new Date(2026, 8, 22, 2, 0));
    expect(dayKey(at)).toBe('2026-09-22');
    expect(at.getHours()).toBe(7);
  });
});

describe('emergency unlock', () => {
  it('is available once a day', () => {
    expect(canEmergencyUnlock(0)).toBe(true);
    expect(canEmergencyUnlock(1)).toBe(false);
  });
});

describe('rulePackages', () => {
  it('watches every app a switched-on rule covers, and none of a switched-off one', () => {
    const on = rule({ packages: ['com.instagram.android', 'com.zhiliaoapp.musically'] });
    const off = rule({ id: 'r2', enabled: false, packages: ['com.reddit.frontpage'] });
    expect([...rulePackages([on, off])].sort()).toEqual(['com.instagram.android', 'com.zhiliaoapp.musically']);
  });
});
