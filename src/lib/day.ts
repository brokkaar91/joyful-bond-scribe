/**
 * Day boundaries. Usage totals are "per local day", which is NOT 24 hours:
 * the days that DST starts and ends are 23 and 25 hours long. Every boundary
 * here is computed with the local calendar, never by adding milliseconds.
 */

/** Local midnight at the start of the day `date` falls in. */
export function startOfDay(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate(), 0, 0, 0, 0);
}

/** Local midnight at the start of the NEXT day. */
export function endOfDay(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate() + 1, 0, 0, 0, 0);
}

/** Move by whole calendar days, keeping the local wall-clock time of day. */
export function addDays(date: Date, days: number): Date {
  return new Date(
    date.getFullYear(),
    date.getMonth(),
    date.getDate() + days,
    date.getHours(),
    date.getMinutes(),
    date.getSeconds(),
    date.getMilliseconds(),
  );
}

/** Monday 00:00 of the week `date` falls in. The app's week is Mon–Sun. */
export function startOfWeek(date: Date): Date {
  const d = startOfDay(date);
  // getDay(): 0 = Sunday. Monday-based offset: Sunday is 6 days after Monday.
  const offset = (d.getDay() + 6) % 7;
  return new Date(d.getFullYear(), d.getMonth(), d.getDate() - offset, 0, 0, 0, 0);
}

/** `YYYY-MM-DD` in local time — the key usage rows are grouped by. */
export function dayKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function sameDay(a: Date, b: Date): boolean {
  return dayKey(a) === dayKey(b);
}

/**
 * Whole calendar days from the day `from` falls in to the day `to` falls in:
 * 1 from 23:00 to 08:00 the next morning. Rounded, because the days that
 * daylight saving starts and ends are 23 and 25 hours long.
 */
export function calendarDaysBetween(from: Date, to: Date): number {
  return Math.round((startOfDay(to).getTime() - startOfDay(from).getTime()) / 86_400_000);
}

/** How long the local day containing `date` actually is, in milliseconds. */
export function dayLengthMs(date: Date): number {
  return endOfDay(date).getTime() - startOfDay(date).getTime();
}

/**
 * The last `n` local days, oldest first, each as `[start, end)`.
 * Used for the 7-day average in onboarding (O4/O4b) and the week view (A2).
 */
export function lastDays(n: number, now = new Date()): { key: string; start: Date; end: Date }[] {
  const out: { key: string; start: Date; end: Date }[] = [];
  for (let i = n - 1; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - i);
    out.push({ key: dayKey(d), start: startOfDay(d), end: endOfDay(d) });
  }
  return out;
}

/**
 * The last `n` COMPLETE local days, oldest first, ending with yesterday.
 * Averages must use these: today is only partly over, so including it drags
 * every "per day" figure down.
 */
export function lastCompleteDays(n: number, now = new Date()): { key: string; start: Date; end: Date }[] {
  const yesterday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1, 12);
  return lastDays(n, yesterday);
}

/**
 * The seven days the Insights screen is about: the full days in its title, up
 * to and including yesterday, the same ones as in the week report. On the first
 * day with ScreenLimit there is no full day yet; then the seven days end today,
 * so a first pause shows up at once.
 */
export function insightsDays(hasFullDay: boolean, now = new Date()): { key: string; start: Date; end: Date }[] {
  return hasFullDay ? lastCompleteDays(7, now) : lastDays(7, now);
}

/** Every day key from `from` up to and including `to`. */
export function keysBetween(from: string, to: string): string[] {
  const [y, m, d] = from.split('-').map(Number);
  const keys: string[] = [];
  for (let i = 0; i < 400; i++) {
    const key = dayKey(new Date(y!, m! - 1, d! + i));
    if (key > to) break;
    keys.push(key);
  }
  return keys;
}

/**
 * Split a usage event that crosses midnight into per-day slices, so a session
 * from 23:40 to 00:20 counts 20 minutes against each day.
 */
export function splitByDay(start: Date, end: Date): { key: string; ms: number }[] {
  if (end.getTime() <= start.getTime()) return [];
  const out: { key: string; ms: number }[] = [];
  let cursor = start;
  while (cursor.getTime() < end.getTime()) {
    const boundary = endOfDay(cursor);
    const sliceEnd = boundary.getTime() < end.getTime() ? boundary : end;
    out.push({ key: dayKey(cursor), ms: sliceEnd.getTime() - cursor.getTime() });
    cursor = sliceEnd;
  }
  return out;
}

/** The moment the local clock shows `hour` on the day `date` falls in: 22.5 is 22:30. */
export function atHour(date: Date, hour: number, dayOffset = 0): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate() + dayOffset, 0, Math.round(hour * 60), 0, 0);
}

/**
 * Whether `now` falls inside a wall-clock window such as quiet hours
 * 23:00–07:00. Windows that wrap past midnight are supported, and half hours
 * (22.5 is 22:30).
 */
export function inTimeWindow(now: Date, startHour: number, endHour: number): boolean {
  const minutes = now.getHours() * 60 + now.getMinutes();
  const from = startHour * 60;
  const to = endHour * 60;
  return from <= to ? minutes >= from && minutes < to : minutes >= from || minutes < to;
}
