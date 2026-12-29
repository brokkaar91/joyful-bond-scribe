import type { IconName } from '@/components/Icon';
import { tr } from '@/i18n';

/**
 * "Then I'll read": what someone does instead (Geoff, 2026-12-27). It is the
 * last word of every sentence and the first button on the shield. Deciding
 * beforehand what you do at that very moment works better than deciding only
 * what you don't.
 *
 * They tick a few things, once for all their apps, because the same one every
 * time is no longer seen ("is elke keer anders … zodat niet elke keer hetzelfde
 * komt"). The shield shows one of them, one that suits the hour and that they
 * have not seen for longest, with a small beginning that differs too. One and
 * not all of them: with a choice to make, a plan does less.
 *
 * An idea of ours is kept by its key, so it follows the language of the app;
 * their own words are kept as they typed them, behind OWN.
 */
export const INSTEAD_KEYS = ['study', 'friends', 'sport', 'music', 'read', 'walk', 'make', 'call', 'tea', 'tidy', 'sleep'] as const;
type InsteadKey = (typeof INSTEAD_KEYS)[number];

const OWN = 'own:';
/** So the button stays one line on a small phone. */
export const OWN_MAX = 26;
/** All of ours and a few of their own. */
export const MOST_INSTEAD = 12;

const ICONS: Record<InsteadKey, IconName> = { study: 'bulb', friends: 'people', make: 'pen', read: 'book', walk: 'walk', sport: 'ball', music: 'music', call: 'phone', tea: 'cup', tidy: 'home', sleep: 'moon' };

/** What they typed, as it goes in the sentence: no capital, no full stop, no spaces around it. Null: nothing. */
export function ownInstead(typed: string): string | null {
  const words = typed.replace(/\s+/g, ' ').trim().replace(/[.!,;:]+$/, '').slice(0, OWN_MAX).trim();
  return words ? OWN + words.charAt(0).toLowerCase() + words.slice(1) : null;
}

/** Their own words, or null when it is one of ours. */
export const ownWords = (id: string): string | null => (id.startsWith(OWN) ? id.slice(OWN.length) : null);

/** In the sentence: "Then I'll {read a book}". */
export function insteadWord(id: string): string {
  const own = ownWords(id);
  if (own !== null) return own;
  return {
    study: tr('study'),
    friends: tr('meet a friend'),
    make: tr('make something'),
    read: tr('read a book'),
    walk: tr('go for a walk'),
    sport: tr('work out'),
    music: tr('listen to music'),
    call: tr('call someone'),
    tea: tr('make some tea'),
    tidy: tr('tidy up'),
    sleep: tr('go to sleep'),
  }[id as InsteadKey];
}

/** The list with what is typed and not added yet: someone who types it and taps the big button means it. */
export function withTyped(chosen: readonly string[], typed: string): string[] {
  const id = ownInstead(typed);
  return id && !chosen.includes(id) ? [...chosen, id].slice(-MOST_INSTEAD) : [...chosen];
}

/** On the shield: "Read a book now"; in Dutch "Ga lezen". */
export function insteadButton(id: string): string {
  const text = tr('{plan} now', { plan: insteadWord(id) });
  return text.charAt(0).toUpperCase() + text.slice(1);
}

export const insteadIcon = (id: string): IconName => (ownWords(id) !== null ? 'star' : ICONS[id as InsteadKey]);

/** The two longest names that still fit in the sentence together. */
const TOGETHER = 22;

/** The word at the end of the sentence. `does`: it follows "Then I'll do …" instead of "Then I'll …". */
export function insteadInSentence(chosen: readonly string[]): { text: string; does: boolean } {
  const [first, second] = chosen.map(insteadWord);
  if (!first) return { text: tr('something else'), does: true };
  if (!second) return { text: first, does: false };
  const both = tr('{a} or {b}', { a: first, b: second });
  if (chosen.length === 2 && both.length <= TOGETHER) return { text: both, does: false };
  return { text: tr('one of my {n} things', { n: chosen.length }), does: true };
}

// ------------------------------------------------------------------ which one, and how to begin

/** When each one was on the shield last, and how often it was. */
export type Seen = Record<string, { at: number; times: number }>;

/** Nobody goes for a run or calls someone in the middle of the night, or to bed in the afternoon. */
function suits(id: string, hour: number): boolean {
  if (id === 'walk' || id === 'sport' || id === 'call') return hour >= 6 && hour < 22;
  if (id === 'friends') return hour >= 9 && hour < 23;
  if (id === 'sleep') return hour >= 20 || hour < 6;
  return true;
}

/**
 * The one for this moment: it suits the hour, and was not seen for longest.
 * `not`: the one on the shield now, when they ask for another; then it is always
 * another, if need be one that suits the hour less. Null without a list.
 */
export function nextInstead(chosen: readonly string[], seen: Seen, now: Date, not?: string): string | null {
  const others = chosen.filter((id) => id !== not);
  const suiting = others.filter((id) => suits(id, now.getHours()));
  const from = suiting.length > 0 ? suiting : others.length > 0 ? others : chosen;
  return from.reduce<string | null>((best, id) => (best === null || (seen[id]?.at ?? 0) < (seen[best]?.at ?? 0) ? id : best), null);
}

export function withSeen(seen: Seen, id: string, at: number): Seen {
  return { ...seen, [id]: { at, times: (seen[id]?.times ?? 0) + 1 } };
}

/** A small way to begin, another one every time. Null for their own words: they know best. */
export function firstStep(id: string, times: number): string | null {
  if (ownWords(id) !== null) return null;
  const steps = {
    study: [tr('One page. Just begin.'), tr('Start with the easiest one.'), tr('Twenty-five minutes, then a break.'), tr('Reading the question counts too.')],
    friends: [tr('Just ring the doorbell. That still works.'), tr('Phones in a pile. Who grabs first, pays.'), tr('Bring something nice to eat.'), tr('Ask who is around today.')],
    make: [tr('Draw something ugly. That’s allowed.'), tr('It doesn’t have to be good.'), tr('That thing you started last year.'), tr('Guitar, clay, paint: anything goes.')],
    read: [tr('Three pages is enough.'), tr('To the end of your chapter.'), tr('Take your book, leave your phone here.'), tr('On the couch, with your feet up.')],
    walk: [tr('Once around the block.'), tr('Five minutes out, five minutes back.'), tr('Without earphones this time.'), tr('Through a street you never take.')],
    music: [tr('One song, with your eyes closed.'), tr('A song you haven’t heard for years.'), tr('Loud, and sing along.'), tr('A whole album, from the start.')],
    sport: [tr('Ten squats count too.'), tr('Put your shoes on. The rest follows.'), tr('Five minutes of stretching.'), tr('Up and down the stairs.')],
    call: [tr('Someone you haven’t spoken to for a while.'), tr('Just to ask how they are.'), tr('Someone who likes hearing from you.'), tr('Walk around while you talk.')],
    tea: [tr('Wait until the water boils. Nothing else.'), tr('Make one for someone else too.'), tr('Drink it by the window.'), tr('A big glass of water is fine too.')],
    tidy: [tr('Five things, back in their place.'), tr('Only the table.'), tr('For as long as one song.'), tr('That one drawer that never closes.')],
    sleep: [tr('Phone out of reach, light off.'), tr('Brush your teeth first.'), tr('Put out your clothes for tomorrow.'), tr('Tomorrow you’ll be glad you did.')],
  }[id as InsteadKey];
  return steps[times % steps.length] ?? null;
}
