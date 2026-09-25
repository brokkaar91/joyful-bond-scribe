import { tr } from '@/i18n';

/**
 * What someone wants back from their phone (O1), and the needs on the pause.
 * The mini goals that used to be offered as alternatives ("Walk around the
 * block") are gone: they rarely fitted the app or the moment
 * (docs/DECISIONS.md, 2026-09-25).
 */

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
