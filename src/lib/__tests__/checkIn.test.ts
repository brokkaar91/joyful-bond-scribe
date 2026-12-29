import { NO_ANSWERS, answered, questionDay, weekQuestion, type Answers } from '../checkIn';
import { FIRST_DEAL, NOTHING_YET, type Deal, type DealLog, type DealRecord, type SavedDeal } from '../deal';
import type { Pact } from '../month';
import type { DayUsage } from '../usage';

/** The seventeenth of January 2027 is a Sunday; the week before it runs from the tenth. */
const SUNDAY = new Date(2027, 0, 17, 11);
const WEEK = Array.from({ length: 7 }, (_, i) => `2027-01-${10 + i}`);
/** Sixty minutes a day, two apps together. */
const deal: Deal = FIRST_DEAL;
const pact = (d: Deal = deal, over: Partial<SavedDeal> = {}): Pact => ({ saved: { deal: d, started: '2027-01-01', changedAt: 0, ...over }, apps: { ig: '2027-01-01', tt: '2027-01-01' } });
const usage: DayUsage[] = WEEK.map((key) => ({ key, perPackage: {}, total: 200 }));
/** Day by day: how many minutes together, most of them in the first app, and on which of those days it was hard. */
const week = (minutes: number[], hard: number[] = [], more: Partial<DealRecord> = { emergency: true }): DealLog =>
  Object.fromEntries(
    WEEK.map((d, i): [string, Record<string, DealRecord>] => {
      const all = minutes[i]!;
      const record = (min: number) => ({ ...NOTHING_YET, spent: min * 60_000, day: 60 });
      return [d, { ig: { ...record(all - Math.floor(all / 3)), ...(hard.includes(i) ? more : {}) }, tt: record(Math.floor(all / 3)) }];
    }),
  );
const ask = (p: Pact | null, log: DealLog, answers: Answers = NO_ANSWERS, now = SUNDAY) => weekQuestion({ pact: p, log, usage, answers, now });

describe('the question of Sunday', () => {
  it('comes on Sunday, and on Monday for who was away', () => {
    expect(questionDay(SUNDAY)).toBe('2027-01-17');
    expect(questionDay(new Date(2027, 0, 18, 9))).toBe('2027-01-17');
    // A day starts at six: in the night after Sunday it is still Sunday.
    expect(questionDay(new Date(2027, 0, 18, 1))).toBe('2027-01-17');
    expect(questionDay(new Date(2027, 0, 17, 3))).toBeNull();
    for (const d of [19, 20, 21, 22, 23]) expect(questionDay(new Date(2027, 0, d, 12))).toBeNull();
  });

  it('proposes a little less when that was enough on all but one day', () => {
    // 28 minutes on the second-hardest day, both apps together: about 30, and then the first step with a little room above it.
    expect(ask(pact(), week([22, 19, 28, 60, 25, 0, 24]))).toMatchObject({ kind: 'less', enough: 30, day: 40 });
    // Never below ten minutes.
    expect(ask(pact({ ...deal, day: 10 }), week([0, 0, 0, 0, 0, 0, 0]))).toMatchObject({ kind: 'fits' });
    expect(ask(pact(), week([0, 0, 0, 0, 0, 0, 0]))).toMatchObject({ kind: 'less', enough: 0, day: 10 });
  });

  it('proposes a little more after a hard week, before anything else', () => {
    const q = ask(pact(), week([60, 60, 60, 60, 60, 60, 60], [0, 2, 5]));
    expect(q).toMatchObject({ kind: 'more', hard: 3, lock: false });
    expect((q as { day: number }).day).toBeGreaterThan(60);
  });

  it('or "used up is used up", when it was the extra minutes', () => {
    const log = week([65, 60, 70, 60, 65, 60, 60], [0, 2, 4], { extras: 1, extra: 5 * 60_000 });
    expect(ask(pact(), log)).toMatchObject({ kind: 'more', hard: 3, lock: true });
    expect(ask(pact({ ...deal, lock: true }), log)).toMatchObject({ kind: 'more', lock: false });
  });

  it('says it fits otherwise', () => {
    expect(ask(pact(), week([60, 58, 45, 60, 57, 24, 60], [1]))).toMatchObject({ kind: 'fits' });
    expect(ask(pact(), week([60, 58, 45, 60, 57, 24, 60]))).toMatchObject({ kind: 'fits' });
  });

  it('asks nothing in the first days, after a change, or without a number of minutes', () => {
    const log = week([15, 9, 14, 18, 12, 0, 16]);
    expect(ask(pact(deal, { started: '2027-01-12' }), log)).toBeNull();
    expect(ask(pact(deal, { changedAt: new Date(2027, 0, 15, 12).getTime() }), log)).toBeNull();
    expect(ask(pact(deal, { next: { deal, day: '2027-01-18' } }), log)).toBeNull();
    expect(ask(pact({ ...deal, day: null }), log)).toBeNull();
    expect(ask(null, log)).toBeNull();
  });

  it('is asked once a Sunday, and does not come back with what they said no to', () => {
    const log = week([15, 9, 14, 18, 12, 0, 16]);
    const q = ask(pact(), log)!;
    const no = answered(NO_ANSWERS, q, '2027-01-17', false);
    expect(ask(pact(), log, no)).toBeNull();
    // Three weeks later it is about something else; after four it may be asked again.
    const later = (sunday: Date) => {
      const shifted = Object.fromEntries(Object.entries(log).map(([d, v]) => [new Date(new Date(`${d}T12:00:00`).getTime() + (sunday.getTime() - SUNDAY.getTime())).toISOString().slice(0, 10), v]));
      return weekQuestion({ pact: pact(), log: shifted, usage: [], answers: no, now: sunday })?.kind;
    };
    expect(later(new Date(2027, 1, 7, 11))).toBe('fits');
    expect(later(new Date(2027, 1, 14, 11))).toBe('less');
  });
});
