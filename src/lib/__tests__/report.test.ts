import { initialArms, type LabArm } from '../lab';
import { buildWeeklyReport, shareableSummary, type WeeklyReportInput } from '../report';

function input(over: Partial<WeeklyReportInput> = {}): WeeklyReportInput {
  return {
    weekStart: '2026-09-21',
    dailyMinutes: [240, 230, 220, 250, 210, 260, 200],
    previousWeekDailyMinutes: [270, 260, 280, 265, 250, 290, 255],
    perPackage: { 'com.instagram.android': 364, 'com.zhiliaoapp.musically': 287 },
    previousPerPackage: { 'com.instagram.android': 455, 'com.zhiliaoapp.musically': 337 },
    budgetMin: 240,
    pauses: { total: 142, letGo: 51 },
    previousPauses: { total: 173, letGo: 50 },
    needs: { tired: 38, bored: 27, avoiding: 18, connection: 11 },
    aiMoments: { total: 23, thoughtFirst: 9, solvedAlone: 5 },
    labArms: initialArms(),
    age: 24,
    firstWeekDailyAverage: 267,
    ...over,
  };
}

describe('buildWeeklyReport', () => {
  it('produces every section plus the headline and the suggestion', () => {
    // The design numbers ten sections; the first is the headline and the last is
    // the suggestion, both of which live outside `sections` here.
    const r = buildWeeklyReport(input());
    expect(r.sections).toHaveLength(9);
    expect(r.headline.length).toBeGreaterThan(0);
    expect(r.suggestion.length).toBeGreaterThan(0);
    expect(r.weekStart).toBe('2026-09-21');
  });

  it('reports the daily average and the change', () => {
    const r = buildWeeklyReport(input());
    const screen = r.sections.find((s) => s.id === 'screen-time')!;
    expect(screen.headline).toBe('230 min a day');
    expect(screen.detail).toContain('%');
    expect(screen.insufficientData).toBe(false);
  });

  it('names the top app by its label, not its package', () => {
    const apps = (over: Partial<WeeklyReportInput>) =>
      buildWeeklyReport(input(over)).sections.find((s) => s.id === 'apps')!.headline;
    expect(apps({ labels: { 'com.instagram.android': 'Instagram' } })).toBe('Instagram · 52 min/day');
    // Without a label the package is still better than nothing.
    expect(apps({})).toBe('com.instagram.android · 52 min/day');
  });

  it('calls a quieter week what it is', () => {
    expect(buildWeeklyReport(input()).headline).toBe('Your calmest week so far.');
  });

  it('does not pretend a thin week is a week', () => {
    const r = buildWeeklyReport(
      input({ dailyMinutes: [200, 0, 0, 0, 0, 0, 0], previousWeekDailyMinutes: [] }),
    );
    expect(r.headline).toBe('Too early to call.');
    expect(r.daysWithData).toBe(1);
    expect(r.sections.find((s) => s.id === 'screen-time')!.insufficientData).toBe(true);
  });

  it('says so when there is no week to compare against', () => {
    const r = buildWeeklyReport(input({ previousWeekDailyMinutes: [] }));
    expect(r.headline).toBe('Your first full week.');
    expect(r.sections.find((s) => s.id === 'screen-time')!.detail).toContain('No week to compare');
  });

  it('counts only days with data when checking the budget', () => {
    const r = buildWeeklyReport(
      input({ dailyMinutes: [200, 300, 230, 0, 0, 0, 0], budgetMin: 240 }),
    );
    const budget = r.sections.find((s) => s.id === 'budget')!;
    expect(budget.headline).toBe('2 of 3 days under');
  });

  it('counts a day with no use of the chosen apps as a kept day, not a missing one', () => {
    const r = buildWeeklyReport(
      input({
        dailyMinutes: [0, 300, 200, 0, 0, 0, 0],
        phoneUsed: [true, true, true, false, false, false, false],
        budgetMin: 240,
      }),
    );
    // Three measured days; the 0-minute day is the best of them.
    expect(r.sections.find((s) => s.id === 'budget')!.headline).toBe('2 of 3 days under');
    expect(r.sections.find((s) => s.id === 'screen-time')!.headline).toBe('167 min a day');
  });

  it('has nothing to say about a budget nobody set', () => {
    const r = buildWeeklyReport(input({ budgetMin: 0 }));
    expect(r.sections.find((s) => s.id === 'budget')!.insufficientData).toBe(true);
  });

  it('will not call a handful of answers a pattern', () => {
    const r = buildWeeklyReport(input({ needs: { tired: 2, bored: 1 } }));
    expect(r.sections.find((s) => s.id === 'needs')!.insufficientData).toBe(true);
  });

  it('reports the top need once there is enough of it', () => {
    const needs = r_needs();
    expect(needs.headline).toContain('Tired');
    expect(needs.insufficientData).toBeUndefined();
  });

  it('waits for the lab before naming a winner', () => {
    // Fresh priors mean no arm has been tried yet.
    expect(buildWeeklyReport(input()).sections.find((s) => s.id === 'lab')!.insufficientData).toBe(
      true,
    );
  });

  it('names the winning arm once two arms have real evidence', () => {
    const arms: LabArm[] = [
      { id: 'breathing8', alpha: 10, beta: 30 },
      { id: 'dark8', alpha: 25, beta: 15 },
      { id: 'double8', alpha: 1, beta: 1 },
      { id: 'needFirst', alpha: 1, beta: 1 },
      { id: 'factFirst', alpha: 1, beta: 1 },
    ];
    const lab = buildWeeklyReport(input({ labArms: arms })).sections.find((s) => s.id === 'lab')!;
    expect(lab.headline).toContain('The dimmed pause');
    expect(lab.insufficientData).toBeUndefined();
  });

  it('needs a baseline week before claiming time back', () => {
    const r = buildWeeklyReport(input({ firstWeekDailyAverage: 0 }));
    expect(r.sections.find((s) => s.id === 'time-back')!.insufficientData).toBe(true);
  });

  it('never claims negative time back', () => {
    const r = buildWeeklyReport(input({ firstWeekDailyAverage: 100 }));
    const back = r.sections.find((s) => s.id === 'time-back')!;
    expect(back.headline).toBe('0 min this week');
    expect(back.detail).toBe('Level with your first week');
  });

  it('has nothing to say about AI when there were no AI moments', () => {
    const r = buildWeeklyReport(input({ aiMoments: { total: 0, thoughtFirst: 0, solvedAlone: 0 } }));
    expect(r.sections.find((s) => s.id === 'ai')!.insufficientData).toBe(true);
  });

  it('aims the suggestion at the biggest trigger', () => {
    expect(buildWeeklyReport(input()).suggestion).toContain('evening mode');
    expect(buildWeeklyReport(input({ needs: { bored: 40 } })).suggestion).toContain('scheduled block');
    expect(buildWeeklyReport(input({ needs: { connection: 40 } })).suggestion).toContain('first name');
  });

  it('suggests loosening a budget nobody can keep', () => {
    const r = buildWeeklyReport(
      input({ needs: {}, budgetMin: 60, dailyMinutes: [200, 210, 220, 230, 0, 0, 0] }),
    );
    expect(r.suggestion).toContain('tight');
  });
});

