import { composeNudge, DEFAULT_NUDGE_SETTINGS, shouldNudge, type NudgeContext } from '../nudges';

function ctx(over: Partial<NudgeContext> = {}): NudgeContext {
  return {
    now: new Date(2026, 8, 21, 20, 0),
    sessionMinutes: 25,
    budgetUsedRatio: 0.4,
    sentToday: 0,
    lastSentAt: null,
    settings: { ...DEFAULT_NUDGE_SETTINGS },
    ...over,
  };
}

describe('shouldNudge', () => {
  it('nudges once a long session passes the threshold', () => {
    expect(shouldNudge(ctx())).toEqual({ send: true, trigger: 'session' });
  });

  it('stays quiet below the threshold', () => {
    expect(shouldNudge(ctx({ sessionMinutes: 5 }))).toEqual({ send: false, reason: 'no-trigger' });
  });

  it('nudges at 80 % of the budget', () => {
    expect(shouldNudge(ctx({ sessionMinutes: 2, budgetUsedRatio: 0.85 }))).toEqual({
      send: true,
      trigger: 'budget80',
    });
  });

  it('never sends more than the daily maximum', () => {
    expect(shouldNudge(ctx({ sentToday: 3 }))).toEqual({ send: false, reason: 'daily-max' });
  });

  it('respects quiet hours', () => {
    const late = shouldNudge(ctx({ now: new Date(2026, 8, 21, 23, 30) }));
    expect(late).toEqual({ send: false, reason: 'quiet-hours' });
  });

  it('may nudge inside quiet hours when sleep is the goal', () => {
    const late = shouldNudge(
      ctx({
        now: new Date(2026, 8, 21, 23, 30),
        settings: { ...DEFAULT_NUDGE_SETTINGS, sleepIsGoal: true },
      }),
    );
    expect(late).toEqual({ send: true, trigger: 'session' });
  });

  it('leaves at least half an hour between two nudges', () => {
    const now = new Date(2026, 8, 21, 20, 0);
    expect(shouldNudge(ctx({ now, lastSentAt: new Date(now.getTime() - 10 * 60_000) }))).toEqual({
      send: false,
      reason: 'too-soon',
    });
    expect(
      shouldNudge(ctx({ now, lastSentAt: new Date(now.getTime() - 40 * 60_000) })).send,
    ).toBe(true);
  });

  it('honours the trigger switches', () => {
    const settings = {
      ...DEFAULT_NUDGE_SETTINGS,
      triggers: { session: false, budget80: false },
    };
    expect(shouldNudge(ctx({ budgetUsedRatio: 0.95, settings }))).toEqual({
      send: false,
      reason: 'no-trigger',
    });
  });
});

describe('composeNudge', () => {
  it('uses a first name when the user gave one', () => {
    const n = composeNudge({ appLabel: 'TikTok', sessionMinutes: 35, firstName: 'Sam' });
    expect(n.title).toContain('Sam');
    expect(n.body).toContain('TikTok');
  });

  it('otherwise reminds them of their own mini goal', () => {
    const n = composeNudge({ appLabel: 'Instagram', sessionMinutes: 25, miniGoal: 'Read 2 pages' });
    expect(n.title).toContain('25');
    expect(n.body).toContain('Read 2 pages');
  });

  it('has a neutral fallback that still names the app', () => {
    const n = composeNudge({ appLabel: 'YouTube', sessionMinutes: 20 });
    expect(n.title).toContain('YouTube');
    expect(n.body.length).toBeGreaterThan(0);
  });

  it('never shames: no "you should", no exclamation marks', () => {
    const cases = [
      composeNudge({ appLabel: 'TikTok', sessionMinutes: 35, firstName: 'Sam' }),
      composeNudge({ appLabel: 'Instagram', sessionMinutes: 25, miniGoal: 'Read 2 pages' }),
      composeNudge({ appLabel: 'YouTube', sessionMinutes: 20 }),
    ];
    cases.forEach((n) => {
      const text = `${n.title} ${n.body}`.toLowerCase();
      expect(text).not.toContain('you should');
      expect(text).not.toContain('too much');
      expect(text).not.toContain('!');
    });
  });
});
