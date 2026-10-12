import { buildWakeRules, encodeWakeRule, wakeRuleActive, type WakeRule } from '../wakeRules';
import type { DeepPauseSchedule } from '../deepPause';
import type { HardBlockRule } from '../hardBlock';

const IG = 'com.instagram.android';
const TT = 'com.zhiliaoapp.musically';
// Wednesday 1 October 2026, local time.
const at = (h: number, m = 0, day = 1) => new Date(2026, 9, day, h, m);

const bedtime: DeepPauseSchedule = {
  id: 's1',
  label: 'Bedtime',
  days: [0, 1, 2, 3, 4, 5, 6],
  fromHour: 22,
  toHour: 7,
  packages: [TT],
  unbreakable: false,
  enabled: true,
};

describe('when ScreenLimit may come forward without its JavaScript', () => {
  it('only for a chosen app whose pause is on, always', () => {
    const rules = buildWakeRules({ pausedOn: [IG], schedules: [], sessions: [], rules: [], now: at(12) });
    expect(rules).toEqual([{ pkg: IG, kind: 'always' }]);
    expect(encodeWakeRule(rules[0]!)).toBe(IG);
  });

  it('a block only inside its hours, also through midnight', () => {
    const [rule] = buildWakeRules({ pausedOn: [], schedules: [bedtime], sessions: [], rules: [], now: at(12) });
    expect(wakeRuleActive(rule!, at(12))).toBe(false);
    expect(wakeRuleActive(rule!, at(22, 30))).toBe(true);
    expect(wakeRuleActive(rule!, at(6, 59, 2))).toBe(true);
    expect(wakeRuleActive(rule!, at(7, 0, 2))).toBe(false);
    expect(encodeWakeRule(rule!)).toBe(`${TT}|w|0,1,2,3,4,5,6|1320|420`);
  });

  it('a night block on weekdays only: Saturday night is not Friday night', () => {
    const weekdays = { ...bedtime, days: [1, 2, 3, 4, 5] };
    const [rule] = buildWakeRules({ pausedOn: [], schedules: [weekdays], sessions: [], rules: [], now: at(12) });
    // 3 Oct 2026 is a Saturday; at 01:00 the window started on Friday.
    expect(wakeRuleActive(rule!, at(1, 0, 3))).toBe(true);
    // 4 Oct 01:00 belongs to Saturday night, which is not a block day.
    expect(wakeRuleActive(rule!, at(1, 0, 4))).toBe(false);
  });

  it('a switched-off block never', () => {
    const rules = buildWakeRules({ pausedOn: [], schedules: [{ ...bedtime, enabled: false }], sessions: [], rules: [], now: at(23) });
    expect(rules).toEqual([]);
  });

  it('a Focus session only while it runs', () => {
    const session = { id: 'f', label: 'Focus', startedAt: at(10).getTime(), endsAt: at(11).getTime(), packages: [IG], unbreakable: false };
    const [rule] = buildWakeRules({ pausedOn: [], schedules: [], sessions: [session], rules: [], now: at(10, 30) });
    expect(wakeRuleActive(rule!, at(10, 30))).toBe(true);
    expect(wakeRuleActive(rule!, at(11, 1))).toBe(false);
    expect(buildWakeRules({ pausedOn: [], schedules: [], sessions: [session], rules: [], now: at(12) })).toEqual([]);
  });

  it('a strict rule: switched off today still holds until midnight, then never', () => {
    const midnight = at(0, 0, 2).getTime();
    const rule: HardBlockRule = {
      id: 'r',
      trigger: 'always',
      packages: [IG],
      firmness: 'cooldown15',
      enabled: false,
      effectiveFrom: midnight,
      previous: [{ trigger: 'always', packages: [IG], firmness: 'cooldown15', enabled: true }],
    };
    const today = buildWakeRules({ pausedOn: [], schedules: [], sessions: [], rules: [rule], now: at(20) });
    expect(today).toHaveLength(1);
    expect(wakeRuleActive(today[0]!, at(20))).toBe(true);
    expect(wakeRuleActive(today[0]!, at(0, 1, 2))).toBe(false);
    expect(buildWakeRules({ pausedOn: [], schedules: [], sessions: [], rules: [rule], now: at(9, 0, 2) })).toEqual([]);
  });

  it('a night rule only at night', () => {
    const rule: HardBlockRule = { id: 'n', trigger: 'after-23', fromHour: 23, toHour: 7, packages: [IG], firmness: 'cooldown15', enabled: true, effectiveFrom: 0 };
    const [r] = buildWakeRules({ pausedOn: [], schedules: [], sessions: [], rules: [rule], now: at(12) }) as WakeRule[];
    expect(wakeRuleActive(r!, at(12))).toBe(false);
    expect(wakeRuleActive(r!, at(23, 30))).toBe(true);
  });
});
