import { canUndo, doneForToday, doneUntil, isDoneForToday } from '../doneForToday';
import { startSession } from '../deepPause';

const at = (day: number, h: number, m = 0) => new Date(2026, 11, day, h, m);

describe('done for today', () => {
  it('lasts until 06:00 the next morning, and after midnight that same morning', () => {
    expect(doneUntil(at(24, 21, 30))).toEqual(at(25, 6));
    expect(doneUntil(at(25, 0, 40))).toEqual(at(25, 6));
    expect(doneUntil(at(25, 6))).toEqual(at(26, 6));
  });

  it('is a block for that one app that can still be opened anyway', () => {
    const s = doneForToday('com.instagram.android', 'Done for today', at(24, 21, 30));
    expect(s).toMatchObject({ packages: ['com.instagram.android'], unbreakable: false, startedAt: at(24, 21, 30).getTime(), endsAt: at(25, 6).getTime() });
  });

  it('can be taken back on the pause for two minutes, not later', () => {
    const since = at(24, 21, 30).getTime();
    expect(canUndo(since, since + 1000)).toBe(true);
    expect(canUndo(since, at(24, 21, 32).getTime())).toBe(false);
    // The clock was set back, or it is another block.
    expect(canUndo(since, since - 1000)).toBe(false);
    expect(canUndo(undefined, since)).toBe(false);
  });

  it('is one per app, and never mistaken for a Focus', () => {
    const [a, b] = [doneForToday('ig', '', at(24, 20)), doneForToday('ig', '', at(24, 22))];
    expect(a.id).toBe(b.id);
    expect(doneForToday('tt', '', at(24, 20)).id).not.toBe(a.id);
    expect(isDoneForToday(a)).toBe(true);
    expect(isDoneForToday(startSession({ label: 'Focus', minutes: 30, packages: ['ig'], unbreakable: false, now: at(24, 20) }))).toBe(false);
  });
});
