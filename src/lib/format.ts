import { dateLocale, decimalComma, language, tr, trCount, uses24hClock } from '@/i18n';

/** Human-readable durations, matching the copy in the designs. */

/** A date without the year: "January 21", "21 januari". */
export function formatDay(ms: number): string {
  return new Date(ms).toLocaleDateString(dateLocale(), { day: 'numeric', month: 'long' });
}

/** 1.5 → "1.5", or "1,5" in Dutch, German and French. */
export function formatDecimal(value: number, digits = 1): string {
  const text = value.toFixed(digits);
  return decimalComma() ? text.replace('.', ',') : text;
}

/** A whole number as is, anything else with one decimal: 2 → "2", 1.5 → "1.5". */
function formatAmount(value: number): string {
  return Number.isInteger(value) ? String(value) : formatDecimal(value);
}

/** 65 → "1h 5m", 48 → "48 min", 120 → "2h". */
export function formatMinutes(min: number): string {
  const m = Math.max(0, Math.round(min));
  const h = Math.floor(m / 60);
  const r = m % 60;
  if (h === 0) return tr('{m} min', { m: r });
  return r ? tr('{h}h {m}m', { h, m: r }) : tr('{h}h', { h });
}

/** The long form used in headline numbers: "3h 53m", "40m". */
export function formatDuration(min: number): string {
  const m = Math.max(0, Math.round(min));
  const h = Math.floor(m / 60);
  const r = m % 60;
  return h === 0 ? tr('{m}m', { m: r }) : tr('{h}h {m}m', { h, m: r });
}

/**
 * The font size of a big number. "1h 48m" gets the full size; a longer one
 * ("9 h 18 min" in German) steps down, so it stays on one line on a small phone.
 */
export function numberSize(text: string, base: number, fits = 7): number {
  return Math.round(base * Math.max(0.6, Math.min(1, fits / Math.max(1, text.length))));
}

/**
 * The font size at which a number stays on one line in `room` pixels, for the
 * narrow tiles: a small phone, or Android's "large display", has little of it.
 * In our heading font a character is a bit over half as wide as it is tall.
 */
export function sizeToFit(text: string, base: number, room: number): number {
  return Math.max(11, Math.min(base, Math.floor(room / (Math.max(1, text.length) * 0.56))));
}

/** Budget labels on the O4 chips: 30 → "30 min", 60 → "1 hour", 120 → "2 hours". */
export function formatBudgetLabel(min: number): string {
  if (min < 60) return tr('{m} min', { m: min });
  const hours = min / 60;
  return trCount(hours, '{n} hour', '{n} hours', { n: formatAmount(hours) });
}

/** "3rd time today" for the app chip on a pause. */
export function ordinal(n: number): string {
  if (language() === 'nl') return `${n}e`;
  if (language() === 'de') return `${n}.`;
  if (language() === 'fr') return n === 1 ? '1re' : `${n}e`;
  const rem100 = n % 100;
  if (rem100 >= 11 && rem100 <= 13) return `${n}th`;
  switch (n % 10) {
    case 1:
      return `${n}st`;
    case 2:
      return `${n}nd`;
    case 3:
      return `${n}rd`;
    default:
      return `${n}th`;
  }
}

/** Weekday names, Sunday first like Date#getDay(). */
export function weekdayName(day: number): string {
  return tr('Sunday Monday Tuesday Wednesday Thursday Friday Saturday').split(' ')[day] ?? '';
}

export function weekdayShort(day: number): string {
  return tr('Sun Mon Tue Wed Thu Fri Sat').split(' ')[day] ?? '';
}

export function weekdayLetter(day: number): string {
  return tr('S M T W T F S').split(' ')[day] ?? '';
}

/** "23:48", or "11:48 PM" where the phone's country and clock use that, whatever the language. */
export function formatClock(date: Date): string {
  if (!uses24hClock()) {
    const h12 = date.getHours() % 12 || 12;
    return `${h12}:${String(date.getMinutes()).padStart(2, '0')} ${date.getHours() < 12 ? 'AM' : 'PM'}`;
  }
  const h = String(date.getHours()).padStart(2, '0');
  const m = String(date.getMinutes()).padStart(2, '0');
  return `${h}:${m}`;
}

/** An hour from midnight as a time of day: 22.5 → "22:30" or "10:30 PM"; 24 is midnight. */
export function formatHour(hour: number): string {
  return formatClock(new Date(2026, 0, 5, 0, Math.round(hour * 60)));
}

/** "22:30 – 07:00". */
export function formatHours(from: number, to: number): string {
  return `${formatHour(from)} – ${formatHour(to)}`;
}

/** Percentage change, signed, as the reports show it ("−20%", "+8%"). */
export function formatDelta(current: number, previous: number): string {
  if (previous === 0) return current === 0 ? '0%' : tr('new');
  const pct = Math.round(((current - previous) / previous) * 100);
  const sign = pct > 0 ? '+' : pct < 0 ? '−' : '';
  return `${sign}${Math.abs(pct)}%`;
}
