import { tr } from '@/i18n';

/**
 * The needs someone taps on the pause, as Insights counts them. What they
 * want back is only kept as "sleep" (a late nudge is fine), in Settings → Nudges.
 * The mini goals that used to be offered as alternatives ("Walk around the
 * block") are gone: they rarely fitted the app or the moment
 * (docs/DECISIONS.md, 2026-09-25).
 */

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
