import { PROJECTION_END_AGE, WAKING_HOURS_PER_DAY } from '@/config/constants';

import { formatDecimal } from './format';

/**
 * The years projection (CLAUDE.md "Key formulas", SPEC.md §1 O4b):
 *
 *   years = daily_hours × (80 − age) ÷ 16
 *
 * Read as: at this daily pace, this many years of WAKING life go to the phone
 * between now and age 80. It is an estimate, and O4b says so on screen — not
 * all screen time is wasted.
 */
export function yearsLost(dailyHours: number, age: number): number {
  if (dailyHours <= 0) return 0;
  const yearsLeft = Math.max(0, PROJECTION_END_AGE - age);
  return (dailyHours * yearsLeft) / WAKING_HOURS_PER_DAY;
}

/** The same figure for a reduction: "−1 hour a day wins you back X years". */
export function yearsWonBack(hoursSavedPerDay: number, age: number): number {
  return yearsLost(hoursSavedPerDay, age);
}

/** Over fewer full days a pace says nothing about years: one quiet Sunday is no life. */
export const MIN_PACE_DAYS = 4;

/** Years back at this pace, or null while there are too few full days to say so. */
export function yearsAtPace(minutesBackPerDay: number, age: number, fullDays: number): number | null {
  if (fullDays < MIN_PACE_DAYS || minutesBackPerDay <= 0) return null;
  return yearsWonBack(minutesBackPerDay / 60, age);
}

/** One decimal, the way the design shows it ("2.0 years"). */
export function formatYears(years: number): string {
  return formatDecimal(years);
}

/** Age ranges from O4b, with the midpoint each projection uses. */
export const AGE_RANGES: { label: string; age: number }[] = [
  { label: '13–17', age: 15 },
  { label: '18–21', age: 20 },
  { label: '22–25', age: 24 },
  { label: '26–29', age: 28 },
  { label: '30+', age: 33 },
];

/** "That is 73 waking days every year": daily minutes over a 16-hour waking day. */
export function wakingDaysPerYear(dailyMinutes: number): number {
  if (dailyMinutes <= 0) return 0;
  return Math.round(((dailyMinutes / 60) * 365) / WAKING_HOURS_PER_DAY);
}
