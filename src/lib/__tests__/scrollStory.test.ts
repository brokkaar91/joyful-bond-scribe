import { distanceStory, sleepStory } from '../scrollStory';

describe('distanceStory', () => {
  it('stays quiet for a short scroll', () => {
    expect(distanceStory(0)).toBeNull();
    expect(distanceStory(12)).toBeNull();
  });

  it('picks the landmark the distance nearly reaches', () => {
    expect(distanceStory(94)).toEqual(expect.objectContaining({ phrase: 'almost a football pitch' }));
    expect(distanceStory(110)?.phrase).toBe('about a football pitch');
    expect(distanceStory(52)?.phrase).toBe('about an Olympic pool');
    expect(distanceStory(21)?.phrase).toBe('almost a tennis court');
  });

  it('counts in Eiffel Towers for a very long scroll', () => {
    expect(distanceStory(1000)?.phrase).toBe('3 times the Eiffel Tower');
  });
});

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
