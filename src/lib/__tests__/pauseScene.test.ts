import { choosePauseScene, type SceneInput } from '../pauseScene';

const base: SceneInput = { style: 'rotate', block: false, overBudget: false, minutesKnown: true, turn: 0 };

describe('choosePauseScene', () => {
  it('shows the focus picture whenever a Focus or block runs, whatever the style', () => {
    expect(choosePauseScene({ ...base, block: true })).toBe('focus');
    expect(choosePauseScene({ ...base, block: true, style: 'water' })).toBe('focus');
  });

  it('lets the moment pick before taking turns', () => {
    expect(choosePauseScene({ ...base, overBudget: true })).toBe('sand');
  });

  it('only counts sand when the minutes are known', () => {
    expect(choosePauseScene({ ...base, overBudget: true, minutesKnown: false })).not.toBe('sand');
    for (let turn = 0; turn < 12; turn++) {
      expect(choosePauseScene({ ...base, minutesKnown: false, turn })).not.toBe('sand');
    }
  });

  it('takes turns between the breath and the water, now and then the sand', () => {
    const seen = Array.from({ length: 5 }, (_, turn) => choosePauseScene({ ...base, turn }));
    expect(seen).toEqual(['aurora', 'water', 'aurora', 'water', 'sand']);
    expect(choosePauseScene({ ...base, turn: 5 })).toBe('aurora');
    expect(choosePauseScene({ ...base, turn: -1 })).toBe('sand');
  });

  it('keeps a fixed style, and falls back to the breath when it cannot be shown', () => {
    expect(choosePauseScene({ ...base, style: 'water', overBudget: true })).toBe('water');
    expect(choosePauseScene({ ...base, style: 'sand', minutesKnown: false })).toBe('aurora');
  });
});
