import { getDb } from '@/db';
import { getBudget, getSetting, listApps, loadLabArms } from '@/db/repositories';
import { dayKey } from '@/lib/day';
import { limitedApps, timeBackFromTimers, timersOf, timersTotal } from '@/lib/appTimers';
import { foregroundIntervals, fullDaysSince, sumPackages, type DayUsage } from '@/lib/usage';
import { buildWeekStory, keyStart, weekHistory, type SpentOn, type StoryDay, type StoryInput, type WeekStory } from '@/lib/weekStory';
import { PauseLoopNative } from '@/native/PauseLoopNative';
import * as systemUsage from '@/services/usage';
import { activeApps } from '@/lib/premium';
import { dealMode } from '@/store/deal';
import { isPremium } from '@/store/premium';
import { useSettings } from '@/store/settings';

/**
 * Gathers the week for the story (src/lib/weekStory.ts) from Android's usage
 * log and ScreenLimit's own tables. The chosen apps only, the same seven
 * complete days as the weekly report. Nothing leaves the phone.
 */

const DAY_MS = 24 * 60 * 60 * 1000;
/** This week, the one before, and up to eleven earlier ones for the trend. */
const WEEKS = 13;
const spentKey = (firstDay: string) => `spentOn:${firstDay}`;

function storyDays(days: DayUsage[], chosen: ReadonlySet<string>, limited: ReadonlySet<string>, startedAt: number): StoryDay[] {
  const ours = new Set(fullDaysSince(days, startedAt).map((d) => d.key));
  return days.map((d) => ({
    key: d.key,
    total: sumPackages(d, chosen),
    limited: sumPackages(d, limited),
    measured: d.total > 0,
    counts: ours.has(d.key),
  }));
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

export async function loadWeekStory(now = new Date()): Promise<WeekStory> {
  const settings = useSettings.getState();
  const [all, apps] = await Promise.all([systemUsage.completeDays(WEEKS * 7, now), listApps()]);
  // Free, the week is about the free app; with Premium about all of them.
  const chosen = activeApps(apps, isPremium(), settings.baseline?.perAppDailyMinutes ?? {}, settings.freeApp);
  const limited = limitedApps(chosen, settings.appTimers);
  const timers = timersOf(settings.appTimers, chosen);
  const thisWeek = all.slice(-7);
  const previous = all.slice(-14, -7);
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
  const scrolls = await db.getFirstAsync<{ n: number }>(
    "SELECT COUNT(*) AS n FROM doomscroll_sessions WHERE outcome = 'stopped' AND day_key >= ? AND day_key < ?",
    range,
  );

  const before = settings.baseline
    ? [...chosen].reduce((sum, pkg) => sum + (settings.baseline!.perAppDailyMinutes[pkg] ?? 0), 0)
    : 0;
  const history = weekHistory(all.slice(0, -7), chosen, settings.startedAt);
  const goal = settings.baseline ? timeBackFromTimers(timers, settings.baseline.perAppDailyMinutes, settings.age).weekly : 0;

  const input: StoryInput = {
    days: storyDays(thisWeek, chosen, limited, settings.startedAt),
    previousDays: storyDays(previous, chosen, limited, settings.startedAt),
    intervals,
    // One agreement per app counts turns, not minutes.
    limitMin: dealMode() ? 0 : timersTotal(timers) || (Object.keys(settings.appTimers).length > 0 ? 0 : await getBudget()),
    beforeDaily: before,
    pauses: { total: pauses?.total ?? 0, letGo: pauses?.letGo ?? 0 },
    scrollsStopped: scrolls?.n ?? 0,
    ai: { thoughtFirst: ai?.thoughtFirst ?? 0, solvedAlone: ai?.solved ?? 0 },
    // No "which pause worked" slide while the lab is off.
    labArms: settings.isModuleOn('lab') ? await loadLabArms() : [],
    history,
    goalWeekly: goal,
    age: settings.age,
    spentOn: await getSetting<SpentOn[]>(spentKey(first), []),
    apps: apps
      .filter((a) => chosen.has(a.package))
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
