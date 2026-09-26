import { pauseShape } from '../firmness';
import {
  PAUSE_SETTLE_MS,
  decidePause,
  graceUntil,
  isPauseAbandoned,
  type PauseInput,
} from '../pauseDecision';

const NOW = new Date(2026, 8, 21, 20, 0);

function input(over: Partial<PauseInput> = {}): PauseInput {
  return {
    packageName: 'com.instagram.android',
    category: 'scroll',
    selected: true,
    modules: { scroll: true, ai: true, budget: true, hard: true, deep: true },
    firmness: { scroll: 'balanced', ai: 'balanced' },
    budget: 'under',
    openCountToday: 1,
    graceUntil: null,
    hardBlocked: false,
    deepPauseActive: false,
    now: NOW,
    ...over,
  };
}

describe('decidePause', () => {
  it('pauses a selected scroll app', () => {
    const d = decidePause(input());
    expect(d.kind).toBe('pause');
    if (d.kind === 'pause') {
      expect(d.shape.loops).toBe(1);
      expect(d.overBudget).toBe(false);
    }
  });

  it('never touches an app the user did not select', () => {
    expect(decidePause(input({ selected: false }))).toEqual({
      kind: 'none',
      reason: 'not-selected',
    });
  });

  it('never touches an app outside the scroll and AI categories', () => {
    expect(decidePause(input({ category: 'other' }))).toEqual({
      kind: 'none',
      reason: 'other-app',
    });
  });

  it('shows Think first for AI apps', () => {
    const d = decidePause(input({ category: 'ai', packageName: 'com.openai.chatgpt' }));
    expect(d.kind).toBe('think-first');
  });

  it('respects the grace window after Open anyway', () => {
    const d = decidePause(input({ graceUntil: new Date(NOW.getTime() + 60_000) }));
    expect(d).toEqual({ kind: 'none', reason: 'grace' });
  });

  it('pauses again once the grace window has passed', () => {
    const d = decidePause(input({ graceUntil: new Date(NOW.getTime() - 1) }));
    expect(d.kind).toBe('pause');
  });

  it('honours the module switches', () => {
    expect(decidePause(input({ modules: { ...input().modules, scroll: false } })).kind).toBe('none');
    const ai = decidePause(
      input({ category: 'ai', modules: { ...input().modules, ai: false } }),
    );
    expect(ai).toEqual({ kind: 'none', reason: 'module-off' });
  });

  it('ignores the budget when the budget module is off', () => {
    const d = decidePause(
      input({ budget: 'over', modules: { ...input().modules, budget: false } }),
    );
    expect(d.kind).toBe('pause');
    if (d.kind === 'pause') {
      expect(d.overBudget).toBe(false);
      expect(d.shape.loops).toBe(1);
    }
  });

  it('a hard block wins over everything, including the grace window', () => {
    const d = decidePause(
      input({ hardBlocked: true, graceUntil: new Date(NOW.getTime() + 60_000) }),
    );
    expect(d).toEqual({ kind: 'hard-block', source: 'rule' });
  });

  it('an active Deep Pause hard-blocks the app', () => {
    expect(decidePause(input({ deepPauseActive: true }))).toEqual({
      kind: 'hard-block',
      source: 'deep-pause',
    });
  });

  it('does not hard-block when the module is off', () => {
    const d = decidePause(
      input({ hardBlocked: true, modules: { ...input().modules, hard: false } }),
    );
    expect(d.kind).toBe('pause');
  });
});

describe('graceUntil', () => {
  it('defaults to 10 minutes', () => {
    expect(graceUntil(NOW).getTime() - NOW.getTime()).toBe(10 * 60_000);
  });

  it('uses the intention length when one was set', () => {
    expect(graceUntil(NOW, 15).getTime() - NOW.getTime()).toBe(15 * 60_000);
  });

  it('falls back to the default for a nonsense intention', () => {
    expect(graceUntil(NOW, 0).getTime() - NOW.getTime()).toBe(10 * 60_000);
  });
});

describe('pauseShape (SPEC.md §8)', () => {
  it('Gentle is always one loop and never escalates', () => {
    expect(pauseShape('gentle', 'under', 1)).toEqual({
      loops: 1,
      askNeed: false,
      holdToOpen: false,
      suggestHardBlock: false,
    });
    expect(pauseShape('gentle', 'over', 9)).toEqual({
      loops: 1,
      askNeed: false,
      holdToOpen: false,
      suggestHardBlock: false,
    });
  });

  it('Balanced is one loop, two once the budget is gone', () => {
    expect(pauseShape('balanced', 'under', 1).loops).toBe(1);
    expect(pauseShape('balanced', 'under', 1).askNeed).toBe(false);
    expect(pauseShape('balanced', 'over', 1).loops).toBe(2);
    expect(pauseShape('balanced', 'over', 1).askNeed).toBe(true);
  });

  it('a warning is not yet over budget', () => {
    expect(pauseShape('balanced', 'warning', 1).loops).toBe(1);
  });

  it('Strict is two loops, three over budget, and asks every 3rd open', () => {
    expect(pauseShape('strict', 'under', 1).loops).toBe(2);
    expect(pauseShape('strict', 'over', 1).loops).toBe(3);
    expect(pauseShape('strict', 'under', 1).askNeed).toBe(false);
    expect(pauseShape('strict', 'under', 3).askNeed).toBe(true);
    expect(pauseShape('strict', 'under', 6).askNeed).toBe(true);
    expect(pauseShape('strict', 'under', 4).askNeed).toBe(false);
  });

  it('only Strict over budget suggests the hard block', () => {
    expect(pauseShape('strict', 'over', 1).suggestHardBlock).toBe(true);
    expect(pauseShape('strict', 'under', 1).suggestHardBlock).toBe(false);
    expect(pauseShape('balanced', 'over', 1).suggestHardBlock).toBe(false);
  });
});

describe('emergency unlock', () => {
  it('opens a hard-blocked app while the unlock runs', () => {
    const unlockedUntil = new Date(NOW.getTime() + 15 * 60_000);
    expect(decidePause(input({ hardBlocked: true, unlockedUntil })).kind).toBe('none');
    expect(decidePause(input({ deepPauseActive: true, unlockedUntil })).kind).toBe('none');
  });

  it('brings the block back once the unlock has run out', () => {
    const unlockedUntil = new Date(NOW.getTime() - 1);
    expect(decidePause(input({ hardBlocked: true, unlockedUntil })).kind).toBe('hard-block');
  });

  it('never opens an app the user did not select', () => {
    const unlockedUntil = new Date(NOW.getTime() + 60_000);
    expect(decidePause(input({ selected: false, unlockedUntil }))).toEqual({
      kind: 'none',
      reason: 'not-selected',
    });
  });
});

describe('isPauseAbandoned', () => {
  const shown = NOW.getTime();

  it('treats events during the app launch as part of the same open', () => {
    expect(isPauseAbandoned(shown, shown + PAUSE_SETTLE_MS - 1)).toBe(false);
  });

  it('treats a later app switch as the user leaving the pause', () => {
    expect(isPauseAbandoned(shown, shown + PAUSE_SETTLE_MS + 1)).toBe(true);
  });

  it('is never true when no pause is showing', () => {
    expect(isPauseAbandoned(null, shown + 60_000)).toBe(false);
  });
});
