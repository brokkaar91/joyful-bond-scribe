import { tr } from '@/i18n';

/**
 * What the Doomscroll pause tells (Geoff, 2026-09-28: D1 + D3). The distance
 * the thumb scrolled, next to something you can picture; and late at night,
 * what stopping now means for the sleep before the alarm.
 */

export type Landmark = { id: string; meters: number; name: string };

/** Things people in NL and Flanders can picture, by length or height. */
export function landmarks(): Landmark[] {
  return [
    { id: 'tennis', meters: 24, name: tr('a tennis court') },
    { id: 'pool', meters: 50, name: tr('an Olympic pool') },
    { id: 'pitch', meters: 105, name: tr('a football pitch') },
    { id: 'euromast', meters: 185, name: tr('the Euromast') },
    { id: 'eiffel', meters: 330, name: tr('the Eiffel Tower') },
  ];
}

export type DistanceStory = { landmark: Landmark; phrase: string };

/**
 * The landmark that fits the distance best, and how it compares: "almost a
 * football pitch", "about the Euromast", "3 times the Eiffel Tower". Null
 * below 20 m, where a comparison would be silly.
 */
export function distanceStory(meters: number): DistanceStory | null {
  if (!(meters >= 20)) return null;
  const all = landmarks();
  // The biggest landmark the distance nearly reaches.
  const landmark = [...all].reverse().find((l) => meters >= l.meters * 0.85) ?? all[0]!;
  const times = meters / landmark.meters;
  const phrase =
    times < 1
      ? tr('almost {thing}', { thing: landmark.name })
      : times < 1.5
        ? tr('about {thing}', { thing: landmark.name })
        : tr('{n} times {thing}', { n: Math.round(times), thing: landmark.name });
  return { landmark, phrase };
}

export type SleepStory = { stopNowMin: number; laterMin: number };

/**
 * Sleep before the alarm if the user stops now, and if they keep going for as
 * long again as they already did. Null without an alarm in the next 14 hours.
 */
export function sleepStory(now: Date, alarm: Date | null, minutesSoFar: number): SleepStory | null {
  if (!alarm) return null;
  const until = Math.floor((alarm.getTime() - now.getTime()) / 60_000);
  if (until <= 0 || until > 14 * 60) return null;
  return { stopNowMin: until, laterMin: Math.max(0, until - Math.max(0, minutesSoFar)) };
}
