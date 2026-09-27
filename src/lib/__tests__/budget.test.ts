import {
  budgetOptions,
  budgetOverrun,
  budgetProgress,
  budgetRemaining,
  budgetStatus,
  strictBudget,
  suggestedBudget,
} from '../budget';

describe('budgetStatus', () => {
  it('warns at 80 % and is over at 100 %', () => {
    expect(budgetStatus(60, 120)).toBe('under');
    expect(budgetStatus(95, 120)).toBe('under');
    expect(budgetStatus(96, 120)).toBe('warning');
    expect(budgetStatus(119, 120)).toBe('warning');
    expect(budgetStatus(120, 120)).toBe('over');
    expect(budgetStatus(200, 120)).toBe('over');
  });

  it('treats "measure a week first" as no budget at all', () => {
    expect(budgetStatus(500, 0)).toBe('under');
    expect(budgetProgress(500, 0)).toBe(0);
    expect(budgetOverrun(500, 0)).toBe(0);
  });
});

describe('budget arithmetic', () => {
  it('clamps the ring at a full circle', () => {
    expect(budgetProgress(60, 120)).toBe(0.5);
    expect(budgetProgress(240, 120)).toBe(1);
  });

  it('never reports negative time left', () => {
    expect(budgetRemaining(40, 120)).toBe(80);
    expect(budgetRemaining(300, 120)).toBe(0);
  });

  it('measures the overrun the hard block uses', () => {
    expect(budgetOverrun(120, 120)).toBe(0);
    expect(budgetOverrun(180, 120)).toBe(60);
  });
});

describe('budget suggestion', () => {
  it('is about 20 % below the current average, rounded to a half hour', () => {
    // 267 min/day → 213.6 → floor to the half hour below = 210.
    expect(suggestedBudget(267)).toBe(210);
    expect(suggestedBudget(180)).toBe(120);
  });

  it('never suggests less than 30 minutes', () => {
    expect(suggestedBudget(10)).toBe(30);
    expect(suggestedBudget(0)).toBe(30);
  });

  it('offers three chips around the suggestion, all at least 30 min', () => {
    expect(budgetOptions(267)).toEqual([180, 210, 240]);
    expect(budgetOptions(0)).toEqual([30, 60]);
    budgetOptions(45).forEach((m) => expect(m).toBeGreaterThanOrEqual(30));
  });
});

describe('strictBudget (audit probes)', () => {
  it('holds a strict rule to the lower of the morning budget and the current one', () => {
    expect(strictBudget(120, 180)).toBe(120); // raised today: counts tomorrow
    expect(strictBudget(120, 60)).toBe(60); // lowered: at once
    expect(strictBudget(120, 0)).toBe(120); // removed today: still 120 today
    expect(strictBudget(0, 90)).toBe(90); // first budget ever: at once
    expect(strictBudget(0, 0)).toBe(0);
  });
});
