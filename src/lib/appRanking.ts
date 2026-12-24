/**
 * The apps step as one list by time (Geoff, 2026-10-13: design AK4). The apps
 * that pull most come first, the top few switched on for you; everything else
 * waits under "Show apps you hardly use". Chat, e-mail and calls are never
 * switched on for you and never on top. Pure, so it is tested without React
 * Native.
 */

export type RankedApp = {
  packageName: string;
  label: string;
  dailyMinutes: number;
  /** Social, video, games, shopping, news, browsers: not chat, mail or tools. */
  pulls: boolean;
  /** One of the scrollers ScreenLimit knows by name. */
  known: boolean;
};

/** How many apps the list shows before "Show apps you hardly use". */
export const TOP_COUNT = 5;
/** How many apps are switched on for you: what the free version pauses. */
export const PRESELECT_COUNT = 3;

/** Most used first; then the known scrollers; then by name. */
export function byTime<T extends RankedApp>(apps: T[]): T[] {
  return [...apps].sort(
    (a, b) => b.dailyMinutes - a.dailyMinutes || Number(b.known) - Number(a.known) || a.label.localeCompare(b.label),
  );
}

/**
 * The apps switched on for you: the most-used apps that pull, used at least a
 * minute a day. With nothing measured (usage access not given yet, or a new
 * phone), the known scrollers on the phone.
 */
export function preselect(apps: RankedApp[], count = PRESELECT_COUNT): Set<string> {
  const measured = apps.some((a) => a.dailyMinutes > 0);
  const pool = byTime(apps).filter((a) => a.pulls && (measured ? a.dailyMinutes >= 1 : a.known));
  return new Set(pool.slice(0, count).map((a) => a.packageName));
}

/**
 * Most relevant first: apps that pull before chat, mail and tools, the
 * scrollers ScreenLimit knows before other apps, then by time (Geoff,
 * 2026-10-13: "op relevantie gesorteerd", so a busy Gmail never leads).
 */
export function byRelevance<T extends RankedApp>(apps: T[]): T[] {
  return [...apps].sort(
    (a, b) =>
      Number(b.pulls) - Number(a.pulls) ||
      Number(b.known) - Number(a.known) ||
      b.dailyMinutes - a.dailyMinutes ||
      a.label.localeCompare(b.label),
  );
}

/**
 * The list on screen: on top the apps that pull most (and any app switched on
 * further down, so a choice never hides); the rest folded away, most relevant first.
 */
export function splitTop<T extends RankedApp>(apps: T[], selected: ReadonlySet<string>, count = TOP_COUNT): { top: T[]; rest: T[] } {
  const sorted = byTime(apps);
  const measured = apps.some((a) => a.dailyMinutes > 0);
  const lead = sorted.filter((a) => a.pulls && (measured ? a.dailyMinutes >= 1 : a.known)).slice(0, count);
  const onTop = new Set(lead.map((a) => a.packageName));
  for (const a of sorted) if (selected.has(a.packageName)) onTop.add(a.packageName);
  return {
    top: sorted.filter((a) => onTop.has(a.packageName)),
    rest: byRelevance(sorted.filter((a) => !onTop.has(a.packageName))),
  };
}

/** What was typed in the search. An iPhone keeps some names to itself; then the app's id has to do ("com.king.candycrushsaga"). */
export function answersTo(app: RankedApp, query: string): boolean {
  const q = query.trim().toLowerCase();
  return app.label ? app.label.toLowerCase().includes(q) : app.packageName.toLowerCase().includes(q.replace(/[^\p{L}\p{N}]/gu, ''));
}

/** Minutes a day in the apps switched on. */
export function selectedMinutes(apps: RankedApp[], selected: ReadonlySet<string>): number {
  return apps.reduce((sum, a) => sum + (selected.has(a.packageName) ? a.dailyMinutes : 0), 0);
}
