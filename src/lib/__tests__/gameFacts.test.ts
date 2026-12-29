import { factsOf } from '@/game/facts';
import { useDeal } from '@/store/deal';

import { FIRST_DEAL, NOTHING_YET, stopped, stopsOn, type DealLog } from '../deal';

let mockAnswers: { package: string; ts: number; outcome: string }[] = [];
jest.mock('../../db/repositories', () => ({
  answersBetween: async () => mockAnswers,
  sessionsBetween: async () => [],
  getSetting: async (_: string, fallback: unknown) => fallback,
  setSetting: async () => undefined,
}));
jest.mock('../../store/settings', () => ({ useSettings: { getState: () => ({ baseline: null }) } }));

const NOW = new Date(2027, 0, 14, 15);
const DAY = '2027-01-14';
const at = (h: number) => new Date(2027, 0, 14, h).getTime();

describe('walking away, for the game', () => {
  it('counts what was not opened after all, and stopping when the shield came', async () => {
    // Found on a real Android (2026-12-29): "+5" at the second shield, and no shells came.
    mockAnswers = [{ package: 'ig', ts: at(9), outcome: 'opened' }, { package: 'ig', ts: at(11), outcome: 'let-go' }];
    const log: DealLog = { [DAY]: { ig: stopped({ ...NOTHING_YET, spent: 600_000, opens: 1, day: 60 }), tt: { ...NOTHING_YET } } };
    useDeal.setState({ saved: { deal: FIRST_DEAL, started: '2027-01-01', changedAt: 0 }, apps: { ig: '2027-01-01', tt: '2027-01-01' }, log, visit: null });
    const facts = await factsOf(DAY, undefined, NOW);
    expect(facts.walked).toBe(2);
    expect([facts.first, facts.used]).toEqual([9, 10]);
    expect(stopsOn({ ...log, '2027-01-13': { ig: stopped(stopped(NOTHING_YET)) } }, ['2027-01-13', DAY, '2027-01-12'])).toBe(3);
  });
});
