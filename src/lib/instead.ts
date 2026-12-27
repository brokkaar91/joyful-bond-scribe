import type { IconName } from '@/components/Icon';
import { tr } from '@/i18n';

/**
 * "Then I'll read": what someone does instead (Geoff, 2026-12-27: "Een concreet
 * plan met nog een regel zoals 'dan ga ik'"). It is the last word of the
 * sentence and the first button on the shield. Deciding beforehand what you do
 * at that very moment works better than deciding only what you don't.
 *
 * An idea of ours is kept by its key, so it follows the language of the app;
 * their own words are kept as they typed them, behind OWN.
 */
export const INSTEAD_KEYS = ['read', 'walk', 'music', 'sport', 'call', 'tea', 'tidy', 'sleep'] as const;
type InsteadKey = (typeof INSTEAD_KEYS)[number];

const OWN = 'own:';
/** So the button stays one line on a small phone. */
export const OWN_MAX = 26;

const ICONS: Record<InsteadKey, IconName> = { read: 'book', walk: 'walk', sport: 'ball', music: 'music', call: 'phone', tea: 'cup', tidy: 'home', sleep: 'moon' };

/** What they typed, as it goes in the sentence: no capital, no full stop, no spaces around it. Null: nothing. */
export function ownInstead(typed: string): string | null {
  const words = typed.replace(/\s+/g, ' ').trim().replace(/[.!,;:]+$/, '').slice(0, OWN_MAX).trim();
  return words ? OWN + words.charAt(0).toLowerCase() + words.slice(1) : null;
}

/** Their own words, or null when it is one of ours (or none). */
export const ownWords = (instead: string | undefined): string | null => (instead?.startsWith(OWN) ? instead.slice(OWN.length) : null);

/** In the sentence: "Then I'll {read a book}". Without a plan it is "something else", in a sentence of its own ("Then I'll do …"). */
export function insteadWord(instead: string | undefined): string {
  const own = ownWords(instead);
  if (own !== null) return own;
  switch (instead as InsteadKey | undefined) {
    case 'read': return tr('read a book');
    case 'walk': return tr('go for a walk');
    case 'sport': return tr('work out');
    case 'music': return tr('listen to music');
    case 'call': return tr('call someone');
    case 'tea': return tr('make some tea');
    case 'tidy': return tr('tidy up');
    case 'sleep': return tr('go to sleep');
    default: return tr('something else');
  }
}

/** On the shield: "Read a book now"; in Dutch "Ga lezen". */
export function insteadButton(instead: string | undefined): string {
  if (!instead) return tr('Do something else');
  const text = tr('{plan} now', { plan: insteadWord(instead) });
  return text.charAt(0).toUpperCase() + text.slice(1);
}

export function insteadIcon(instead: string | undefined): IconName | undefined {
  if (!instead) return undefined;
  return ownWords(instead) !== null ? 'star' : ICONS[instead as InsteadKey];
}
