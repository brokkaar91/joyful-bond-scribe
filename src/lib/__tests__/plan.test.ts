import { setLanguage } from '@/i18n';

import { nextWindow } from '../deepPause';
import { doneForToday } from '../doneForToday';
import { ALL_DAYS, NOTHING_CLOSED, WEEKDAYS, WEEKEND, appsWord, closes, closesNext, comingUp, daysWord, freshIdea, isEvening, isPlanOn, planIdeas, planProblem, quietOf, type Closings, type Plan } from '../plan';

/** The week of Monday 11 January 2027. */
const at = (day: number, h: number, m = 0) => new Date(2027, 0, 10 + day, h, m);
const MON = 1, TUE = 2, FRI = 5, SAT = 6, SUN = 7;
const plan = (over: Partial<Plan> = {}): Plan => ({ id: 'p', label: 'Study', days: WEEKDAYS, fromHour: 9, toHour: 12, packages: ['*'], unbreakable: false, enabled: true, ...over });
const closed = (over: Partial<Closings>): Closings => ({ ...NOTHING_CLOSED, ...over });
const session = (over: object = {}) => ({ id: 's', label: 'Quiet time', startedAt: at(MON, 10).getTime(), endsAt: at(MON, 11).getTime(), packages: ['ig', 'tt'], unbreakable: false, ...over });

describe('a set time', () => {
  it('runs on its days between its hours, and only while it is on', () => {
    expect([at(MON, 8, 59), at(MON, 9), at(MON, 11, 59), at(MON, 12), at(SAT, 10)].map((t) => isPlanOn(plan(), {}, t))).toEqual([false, true, true, false, false]);
    expect(isPlanOn(plan({ enabled: false }), {}, at(MON, 10))).toBe(false);
  });

  it('through the night belongs to the day it starts on', () => {
    const friday = plan({ days: [5], fromHour: 22.5, toHour: 7 });
    expect(isPlanOn(friday, {}, at(SAT, 6, 59))).toBe(true);
    expect(isPlanOn(friday, {}, at(FRI, 6, 59))).toBe(false);
    expect(nextWindow(friday, at(SAT, 3))).toMatchObject({ start: at(FRI, 22, 30), end: at(SAT, 7), active: true });
  });

  it('closes every app, or the ones it names', () => {
    expect(closes(plan(), 'chosen-later')).toBe(true);
    expect(closes(plan({ packages: ['ig'] }), 'ig')).toBe(true);
    expect(closes(plan({ packages: ['ig'] }), 'tt')).toBe(false);
  });

  it('ended early leaves the apps alone until its end, and is there again next time', () => {
    const skips = { p: at(MON, 12).getTime() };
    expect(isPlanOn(plan(), skips, at(MON, 11))).toBe(false);
    expect(isPlanOn(plan(), skips, at(TUE, 9))).toBe(true);
    // So a turn is not cut short by it, only by the next one.
    expect(closesNext('ig', closed({ plans: [plan()], skips }), at(MON, 11))).toBe(at(TUE, 9).getTime());
  });

  it('knows when it closes an app next', () => {
    const plans = [plan({ id: 'a', packages: ['tt'], fromHour: 8 }), plan({ id: 'b' }), plan({ id: 'c', enabled: false, fromHour: 7 })];
    expect(closesNext('ig', closed({ plans }), at(SUN, 20))).toBe(at(SUN + 1, 9).getTime());
    expect(closesNext('tt', closed({ plans }), at(SUN, 20))).toBe(at(SUN + 1, 8).getTime());
    expect(closesNext('ig', closed({ plans: [plan({ days: [] })] }), at(MON, 8))).toBeNull();
  });
});

