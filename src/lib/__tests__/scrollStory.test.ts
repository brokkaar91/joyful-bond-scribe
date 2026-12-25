import { sleepLeftMin } from '../scrollStory';

describe('sleepLeftMin', () => {
  const now = new Date(2026, 8, 29, 0, 21);
  const alarm = new Date(2026, 8, 29, 7, 30);

  it('counts sleep until the alarm, if you stop now', () => {
    expect(sleepLeftMin(now, alarm)).toBe(429);
  });

  it('says nothing without a near alarm', () => {
    expect(sleepLeftMin(now, null)).toBeNull();
    expect(sleepLeftMin(now, new Date(2026, 8, 28, 23, 0))).toBeNull();
    expect(sleepLeftMin(now, new Date(2026, 8, 30, 7, 30))).toBeNull();
  });
});
