import { getDb } from '@/db';
import { getBudget, getSetting, listApps, loadLabArms, setSetting } from '@/db/repositories';
import { dayKey } from '@/lib/day';
import { timeBackFromTimers } from '@/lib/appTimers';
import { foregroundIntervals, sumPackages, type DayUsage } from '@/lib/usage';
import { buildWeekStory, keyStart, type SpentOn, type StoryInput, type WeekStory } from '@/lib/weekStory';
import { PauseLoopNative } from '@/native/PauseLoopNative';
import * as systemUsage from '@/services/usage';
import { useSettings } from '@/store/settings';

/**
 * Gathers the week for the story (src/lib/weekStory.ts) from Android's usage
 * log and ScreenLimit's own tables. The chosen apps only, the same seven
 * complete days as the weekly report. Nothing leaves the phone.
 */

const DAY_MS = 24 * 60 * 60 * 1000;
const WEEK_AVERAGES = 'weekAverages';
const spentKey = (firstDay: string) => `spentOn:${firstDay}`;

function chosenTotals(days: DayUsage[], chosen: ReadonlySet<string>) {
  return days.map((d) => ({ key: d.key, total: sumPackages(d, chosen) }));
}

/** Opens a day of the chosen apps from Android's own counts; null when it gave none for these days. */
function opensPerDay(days: DayUsage[], chosen: ReadonlySet<string>): number | null {
  const counted = days.filter((d) => d.opens && d.total > 0);
  if (counted.length === 0) return null;
  const sum = counted.reduce((acc, d) => acc + [...chosen].reduce((n, pkg) => n + (d.opens?.[pkg] ?? 0), 0), 0);
  return Math.round(sum / counted.length);
}

function minutesOf(days: DayUsage[], pkg: string): number {
  return Math.round(days.reduce((acc, d) => acc + (d.perPackage[pkg] ?? 0), 0));
}

/** Daily averages per earlier week since the start: kept on the phone, filled from Android's log while it still has them. */
async function weekHistory(days28: DayUsage[], chosen: ReadonlySet<string>, startedAt: number): Promise<{ week: string; avg: number }[]> {
  const stored = await getSetting<Record<string, number>>(WEEK_AVERAGES, {});
  const firstFull = keyStart(dayKey(new Date(startedAt))) + DAY_MS;
  for (let w = 0; w < 4; w++) {
    const block = days28.slice(w * 7, w * 7 + 7);
    const first = block[0];
    // A week with days before ScreenLimit is "before", not a ScreenLimit week.
    if (!first || keyStart(first.key) < firstFull) continue;
    const totals = chosenTotals(block, chosen).map((d) => d.total);
    stored[first.key] = Math.round(totals.reduce((a, b) => a + b, 0) / 7);
  }
  await setSetting(WEEK_AVERAGES, stored);
  return Object.entries(stored)
    .map(([week, avg]) => ({ week, avg }))
    .sort((a, b) => a.week.localeCompare(b.week));
}

