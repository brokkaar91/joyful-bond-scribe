import { AGE_RANGES, formatYears, wakingDaysPerYear, yearsAtPace, yearsLost, yearsWonBack } from '../years';

describe('years projection', () => {
  it('follows daily_hours × (80 − age) ÷ 16', () => {
    // The design's own example: 4h27m a day at age 24 → 15.3 years.
    expect(yearsLost(4.45, 24)).toBeCloseTo((4.45 * 56) / 16, 6);
    expect(formatYears(yearsLost(4.45, 24))).toBe('15.6');
  });

  it('is zero once there is no phone time', () => {
    expect(yearsLost(0, 24)).toBe(0);
    expect(yearsLost(-1, 24)).toBe(0);
  });

  it('never projects backwards past age 80', () => {
    expect(yearsLost(4, 80)).toBe(0);
    expect(yearsLost(4, 95)).toBe(0);
  });

  it('scales linearly with the daily hours', () => {
    expect(yearsLost(2, 24)).toBeCloseTo(2 * yearsLost(1, 24), 6);
  });

  it('gives younger users a bigger number', () => {
    expect(yearsLost(3, 20)).toBeGreaterThan(yearsLost(3, 33));
  });

  it('wins back exactly what it loses', () => {
    expect(yearsWonBack(1, 24)).toBeCloseTo(yearsLost(1, 24), 10);
    // −1 hour a day at 24 is 3.5 years back.
    expect(formatYears(yearsWonBack(1, 24))).toBe('3.5');
  });

  it('covers the O4b age chips', () => {
    expect(AGE_RANGES.map((a) => a.label)).toEqual(['13–17', '18–21', '22–25', '26–29', '30+']);
    AGE_RANGES.forEach((r) => expect(yearsLost(4, r.age)).toBeGreaterThan(0));
  });
});

describe('yearsAtPace', () => {
  it('says nothing about years after two or three days', () => {
    expect(yearsAtPace(60, 24, 2)).toBeNull();
    expect(yearsAtPace(60, 24, 3)).toBeNull();
    expect(yearsAtPace(60, 24, 4)).toBeCloseTo(3.5, 5);
  });

  it('says nothing when no time came back', () => {
    expect(yearsAtPace(0, 24, 7)).toBeNull();
    expect(yearsAtPace(-10, 24, 7)).toBeNull();
  });
});

describe('wakingDaysPerYear', () => {
  it('turns a daily average into waking days a year', () => {
    // 3.2 h a day × 365 ÷ 16 waking hours = 73 days.
    expect(wakingDaysPerYear(192)).toBe(73);
    expect(wakingDaysPerYear(0)).toBe(0);
  });
});
