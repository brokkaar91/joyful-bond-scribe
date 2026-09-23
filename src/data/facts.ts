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

export const FACTS: Fact[] = raw as Fact[];

export const THEME_LABELS: Record<FactTheme, string> = {
  scroll: 'Scroll',
  ai: 'AI & thinking',
  sleep: 'Sleep',
  mood: 'Mood',
  attention: 'Attention',
  time: 'Time',
};

export function factsByTheme(theme: FactTheme): Fact[] {
  return FACTS.filter((f) => f.theme === theme);
}

export function factById(id: string): Fact | undefined {
  return FACTS.find((f) => f.id === id);
}
