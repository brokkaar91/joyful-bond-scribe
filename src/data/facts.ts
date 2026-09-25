import { language, tr } from '@/i18n';

import raw from './facts.json';

/**
 * Awareness facts are data, not code (CLAUDE.md rule 6). Every fact carries a
 * source, a year and an evidence badge, and states a finding — never advice,
 * never a medical or therapeutic claim.
 */
export type FactTheme = 'scroll' | 'ai' | 'sleep' | 'mood' | 'attention' | 'time';

/** Strong = randomised trial · Study = association · Early = small or preprint. */
export type FactBadge = 'strong' | 'study' | 'early';

export type Fact = {
  id: string;
  theme: FactTheme;
  text: string;
  /** The part rendered bold inside the sentence. */
  highlight?: string;
  source: string;
  year: number;
  badge: FactBadge;
  url: string;
};

/** How a fact is stored: English, plus its Dutch under `nl`. */
type StoredFact = Omit<Fact, 'text' | 'highlight'> & {
  text: string;
  highlight?: string;
  /** `source` only where the name itself is translated (Meta-analysis). */
  nl: { text: string; highlight?: string; source?: string };
};

/** The facts in the app's language, looked up each time they are read. */
export const FACTS: Fact[] = (raw as StoredFact[]).map(({ nl, text, highlight, source, ...rest }) => ({
  ...rest,
  get source() {
    return language() === 'nl' ? nl.source ?? source : source;
  },
  get text() {
    return language() === 'nl' ? nl.text : text;
  },
  get highlight() {
    return language() === 'nl' ? nl.highlight : highlight;
  },
}));

export const THEME_LABELS: Record<FactTheme, string> = {
  get scroll() { return tr('Scroll'); },
  get ai() { return tr('AI & thinking'); },
  get sleep() { return tr('Sleep'); },
  get mood() { return tr('Mood'); },
  get attention() { return tr('Attention'); },
  get time() { return tr('Time'); },
};

export function factsByTheme(theme: FactTheme): Fact[] {
  return FACTS.filter((f) => f.theme === theme);
}

export function factById(id: string): Fact | undefined {
  return FACTS.find((f) => f.id === id);
}
