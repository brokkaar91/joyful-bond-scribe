/** Human-readable durations, matching the copy in the designs. */

/** 65 → "1h 5m", 48 → "48 min", 120 → "2h". */
export function formatMinutes(min: number): string {
  const m = Math.max(0, Math.round(min));
  const h = Math.floor(m / 60);
  const r = m % 60;
  if (h === 0) return `${r} min`;
  return r ? `${h}h ${r}m` : `${h}h`;
}

/** The long form used in headline numbers: "3h 53m", "40m". */
export function formatDuration(min: number): string {
  const m = Math.max(0, Math.round(min));
  const h = Math.floor(m / 60);
  const r = m % 60;
  return h === 0 ? `${r}m` : `${h}h ${r}m`;
}

/** Budget labels on the O4 chips: 30 → "30 min", 60 → "1 hour", 120 → "2 hours". */
export function formatBudgetLabel(min: number): string {
  if (min < 60) return `${min} min`;
  const h = min / 60;
  return `${h} ${h === 1 ? 'hour' : 'hours'}`;
}

/** "3rd time today" for the app chip on a pause. */
export function ordinal(n: number): string {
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

/** "23:48", always 24-hour — the app is for NL and Flanders. */
export function formatClock(date: Date): string {
  const h = String(date.getHours()).padStart(2, '0');
  const m = String(date.getMinutes()).padStart(2, '0');
  return `${h}:${m}`;
}

/** Percentage change, signed, as the reports show it ("−20%", "+8%"). */
export function formatDelta(current: number, previous: number): string {
  if (previous === 0) return current === 0 ? '0%' : 'new';
  const pct = Math.round(((current - previous) / previous) * 100);
  const sign = pct > 0 ? '+' : pct < 0 ? '−' : '';
  return `${sign}${Math.abs(pct)}%`;
}