describe('what keeps an app closed for a while', () => {
  it('is "Quiet time" or a set time, and never "Done for today"', () => {
    expect(quietOf('ig', closed({ sessions: [session()] }), at(MON, 10, 30))).toEqual({ until: at(MON, 11).getTime(), strict: false, plan: null });
    expect(quietOf('ig', closed({ plans: [plan()] }), at(MON, 10, 30))).toEqual({ until: at(MON, 12).getTime(), strict: false, plan: plan() });
    expect(quietOf('ig', closed({ sessions: [doneForToday('ig', 'Done', at(MON, 10))] }), at(MON, 10, 30))).toBeNull();
    expect(quietOf('ig', closed({ sessions: [session()] }), at(MON, 11))).toBeNull();
  });

  it('with two at a time: the last to end says until when, and one lock locks both', () => {
    const both = closed({ sessions: [session({ unbreakable: true })], plans: [plan()] });
    expect(quietOf('ig', both, at(MON, 10, 30))).toMatchObject({ until: at(MON, 12).getTime(), strict: true, plan: { id: 'p' } });
    expect(quietOf('ig', both, at(MON, 11, 30))).toMatchObject({ strict: false });
  });
});

describe('the words of a set time', () => {
  afterEach(() => setLanguage('en'));

  it('names the days as a person would', () => {
    expect([ALL_DAYS, WEEKDAYS, WEEKEND, [0], [5, 1, 3]].map(daysWord)).toEqual(['every day', 'on weekdays', 'on the weekend', 'on Sunday', 'on Mon, Wed and Fri']);
    setLanguage('nl');
    expect([ALL_DAYS, WEEKDAYS, WEEKEND, [0], [5, 1, 3]].map(daysWord)).toEqual(['elke dag', 'op werkdagen', 'in het weekend', 'op zondag', 'op ma, wo en vr']);
  });

  it('names one or two apps, and counts more', () => {
    const labels = { ig: 'Instagram', tt: 'TikTok', yt: 'YouTube' };
    expect(appsWord(plan(), labels)).toBe('all my apps');
    // Someone with one app, as on the free version: its name says more.
    expect(appsWord(plan(), { ig: 'Instagram' })).toBe('Instagram');
    expect(appsWord(plan({ packages: ['ig'] }), labels)).toBe('Instagram');
    expect(appsWord(plan({ packages: ['ig', 'tt'] }), labels)).toBe('Instagram and TikTok');
    expect(appsWord(plan({ packages: ['ig', 'tt', 'yt'] }), labels)).toBe('3 apps');
    // An app that rests on the free version is not closed, so it is not named.
    expect(appsWord(plan({ packages: ['ig', 'game'] }), labels)).toBe('Instagram');
  });

  it('says what comes next', () => {
    expect(comingUp([plan()], at(MON, 8))?.when).toBe('today at 09:00');
    expect(comingUp([plan()], at(MON, 13))?.when).toBe('tomorrow at 09:00');
    expect(comingUp([plan()], at(FRI, 13))?.when).toBe('Monday at 09:00');
    expect(comingUp([plan({ enabled: false })], at(MON, 8))).toBeNull();
    // The one that runs now has its own card; this is about the one after it.
    expect(comingUp([plan(), plan({ id: 'q', label: 'Dinner', fromHour: 18, toHour: 19 })], at(MON, 10))).toMatchObject({ plan: { label: 'Dinner' }, when: 'today at 18:00' });
  });

  it('says what is still missing', () => {
    expect(planProblem(plan())).toBeNull();
    expect(planProblem(plan({ toHour: 9 }))).toMatch(/same time/);
    expect(planProblem(plan({ days: [] }))).toMatch(/one day/);
    expect(planProblem(plan({ packages: [] }))).toMatch(/one app/);
    for (const idea of planIdeas()) expect(planProblem({ ...plan(), ...idea })).toBeNull();
  });
});

it('knows an evening block of before from any other', () => {
  const block = (fromHour: number, toHour: number) => isEvening({ fromHour, toHour });
  expect([block(22.5, 7), block(23, 7), block(0, 6), block(21, 7)]).toEqual([true, true, true, true]);
  expect([block(9, 17), block(18, 20), block(7, 9), block(20, 22)]).toEqual([false, false, false, false]);
});

describe('a new set time', () => {
  it('starts with an idea that is not there yet', () => {
    expect(freshIdea([]).label).toBe('Study');
    expect(freshIdea([{ label: 'Study' }, { label: 'Dinner' }]).label).toBe('Exams');
    expect(freshIdea(planIdeas()).label).toBe('Study');
  });
});
