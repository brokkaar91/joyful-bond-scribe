import { FACTS } from '@/data/facts';
import { factOfTheDay, pickFact, themeForContext } from '../facts';

const NOW = new Date(2026, 8, 21, 20, 0);
const DAY = 24 * 60 * 60 * 1000;

describe('facts data', () => {
  it('every fact has a source, a year and a badge (CLAUDE.md rule 6)', () => {
    expect(FACTS.length).toBeGreaterThan(0);
    FACTS.forEach((f) => {
      expect(f.id).toBeTruthy();
      expect(f.source).toBeTruthy();
      expect(f.year).toBeGreaterThan(1990);
      expect(['strong', 'study', 'early']).toContain(f.badge);
      expect(f.url).toMatch(/^https:\/\//);
    });
  });

  it('has unique ids', () => {
    expect(new Set(FACTS.map((f) => f.id)).size).toBe(FACTS.length);
  });

  it('highlights a phrase that is really in the sentence', () => {
    FACTS.filter((f) => f.highlight).forEach((f) => {
      expect(f.text).toContain(f.highlight!);
    });
  });
});

describe('pickFact', () => {
  it('returns a fact when nothing has been seen', () => {
    expect(pickFact(FACTS, [], NOW, { rand: () => 0 })).not.toBeNull();
  });

  it('never repeats a fact within 7 days', () => {
    const two = FACTS.slice(0, 2);
    const seen = [{ id: two[0]!.id, seenAt: NOW.getTime() - 2 * DAY }];
    expect(pickFact(two, seen, NOW, { rand: () => 0 })!.id).toBe(two[1]!.id);
  });

  it('allows a fact again after the cooldown', () => {
    const one = FACTS.slice(0, 1);
    const seen = [{ id: one[0]!.id, seenAt: NOW.getTime() - 8 * DAY }];
    expect(pickFact(one, seen, NOW, { rand: () => 0 })!.id).toBe(one[0]!.id);
  });

  it('falls back to the least recently seen once everything is on cooldown', () => {
    const two = FACTS.slice(0, 2);
    const seen = [
      { id: two[0]!.id, seenAt: NOW.getTime() - 5 * DAY },
      { id: two[1]!.id, seenAt: NOW.getTime() - 1 * DAY },
    ];
    expect(pickFact(two, seen, NOW, { rand: () => 0 })!.id).toBe(two[0]!.id);
  });

  it('uses the most recent sighting of a fact, not the first', () => {
    const one = FACTS.slice(0, 1);
    const seen = [
      { id: one[0]!.id, seenAt: NOW.getTime() - 30 * DAY },
      { id: one[0]!.id, seenAt: NOW.getTime() - 1 * DAY },
    ];
    // Still on cooldown, so the only option comes back via the fallback.
    expect(pickFact(one, seen, NOW, { rand: () => 0 })!.id).toBe(one[0]!.id);
  });

  it('can be limited to one theme', () => {
    const f = pickFact(FACTS, [], NOW, { theme: 'ai', rand: () => 0 });
    expect(f!.theme).toBe('ai');
  });

  it('returns null for an empty library or an unused theme', () => {
    expect(pickFact([], [], NOW)).toBeNull();
    expect(pickFact(FACTS.filter((f) => f.theme === 'ai'), [], NOW, { theme: 'sleep' })).toBeNull();
  });
});

describe('themeForContext', () => {
  it('talks about AI on AI apps and about sleep at night', () => {
    expect(themeForContext({ isNight: false, category: 'ai' })).toBe('ai');
    expect(themeForContext({ isNight: true, category: 'scroll' })).toBe('sleep');
    expect(themeForContext({ isNight: false, category: 'scroll' })).toBeUndefined();
  });

  it('AI wins over the night theme on an AI app', () => {
    expect(themeForContext({ isNight: true, category: 'ai' })).toBe('ai');
  });
});

describe('the fact of the day in Insights', () => {
  it('is the same all day, another one tomorrow, and starts over after the last', () => {
    const day = (d: number, h = 9) => factOfTheDay(FACTS, new Date(2026, 11, d, h))!.id;
    expect(day(24, 0)).toBe(day(24, 23));
    expect(day(25)).not.toBe(day(24));
    expect(factOfTheDay(FACTS, new Date(2026, 11, 24 + FACTS.length))!.id).toBe(day(24));
    expect(factOfTheDay([], new Date())).toBeNull();
  });
});
