import { NEED_KEY, needsFor } from '../needs';

describe('needsFor', () => {
  it('offers replying only where there are messages', () => {
    expect(needsFor('com.instagram.android')).toEqual(['msg', 'look', 'scroll']);
    expect(needsFor('com.whatsapp')).toContain('msg');
    expect(needsFor('com.google.android.youtube')).not.toContain('msg');
  });

  it('offers watching one thing in video apps', () => {
    expect(needsFor('com.google.android.youtube')).toEqual(['watch', 'look', 'scroll']);
    expect(needsFor('com.netflix.mediaclient')[0]).toBe('watch');
  });

  it('keeps websites and unknown apps simple', () => {
    expect(needsFor('reddit.com', true)).toEqual(['look', 'scroll']);
    expect(needsFor('com.example.game')).toEqual(['task', 'scroll']);
    expect(needsFor('com.pinterest')).toEqual(['look', 'scroll']);
  });

  it('always ends with the honest answer, and stores every answer as a known need', () => {
    for (const pkg of ['com.instagram.android', 'com.google.android.youtube', 'com.pinterest', 'x.y']) {
      expect(needsFor(pkg).at(-1)).toBe('scroll');
    }
    expect(Object.values(NEED_KEY).every((k) => ['connection', 'specific', 'bored'].includes(k))).toBe(true);
  });
});
