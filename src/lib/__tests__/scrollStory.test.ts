import { sleepStory } from '../scrollStory';

describe('sleepStory', () => {
  const now = new Date(2026, 8, 29, 0, 21);
  const alarm = new Date(2026, 8, 29, 7, 30);

  it('counts sleep until the alarm, now and after as long again', () => {
    expect(sleepStory(now, alarm, 20)).toEqual({ stopNowMin: 429, laterMin: 409 });
  });

  it('says nothing without a near alarm', () => {
    expect(sleepStory(now, null, 20)).toBeNull();
    expect(sleepStory(now, new Date(2026, 8, 28, 23, 0), 20)).toBeNull();
    expect(sleepStory(now, new Date(2026, 8, 30, 7, 30), 20)).toBeNull();
  });
});
