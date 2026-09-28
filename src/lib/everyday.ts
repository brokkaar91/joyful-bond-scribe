import { tr } from '@/i18n';

/**
 * Time told as everyday things (Geoff, 2026-09-27: "it says straight away what
 * you lose"), from a large catalogue so the pause and Today do not say the same
 * thing every time. Every count is rounded down, so a comparison never
 * exaggerates, and the pace or length behind it is always stated next to it.
 */
export type EverydayIcon = 'film' | 'tv' | 'ball' | 'wave' | 'moon' | 'msg' | 'bag' | 'walk' | 'globe' | 'book' | 'bulb' | 'eye';

export type EverydayThing = { id: string; icon: EverydayIcon; title: string; detail: string };

type Entry = {
  id: string;
  icon: EverydayIcon;
  /** Minutes one of them takes. */
  minutes: number;
  one: () => string;
  many: () => string;
  detail: () => string;
  /** Beyond this many, the comparison stops meaning anything ("62 songs"). */
  max?: number;
};

const CATALOGUE: Entry[] = [
  { id: 'film', icon: 'film', minutes: 90, one: () => tr('A whole film'), many: () => tr('{n} whole films'), detail: () => tr('about 1 h 30 min each') },
  { id: 'match', icon: 'ball', minutes: 90, one: () => tr('A football match'), many: () => tr('{n} football matches'), detail: () => tr('90 minutes each') },
  { id: 'episode', icon: 'tv', minutes: 40, one: () => tr('An episode of a series'), many: () => tr('{n} episodes of a series'), detail: () => tr('about 40 min each') },
  { id: 'podcast', icon: 'wave', minutes: 45, one: () => tr('A podcast episode'), many: () => tr('{n} podcast episodes'), detail: () => tr('about 45 min each') },
  { id: 'nap', icon: 'moon', minutes: 20, one: () => tr('A power nap'), many: () => tr('{n} power naps'), detail: () => tr('20 min each') },
  { id: 'call', icon: 'msg', minutes: 15, one: () => tr('A call with a friend'), many: () => tr('{n} calls with a friend'), detail: () => tr('15 min each'), max: 12 },
  { id: 'coffee', icon: 'msg', minutes: 30, one: () => tr('Coffee with a friend'), many: () => tr('{n} coffees with a friend'), detail: () => tr('30 min each'), max: 8 },
  { id: 'cook', icon: 'bag', minutes: 30, one: () => tr('Cooking a fresh meal'), many: () => tr('{n} fresh meals cooked'), detail: () => tr('about 30 min each'), max: 6 },
  { id: 'run', icon: 'walk', minutes: 30, one: () => tr('A 5 km run'), many: () => tr('{n} runs of 5 km'), detail: () => tr('about 30 min each'), max: 6 },
  { id: 'walk', icon: 'walk', minutes: 12, one: () => tr('A 1 km walk'), many: () => tr('A {n} km walk'), detail: () => tr('at an easy pace'), max: 40 },
  { id: 'bike', icon: 'globe', minutes: 4, one: () => tr('A 1 km bike ride'), many: () => tr('A {n} km bike ride'), detail: () => tr('at an easy pace'), max: 100 },
  { id: 'pages', icon: 'book', minutes: 1.5, one: () => tr('A page of a book'), many: () => tr('{n} pages of a book'), detail: () => tr('at an easy reading pace'), max: 400 },
  { id: 'songs', icon: 'wave', minutes: 3.5, one: () => tr('A song'), many: () => tr('{n} songs'), detail: () => tr('about 3.5 min each'), max: 40 },
  { id: 'lesson', icon: 'bulb', minutes: 10, one: () => tr('A language lesson'), many: () => tr('{n} language lessons'), detail: () => tr('10 min each'), max: 20 },
  { id: 'meditate', icon: 'eye', minutes: 10, one: () => tr('A short meditation'), many: () => tr('{n} short meditations'), detail: () => tr('10 min each'), max: 12 },
  { id: 'sleep', icon: 'moon', minutes: 90, one: () => tr('A full sleep cycle'), many: () => tr('{n} sleep cycles'), detail: () => tr('about 90 min each') },
];

function build(e: Entry, count: number): EverydayThing {
  const title = count === 1 ? e.one() : e.many().replace('{n}', String(count));
  return { id: e.id, icon: e.icon, title, detail: e.detail() };
}

/** A small, stable number from a text, so the same seed picks the same things. */
export function seedOf(text: string): number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  return h >>> 0;
}

/**
 * Up to `n` everyday things as long as `minutes`, picked by `seed` from those
 * that fit (at least one whole, not an absurd number), with different icons.
 * The same seed gives the same pick, so a screen does not flicker; a new seed
 * (another pause, another day) gives another one.
 */
export function pickEveryday(minutes: number, seed: number, n = 2): EverydayThing[] {
  if (minutes < 10) return [];
  const fitting = CATALOGUE.map((e) => ({ e, count: Math.floor(minutes / e.minutes) })).filter(
    ({ e, count }) => count >= 1 && count <= (e.max ?? 50),
  );
  // A seeded shuffle (Fisher–Yates with a small LCG).
  let x = seed || 1;
  const rand = () => {
    x = (Math.imul(x, 1664525) + 1013904223) >>> 0;
    return x / 2 ** 32;
  };
  for (let i = fitting.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [fitting[i], fitting[j]] = [fitting[j]!, fitting[i]!];
  }
  const out: EverydayThing[] = [];
  const icons = new Set<EverydayIcon>();
  for (const { e, count } of fitting) {
    if (icons.has(e.icon)) continue;
    icons.add(e.icon);
    out.push(build(e, count));
    if (out.length === n) break;
  }
  return out;
}

/** Everything the catalogue can say, for tests and the translation check. */
export const EVERYDAY_IDS = CATALOGUE.map((e) => e.id);

/** "About a whole film": one thing, lower case, to put inside a sentence. */
export function inSentence(thing: EverydayThing): string {
  return thing.title.charAt(0).toLowerCase() + thing.title.slice(1);
}

