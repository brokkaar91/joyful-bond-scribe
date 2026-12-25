import type { DeepPauseSchedule } from '../deepPause';
import { appLine, comingUp, withApp } from '../rulesView';

const block = (over: Partial<DeepPauseSchedule> = {}): DeepPauseSchedule => ({
  id: 'b', label: 'Bedtime', days: [0, 1, 2, 3, 4, 5, 6], fromHour: 22, toHour: 7, packages: ['ig'], unbreakable: false, enabled: true, ...over,
});
const at = (h: number) => new Date(2026, 11, 22, h, 0);

describe('what comes next', () => {
  it('names the next block, and the running one first', () => {
    expect(comingUp([block()], at(15))).toMatchObject({ label: 'Bedtime', active: false });
    expect(comingUp([block({ id: 'a', label: 'Work', fromHour: 14, toHour: 17 }), block()], at(15))).toMatchObject({ label: 'Work', active: true });
  });
  it('is quiet without a block that is on', () => {
    expect(comingUp([], at(15))).toBeNull();
    expect(comingUp([block({ enabled: false })], at(15))).toBeNull();
  });
});

describe('one app in a few words', () => {
  const app = { pkg: 'ig', paused: true, limit: 30 };
  it('adds up what holds for it', () => {
    expect(appLine(app, [block()], at(15)).split(' · ')).toHaveLength(2);
    expect(appLine({ ...app, limit: 0 }, [], at(15))).toBe('Pause');
    expect(appLine(app, [block()], at(23))).toContain('closed now');
    expect(appLine(app, [block({ packages: ['tt'] })], at(15)).split(' · ')).toHaveLength(1);
  });
  it('says so when it rests or is done for today', () => {
    expect(appLine({ ...app, paused: false }, [block()], at(15))).toContain('Premium');
    expect(appLine({ ...app, doneUntil: at(23).getTime() }, [block()], at(15))).toContain('Done for today');
    expect(appLine({ ...app, doneUntil: at(14).getTime() }, [], at(15))).not.toContain('Done for today');
  });
});

describe('an app in or out of a block', () => {
  it('adds it once and switches the block on', () => {
    expect(withApp(block({ enabled: false }), 'ig', true)).toMatchObject({ packages: ['ig'], enabled: true });
    expect(withApp(block(), 'tt', true).packages).toEqual(['ig', 'tt']);
  });
  it('switches an empty block off, and leaves a block that was off alone', () => {
    expect(withApp(block(), 'ig', false)).toMatchObject({ packages: [], enabled: false });
    expect(withApp(block({ packages: ['ig', 'tt'] }), 'ig', false)).toMatchObject({ packages: ['tt'], enabled: true });
    expect(withApp(block({ packages: ['ig', 'tt'], enabled: false }), 'ig', false).enabled).toBe(false);
  });
});
