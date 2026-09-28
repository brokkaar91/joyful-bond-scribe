import { pickEveryday, seedOf } from '../everyday';
import { pauseHeadline } from '../pauseMessages';

describe('pickEveryday', () => {
  it('picks the same things for the same seed, other things for other seeds', () => {
    expect(pickEveryday(94, 7)).toEqual(pickEveryday(94, 7));
    const seen = new Set<string>();
    for (let s = 0; s < 40; s++) pickEveryday(94, seedOf(`pause-${s}`)).forEach((t) => seen.add(t.id));
    expect(seen.size).toBeGreaterThan(8);
  });

  it('only picks things that fit at least once and never an absurd number', () => {
    for (let s = 0; s < 50; s++) {
      for (const t of pickEveryday(35, s, 3)) {
        expect(t.title).not.toMatch(/whole film|football match|sleep cycle|podcast/);
      }
    }
    expect(pickEveryday(9, 1)).toEqual([]);
  });

  it('gives different icons within one pick', () => {
    for (let s = 0; s < 30; s++) {
      const icons = pickEveryday(200, s, 3).map((t) => t.icon);
      expect(new Set(icons).size).toBe(icons.length);
    }
  });
});

describe('pauseHeadline', () => {
  const base = { app: 'Instagram', minutesToday: 0, priorOpens: 0, isNight: false, overGoal: false, seed: 0 };

  it('fits the moment', () => {
    expect(pauseHeadline(base).title).toBe('Take a breath before you dive in.');
    expect(pauseHeadline({ ...base, isNight: true }).title).toBe('It’s late. Instagram will still be there tomorrow.');
    expect(pauseHeadline({ ...base, overGoal: true }).title).toBe('You’re past your goal for today. Still your call.');
    expect(pauseHeadline({ ...base, priorOpens: 6 }).title).toBe('You keep coming back. That’s how Instagram is built.');
  });

  it('tells time spent as an everyday thing', () => {
    const h = pauseHeadline({ ...base, minutesToday: 94, priorOpens: 2, seed: 4 });
    expect(h.sub).toBe('1h 34m on Instagram today · 3rd time today');
    expect(h.title).toMatch(/today|day|Imagine/);
  });

  it('varies with the seed', () => {
    const titles = new Set([0, 1, 2, 3].map((seed) => pauseHeadline({ ...base, priorOpens: 1, seed }).title));
    expect(titles.size).toBe(4);
  });
});
