import { pathState, phaseAdjustments, PHASE_ORDER } from '../path';

describe('pathState', () => {
  it('keeps everyone in Start for the first two weeks', () => {
    const s = pathState({ daysSinceStart: 3, letGoRate: 0.9, pausesLastWeek: 40 });
    expect(s.phase).toBe('learn');
    expect(s.progress).toBeCloseTo(3 / 14, 5);
    expect(s.nextPhase).toBe('practice');
  });

  it('moves to Practice once the learn phase is over', () => {
    const s = pathState({ daysSinceStart: 20, letGoRate: 0.3, pausesLastWeek: 30 });
    expect(s.phase).toBe('practice');
    expect(s.relapse).toBe(false);
  });

  it('lightens the pause for someone who lets go half the time', () => {
    const s = pathState({ daysSinceStart: 40, letGoRate: 0.55, pausesLastWeek: 20 });
    expect(s.phase).toBe('lighter');
    expect(s.nextPhase).toBe('checkin');
  });

  it('frees someone who barely pauses any more', () => {
    const s = pathState({ daysSinceStart: 90, letGoRate: 0.7, pausesLastWeek: 2 });
    expect(s.phase).toBe('checkin');
    expect(s.progress).toBe(1);
    expect(s.nextPhase).toBeNull();
  });

  it('brings support back when someone slips', () => {
    const s = pathState({ daysSinceStart: 60, letGoRate: 0.1, pausesLastWeek: 25 }, 'lighter');
    expect(s.phase).toBe('practice');
    expect(s.relapse).toBe(true);
  });

  it('does not call it a relapse for someone who was never ahead', () => {
    const s = pathState({ daysSinceStart: 60, letGoRate: 0.1, pausesLastWeek: 25 }, 'practice');
    expect(s.relapse).toBe(false);
  });

  it('does not call it a relapse when the app is simply not being used', () => {
    const s = pathState({ daysSinceStart: 60, letGoRate: 0, pausesLastWeek: 0 }, 'checkin');
    expect(s.relapse).toBe(false);
  });

  it('always reports a progress value between 0 and 1', () => {
    for (const rate of [0, 0.2, 0.35, 0.5, 0.8, 1]) {
      for (const days of [1, 14, 30, 100]) {
        const s = pathState({ daysSinceStart: days, letGoRate: rate, pausesLastWeek: 10 });
        expect(s.progress).toBeGreaterThanOrEqual(0);
        expect(s.progress).toBeLessThanOrEqual(1);
      }
    }
  });
});

describe('phaseAdjustments', () => {
  it('shortens the pause only once the user is on their own', () => {
    expect(phaseAdjustments('learn').loopsDelta).toBe(0);
    expect(phaseAdjustments('practice').loopsDelta).toBe(0);
    expect(phaseAdjustments('lighter').loopsDelta).toBe(-1);
  });

  it('drops to a weekly check-in at the end', () => {
    expect(phaseAdjustments('checkin').weeklyOnly).toBe(true);
    expect(phaseAdjustments('lighter').weeklyOnly).toBe(false);
  });

  it('covers every phase', () => {
    PHASE_ORDER.forEach((p) => expect(phaseAdjustments(p)).toBeDefined());
  });
});
