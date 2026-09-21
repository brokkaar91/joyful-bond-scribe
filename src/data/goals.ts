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
  { key: 'sleep', label: 'Sleep' },
  { key: 'focus', label: 'Focus' },
  { key: 'calm', label: 'A quiet mind' },
  { key: 'people', label: 'Time with people' },
  { key: 'energy', label: 'Energy' },
  { key: 'fitness', label: 'Fitness' },
  { key: 'creative', label: 'Creativity' },
  { key: 'present', label: 'Being present' },
  { key: 'thinking', label: 'My own thinking' },
  { key: 'mornings', label: 'Calm mornings' },
];

export type NeedKey = 'bored' | 'unwind' | 'connection' | 'avoiding' | 'tired' | 'specific';

/** The need tiles on P3. One tap, no right or wrong. */
export const NEEDS: { key: NeedKey; label: string }[] = [
  { key: 'bored', label: 'Bored' },
  { key: 'unwind', label: 'Unwind' },
  { key: 'connection', label: 'Connection' },
  { key: 'avoiding', label: 'Avoiding' },
  { key: 'tired', label: 'Tired' },
  { key: 'specific', label: 'Need something' },
];

export const GOALS: Goal[] = [
  {
    key: 'read',
    label: 'Reading',
    minis: ['Read 2 pages', 'Read one chapter', 'Read for 5 minutes'],
    answers: ['bored', 'unwind'],
  },
  {
    key: 'move',
    label: 'Moving',
    minis: ['Walk around the block', '10 push-ups', 'Stretch for 3 minutes'],
    answers: ['tired', 'avoiding'],
  },
  {
    key: 'outside',
    label: 'Outside',
    minis: ['Step outside for 2 minutes', 'Walk to the corner', 'Sit outside with a drink'],
    answers: ['bored', 'tired', 'unwind'],
  },
  {
    key: 'friends',
    label: 'Friends',
    minis: ['Send a voice note', 'Give someone a quick call', 'Text one person back'],
    answers: ['connection', 'bored'],
  },
  {
    key: 'make',
    label: 'Making something',
    minis: ['Sketch for 5 minutes', 'Write 3 lines', 'Play one song'],
    answers: ['bored', 'avoiding'],
  },
  {
    key: 'learn',
    label: 'Learning',
    minis: ['One exercise', 'Five new words', 'Read one page of notes'],
    answers: ['bored', 'specific'],
  },
  {
    key: 'music',
    label: 'Music',
    minis: ['Play one song', 'Listen with your eyes closed', 'Practise for 5 minutes'],
    answers: ['unwind', 'tired'],
  },
  {
    key: 'rest',
    label: 'Rest',
    minis: ['Phone on the charger, 3 min breathing', 'Lie down for 5 minutes', 'Close your eyes, 2 minutes'],
    answers: ['tired', 'unwind'],
  },
];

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
