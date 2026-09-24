import { tr, trData } from '@/i18n';

/** The goal tiles from O1 and the mini versions from O2 (SPEC.md §1). */

export type Goal = {
  key: string;
  label: string;
  /** 1–5 minute versions, which become the alternatives on P4 and in nudges. */
  minis: string[];
  /** The needs from P3 this goal answers well. */
  answers: NeedKey[];
};

/** What you want back (O1) — multi-select, no mini versions. */
export const REACHES: { key: string; label: string }[] = [
  { key: 'sleep', get label() { return tr('Sleep'); } },
  { key: 'focus', get label() { return tr('Focus'); } },
  { key: 'calm', get label() { return tr('A quiet mind'); } },
  { key: 'people', get label() { return tr('Time with people'); } },
  { key: 'energy', get label() { return tr('Energy'); } },
  { key: 'fitness', get label() { return tr('Fitness'); } },
  { key: 'creative', get label() { return tr('Creativity'); } },
  { key: 'present', get label() { return tr('Being present'); } },
  { key: 'thinking', get label() { return tr('My own thinking'); } },
  { key: 'mornings', get label() { return tr('Calm mornings'); } },
];

export type NeedKey = 'bored' | 'unwind' | 'connection' | 'avoiding' | 'tired' | 'specific';

/** The need tiles on P3. One tap, no right or wrong. */
export const NEEDS: { key: NeedKey; label: string }[] = [
  { key: 'bored', get label() { return tr('Bored'); } },
  { key: 'unwind', get label() { return tr('Unwind'); } },
  { key: 'connection', get label() { return tr('Connection'); } },
  { key: 'avoiding', get label() { return tr('Avoiding'); } },
  { key: 'tired', get label() { return tr('Tired'); } },
  { key: 'specific', get label() { return tr('Need something'); } },
];

export const GOALS: Goal[] = [
  {
    key: 'read',
    get label() { return tr('Reading'); },
    minis: ['Read 2 pages', 'Read one chapter', 'Read for 5 minutes'],
    answers: ['bored', 'unwind'],
  },
  {
    key: 'move',
    get label() { return tr('Moving'); },
    minis: ['Walk around the block', '10 push-ups', 'Stretch for 3 minutes'],
    answers: ['tired', 'avoiding'],
  },
  {
    key: 'outside',
    get label() { return tr('Outside'); },
    minis: ['Step outside for 2 minutes', 'Walk to the corner', 'Sit outside with a drink'],
    answers: ['bored', 'tired', 'unwind'],
  },
  {
    key: 'friends',
    get label() { return tr('Friends'); },
    minis: ['Send a voice note', 'Give someone a quick call', 'Text one person back'],
    answers: ['connection', 'bored'],
  },
  {
    key: 'make',
    get label() { return tr('Making something'); },
    minis: ['Sketch for 5 minutes', 'Write 3 lines', 'Play one song'],
    answers: ['bored', 'avoiding'],
  },
  {
    key: 'learn',
    get label() { return tr('Learning'); },
    minis: ['One exercise', 'Five new words', 'Read one page of notes'],
    answers: ['bored', 'specific'],
  },
  {
    key: 'music',
    get label() { return tr('Music'); },
    minis: ['Play one song', 'Listen with your eyes closed', 'Practise for 5 minutes'],
    answers: ['unwind', 'tired'],
  },
  {
    key: 'rest',
    get label() { return tr('Rest'); },
    minis: ['Phone on the charger, 3 min breathing', 'Lie down for 5 minutes', 'Close your eyes, 2 minutes'],
    answers: ['tired', 'unwind'],
  },
];

/**
 * A mini version in the app's language. The English text is what is stored,
 * so a choice survives a change of language; Dutch lives under "data:" keys.
 */
export function miniLabel(mini: string): string {
  return trData(mini);
}

export function goalByKey(key: string): Goal | undefined {
  return GOALS.find((g) => g.key === key);
}

/**
 * Pick the alternative to offer on P4: a mini version the user chose, from a
 * goal that answers the need they just tapped. Falls back to any chosen goal,
 * because an alternative is always better than an empty screen.
 */
export function alternativeFor(
  need: NeedKey,
  chosen: { goalKey: string; mini: string }[],
): { goalKey: string; mini: string } | null {
  if (chosen.length === 0) return null;
  const matching = chosen.filter((c) => goalByKey(c.goalKey)?.answers.includes(need));
  const pool = matching.length > 0 ? matching : chosen;
  return pool[0] ?? null;
}