export async function loadWeekStory(now = new Date()): Promise<WeekStory> {
  const settings = useSettings.getState();
  const [days28, apps] = await Promise.all([systemUsage.completeDays(28, now), listApps()]);
  const chosen = new Set(apps.filter((a) => a.selected).map((a) => a.package));
  const thisWeek = days28.slice(21);
  const previous = days28.slice(14, 21);
  const first = thisWeek[0]?.key ?? dayKey(now);
  const end = keyStart(thisWeek[thisWeek.length - 1]?.key ?? first) + DAY_MS;

  const { events, ignored } = await PauseLoopNative.getUsageEvents(new Date(keyStart(first)), new Date(end));
  const intervals = foregroundIntervals(events, keyStart(first), end, ignored).filter((iv) => chosen.has(iv.pkg));

  const db = getDb();
  const range = [first, dayKey(new Date(end))];
  const pauses = await db.getFirstAsync<{ total: number; letGo: number }>(
    `SELECT COUNT(*) AS total, SUM(CASE WHEN outcome IN ('let-go','alternative') THEN 1 ELSE 0 END) AS letGo
       FROM pauses WHERE day_key >= ? AND day_key < ? AND outcome IS NOT NULL AND outcome != 'blocked'`,
    range,
  );
  const ai = await db.getFirstAsync<{ thoughtFirst: number; solved: number }>(
    `SELECT SUM(CASE WHEN alternative = 'thought-first' THEN 1 ELSE 0 END) AS thoughtFirst,
            SUM(CASE WHEN alternative = 'thought-first' AND outcome = 'let-go' THEN 1 ELSE 0 END) AS solved
       FROM pauses p JOIN apps a ON a.package = p.package
      WHERE a.category = 'ai' AND p.day_key >= ? AND p.day_key < ? AND p.outcome IS NOT NULL AND p.outcome != 'blocked'`,
    range,
  );
  const feed = await db.getFirstAsync<{ n: number }>('SELECT COUNT(*) AS n FROM feed_skips WHERE day_key >= ? AND day_key < ?', range);
  const scrolls = await db.getFirstAsync<{ n: number }>(
    "SELECT COUNT(*) AS n FROM doomscroll_sessions WHERE outcome = 'stopped' AND day_key >= ? AND day_key < ?",
    range,
  );

  const before = settings.baseline
    ? [...chosen].reduce((sum, pkg) => sum + (settings.baseline!.perAppDailyMinutes[pkg] ?? 0), 0)
    : 0;
  const history = (await weekHistory(days28, chosen, settings.startedAt)).filter((w) => w.week < first);
  const goal = settings.baseline ? timeBackFromTimers(settings.appTimers, settings.baseline.perAppDailyMinutes, settings.age).weekly : 0;

  const input: StoryInput = {
    days: chosenTotals(thisWeek, chosen),
    previousDays: chosenTotals(previous, chosen),
    intervals,
    limitMin: await getBudget(),
    beforeDaily: before,
    pauses: { total: pauses?.total ?? 0, letGo: pauses?.letGo ?? 0 },
    feedSkips: feed?.n ?? 0,
    scrollsStopped: scrolls?.n ?? 0,
    ai: { thoughtFirst: ai?.thoughtFirst ?? 0, solvedAlone: ai?.solved ?? 0 },
    // No "which pause worked" slide while the lab is off.
    labArms: settings.isModuleOn('lab') ? await loadLabArms() : [],
    history,
    goalWeekly: goal,
    age: settings.age,
    spentOn: await getSetting<SpentOn[]>(spentKey(first), []),
    apps: apps
      .filter((a) => a.selected)
      .map((a) => ({ pkg: a.package, label: a.label, minutes: minutesOf(thisWeek, a.package), previous: minutesOf(previous, a.package) })),
    opensPerDay: { now: opensPerDay(thisWeek, chosen), previous: opensPerDay(previous, chosen) },
  };
  return buildWeekStory(input);
}

/** An example week for previews and the web build, so the story can be seen without data. */
export function exampleWeekStory(): WeekStory {
  const keys = ['2026-09-28', '2026-09-29', '2026-09-30', '2026-10-01', '2026-10-02', '2026-10-03', '2026-10-04'];
  const at = (k: string, h: number, m = 0) => keyStart(k) + (h * 60 + m) * 60_000;
  const intervals = [
    { pkg: 'com.instagram.android', start: at(keys[5]!, 21, 14), end: at(keys[5]!, 22, 3) },
    ...keys.flatMap((k, d) =>
      [7, 8, 12, 13, 17, 18, 20, 21, 22, 22, 23].slice(0, [8, 7, 5, 9, 7, 11, 5][d]).map((h, i) => ({
        pkg: i % 2 ? 'com.zhiliaoapp.musically' : 'com.instagram.android',
        start: at(k, h, (i * 7) % 50),
        end: at(k, h, (i * 7) % 50) + (i % 3 === 0 ? 40_000 : (d < 5 && h === 22 ? 22 : 6) * 60_000),
      })),
    ),
  ];
  return buildWeekStory({
    days: keys.map((key, i) => ({ key, total: [102, 98, 71, 105, 98, 120, 64][i]! })),
    previousDays: keys.map((key, i) => ({ key, total: [130, 118, 125, 140, 110, 150, 102][i]! })),
    intervals,
    limitMin: 105,
    beforeDaily: 165,
    pauses: { total: 41, letGo: 27 },
    feedSkips: 23,
    scrollsStopped: 6,
    ai: { thoughtFirst: 7, solvedAlone: 4 },
    labArms: [
      { id: 'breathing8', alpha: 19, beta: 8 },
      { id: 'needFirst', alpha: 7, beta: 6 },
      { id: 'factFirst', alpha: 4, beta: 6 },
    ],
    history: [
      { week: '2026-09-07', avg: 148 },
      { week: '2026-09-14', avg: 131 },
      { week: '2026-09-21', avg: 125 },
    ],
    goalWeekly: 210,
    age: 22,
    spentOn: [],
    apps: [
      { pkg: 'com.instagram.android', label: 'Instagram', minutes: 302, previous: 380 },
      { pkg: 'com.zhiliaoapp.musically', label: 'TikTok', minutes: 216, previous: 260 },
      { pkg: 'com.google.android.youtube', label: 'YouTube', minutes: 98, previous: 92 },
      { pkg: 'com.snapchat.android', label: 'Snapchat', minutes: 42, previous: 143 },
    ],
    opensPerDay: { now: 31, previous: 37 },
  });
}
