import { dayKey, startOfDay } from '../day';
import {
  COOLDOWN_READY_MIN,
  EMERGENCY_PER_WEEK,
  emergenciesLeft,
  nextEmergencyAt,
  recentEmergencies,
  cooldownMinutes,
  cooldownPhase,
  isRuleActive,
  opensAgainAt,
  rulePackages,
  ruleInForce,
  scheduleRuleChange,
  startCooldown,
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

  it('keeps a loosened version holding until midnight, then lets it go', () => {
    const loosened = scheduleRuleChange(rule(), { ...rule(), enabled: false }, NOW);
    expect(isRuleActive(loosened, ctx({ budgetUsedMin: 200 }))).toBe(true);
    const tomorrow = new Date(2026, 8, 22, 9, 0);
    expect(isRuleActive(loosened, ctx({ now: tomorrow, budgetUsedMin: 200 }))).toBe(false);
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
    expect(dayKey(opensAgainAt(rule(), NOW)!)).toBe('2026-09-22');
    expect(opensAgainAt(rule(), NOW)!.getHours()).toBe(0);
  });

  it('a night block lifts at 07:00', () => {
    const night = rule({ trigger: 'after-23' });
    const at = opensAgainAt(night, new Date(2026, 8, 21, 23, 30))!;
    expect(at.getHours()).toBe(7);
    expect(dayKey(at)).toBe('2026-09-22');
  });

  it('a night block seen before 07:00 lifts the same morning', () => {
    const night = rule({ trigger: 'after-23' });
    const at = opensAgainAt(night, new Date(2026, 8, 22, 2, 0))!;
    expect(dayKey(at)).toBe('2026-09-22');
    expect(at.getHours()).toBe(7);
  });
});

describe('the cooldown out of a strict block', () => {
  const T = new Date(2026, 8, 28, 14, 0).getTime();
  const MIN = 60_000;

  it('waits longer with every early open today, and never locks anyone in', () => {
    expect([0, 1, 2, 3, 9].map(cooldownMinutes)).toEqual([15, 30, 60, 60, 60]);
  });

  it('counts down, then lets the app open', () => {
    const c = startCooldown(0, T);
    expect(c.readyAt - c.startedAt).toBe(15 * MIN);
    const mid = cooldownPhase(c, T + 5 * MIN);
    expect(mid.kind).toBe('waiting');
    if (mid.kind === 'waiting') {
      expect(mid.leftMs).toBe(10 * MIN);
      expect(mid.progress).toBeCloseTo(1 / 3);
    }
    expect(cooldownPhase(c, T + 15 * MIN).kind).toBe('ready');
  });

  it('cannot be saved up for later', () => {
    const c = startCooldown(1, T);
    expect(cooldownPhase(c, c.readyAt + COOLDOWN_READY_MIN * MIN - 1).kind).toBe('ready');
    expect(cooldownPhase(c, c.readyAt + COOLDOWN_READY_MIN * MIN).kind).toBe('none');
  });

  it('treats no wait, or a clock set back, as not started', () => {
    expect(cooldownPhase(null, T).kind).toBe('none');
    expect(cooldownPhase(startCooldown(0, T), T - MIN).kind).toBe('none');
  });
});

describe('rulePackages', () => {
  it('watches every app a switched-on rule covers, and none of a switched-off one', () => {
    const on = rule({ packages: ['com.instagram.android', 'com.zhiliaoapp.musically'] });
    const off = rule({ id: 'r2', enabled: false, packages: ['com.reddit.frontpage'] });
    expect([...rulePackages([on, off])].sort()).toEqual(['com.instagram.android', 'com.zhiliaoapp.musically']);
  });
});