describe('shareableSummary', () => {
  it('shares totals only — never apps, needs or answers', () => {
    const summary = shareableSummary(buildWeeklyReport(input()));
    const text = `${summary.headline} ${summary.lines.join(' ')}`.toLowerCase();
    expect(text).not.toContain('instagram');
    expect(text).not.toContain('tiktok');
    expect(text).not.toContain('tired');
    expect(text).not.toContain('com.');
    expect(summary.lines.length).toBeGreaterThan(0);
  });

  it('leaves out sections that have nothing behind them', () => {
    const thin = buildWeeklyReport(
      input({ dailyMinutes: [100, 0, 0, 0, 0, 0, 0], pauses: { total: 0, letGo: 0 } }),
    );
    const summary = shareableSummary(thin);
    expect(summary.lines.some((l) => l.startsWith('Pauses'))).toBe(false);
  });
});

/** Shared setup for the needs assertion above. */
function r_needs() {
  return buildWeeklyReport(input()).sections.find((s) => s.id === 'needs')!;
}

describe('weekly report with missing days (audit probes)', () => {
  it('averages an app and counts time back over the measured days only', () => {
    const r = buildWeeklyReport(
      input({
        dailyMinutes: [60, 60, 60, 60, 0, 0, 0],
        phoneUsed: [true, true, true, true, false, false, false],
        perPackage: { 'com.instagram.android': 240 },
        firstWeekDailyAverage: 90,
      }),
    );
    const apps = r.sections.find((s) => s.id === 'apps')!;
    expect(apps.headline).toContain('60 min/day');
    const back = r.sections.find((s) => s.id === 'time-back')!;
    // 30 min a day under the first week, on 4 measured days.
    expect(back.headline).toBe('120 min this week');
  });
});