describe('loosening a rule (audit probes)', () => {
  const IG = 'com.instagram.android';
  const TT = 'com.zhiliaoapp.musically';
  const midnight = startOfDay(new Date(2026, 8, 22)).getTime();

  it('removing an app keeps that app blocked today, and the rest stays blocked too', () => {
    const current = rule({ trigger: 'always', packages: [IG, TT] });
    const next = scheduleRuleChange(current, { ...current, packages: [IG] }, NOW);
    expect(next.effectiveFrom).toBe(midnight);
    expect(isRuleActive(next, ctx({ packageName: IG }))).toBe(true);
    expect(isRuleActive(next, ctx({ packageName: TT }))).toBe(true);
    const tomorrow = new Date(2026, 8, 22, 10, 0);
    expect(isRuleActive(next, ctx({ now: tomorrow, packageName: IG }))).toBe(true);
    expect(isRuleActive(next, ctx({ now: tomorrow, packageName: TT }))).toBe(false);
  });

  it('swapping one app for another is a loosening: the old app stays blocked, the new one starts now', () => {
    const current = rule({ trigger: 'always', packages: [IG] });
    const next = scheduleRuleChange(current, { ...current, packages: [TT] }, NOW);
    expect(next.effectiveFrom).toBe(midnight);
    expect(isRuleActive(next, ctx({ packageName: IG }))).toBe(true);
    expect(isRuleActive(next, ctx({ packageName: TT }))).toBe(true);
  });

  it('"Always" to a night rule is a loosening', () => {
    const current = rule({ trigger: 'always' });
    const next = scheduleRuleChange(current, { ...current, trigger: 'after-23' }, NOW);
    expect(next.effectiveFrom).toBe(midnight);
    expect(isRuleActive(next, ctx({ budgetUsedMin: 0 }))).toBe(true);
  });

  it('any rule to "Always" is a tightening', () => {
    const current = rule({ trigger: 'after-23' });
    const next = scheduleRuleChange(current, { ...current, trigger: 'always' }, NOW);
    expect(next.effectiveFrom).toBe(NOW.getTime());
    expect(next.previous).toEqual([]);
  });

  it('a shorter night window is a loosening, a longer one is not', () => {
    const current = rule({ trigger: 'after-23', fromHour: 23, toHour: 7 });
    expect(scheduleRuleChange(current, { ...current, fromHour: 0, toHour: 7 }, NOW).effectiveFrom).toBe(midnight);
    expect(scheduleRuleChange(current, { ...current, fromHour: 22, toHour: 8 }, NOW).effectiveFrom).toBe(NOW.getTime());
  });

  it('re-saving after a loosening keeps the stricter version until midnight', () => {
    const current = rule({ trigger: 'always', packages: [IG, TT] });
    const once = scheduleRuleChange(current, { ...current, packages: [IG] }, NOW);
    const later = new Date(NOW.getTime() + 60 * 60_000);
    const twice = scheduleRuleChange(once, { ...once, enabled: false }, later);
    expect(twice.effectiveFrom).toBe(midnight);
    expect(isRuleActive(twice, ctx({ now: later, packageName: TT }))).toBe(true);
    expect(isRuleActive(twice, ctx({ now: later, packageName: IG }))).toBe(true);
  });

  it('switching a rule back on right after switching it off holds at once', () => {
    const off = scheduleRuleChange(rule(), { ...rule(), enabled: false }, NOW);
    const on = scheduleRuleChange(off, { ...off, enabled: true }, NOW);
    expect(on.effectiveFrom).toBe(NOW.getTime());
    expect(on.previous).toEqual([]);
  });

  it('watches the apps of a loosened version until midnight', () => {
    const current = rule({ packages: [IG, TT] });
    const next = scheduleRuleChange(current, { ...current, enabled: false }, NOW);
    expect(rulePackages([next], NOW)).toEqual(new Set([IG, TT]));
    expect(rulePackages([next], new Date(2026, 8, 22, 1, 0))).toEqual(new Set());
  });

  it('a rule switched off today still counts as in force', () => {
    const off = scheduleRuleChange(rule(), { ...rule(), enabled: false }, NOW);
    expect(ruleInForce(off, NOW)).toBe(true);
    expect(ruleInForce(off, new Date(2026, 8, 22, 1, 0))).toBe(false);
  });
});

describe('opensAgainAt (audit probes)', () => {
  it('"Always" has no time it opens again', () => {
    expect(opensAgainAt(rule({ trigger: 'always' }), NOW)).toBeNull();
  });

  it('a loosened version lifts at midnight at the latest', () => {
    const current = rule({ trigger: 'always' });
    const off = scheduleRuleChange(current, { ...current, enabled: false }, NOW);
    expect(opensAgainAt(off, NOW)!.getTime()).toBe(startOfDay(new Date(2026, 8, 22)).getTime());
  });

  it('a custom night window lifts at its own end', () => {
    const night = rule({ trigger: 'after-23', fromHour: 22, toHour: 6 });
    const at = opensAgainAt(night, new Date(2026, 8, 21, 22, 30))!;
    expect(at.getHours()).toBe(6);
  });
});

describe('emergency opens', () => {
  const DAY = 24 * 60 * 60_000;
  const now = Date.UTC(2026, 9, 3, 12);

  it('allows a few a week', () => {
    expect(emergenciesLeft([], now)).toBe(EMERGENCY_PER_WEEK);
    expect(emergenciesLeft([now - DAY], now)).toBe(EMERGENCY_PER_WEEK - 1);
    expect(emergenciesLeft([now - DAY, now - 2 * DAY, now - 3 * DAY, now - 4 * DAY], now)).toBe(0);
  });

  it('forgets opens older than 7 days and ignores ones in the future', () => {
    expect(recentEmergencies([now - 8 * DAY, now - DAY, now + DAY], now)).toEqual([now - DAY]);
    expect(emergenciesLeft([now - 7 * DAY], now)).toBe(EMERGENCY_PER_WEEK);
  });

  it('says when the next one comes back', () => {
    expect(nextEmergencyAt([now - DAY], now)).toBeNull();
    const used = [now - DAY, now - 3 * DAY, now - 2 * DAY];
    expect(nextEmergencyAt(used, now)).toBe(now - 3 * DAY + 7 * DAY);
  });
});
