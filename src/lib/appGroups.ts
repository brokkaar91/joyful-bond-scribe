import { AI_PACKAGES, BROWSER_PACKAGES, MESSAGING_PACKAGES, SCROLL_PACKAGES, SHOPPING_PACKAGES, VIDEO_PACKAGES, WORK_PACKAGES } from '@/data/apps';
import { tr } from '@/i18n';
import type { RankedApp } from '@/lib/appRanking';

/**
 * The groups every app list is sorted into, like the Play Store and the
 * blockers people know (AppBlock's "Social media, Games, Entertainment…").
 * Well-known apps go by our own lists; any other app by the category Android
 * itself reports for it (ApplicationInfo.category); the rest is "Other".
 */
export type AppGroupKey =
  | 'social'
  | 'video'
  | 'games'
  | 'ai'
  | 'shopping'
  | 'news'
  | 'messaging'
  | 'browsers'
  | 'productivity'
  | 'other';

export const GROUP_ORDER: AppGroupKey[] = [
  'social',
  'video',
  'games',
  'ai',
  'shopping',
  'news',
  'messaging',
  'browsers',
  'productivity',
  'other',
];

export const GROUP_META: Record<AppGroupKey, { label: string; icon: 'msg' | 'tv' | 'game' | 'bulb' | 'bag' | 'book' | 'globe' | 'cal' | 'bars' }> = {
  social: { get label() { return tr('Social media'); }, icon: 'msg' },
  video: { get label() { return tr('Video & music'); }, icon: 'tv' },
  games: { get label() { return tr('Games'); }, icon: 'game' },
  ai: { get label() { return tr('AI'); }, icon: 'bulb' },
  shopping: { get label() { return tr('Shopping'); }, icon: 'bag' },
  news: { get label() { return tr('News & reading'); }, icon: 'book' },
  messaging: { get label() { return tr('Messaging'); }, icon: 'msg' },
  browsers: { get label() { return tr('Browsers'); }, icon: 'globe' },
  productivity: { get label() { return tr('Productivity'); }, icon: 'cal' },
  other: { get label() { return tr('Other'); }, icon: 'bars' },
};

/** Android's ApplicationInfo.CATEGORY_* values. */
const ANDROID_CATEGORY: Record<number, AppGroupKey> = {
  0: 'games',
  1: 'video', // audio
  2: 'video',
  3: 'other', // image
  4: 'social',
  5: 'news',
  6: 'other', // maps
  7: 'productivity',
};

/** Groups whose apps pull: not chat or e-mail, not AI (Think first has its own step), not tools. */
export const PULL_GROUPS: AppGroupKey[] = ['social', 'video', 'games', 'shopping', 'news', 'browsers'];

export function groupFor(packageName: string, androidCategory?: number): AppGroupKey {
  if (packageName in AI_PACKAGES) return 'ai';
  if (packageName in VIDEO_PACKAGES) return 'video';
  if (packageName in MESSAGING_PACKAGES) return 'messaging';
  if (packageName in WORK_PACKAGES) return 'productivity';
  if (packageName in SCROLL_PACKAGES) return 'social';
  if (packageName in SHOPPING_PACKAGES) return 'shopping';
  if ((BROWSER_PACKAGES as readonly string[]).includes(packageName)) return 'browsers';
  if (androidCategory !== undefined && androidCategory in ANDROID_CATEGORY) return ANDROID_CATEGORY[androidCategory]!;
  return 'other';
}

export type PickerApp = { packageName: string; label: string };

/**
 * Any list of apps as the ranked list wants it: how long each is used, whether
 * it pulls (social, video, games…, not chat, mail or tools) and whether
 * ScreenLimit knows it as a scroller.
 */
export function toRanked(
  apps: PickerApp[],
  minutes: Record<string, number>,
  categories: Record<string, number> = {},
): RankedApp[] {
  return apps.map((app) => ({
    packageName: app.packageName,
    label: app.label,
    dailyMinutes: minutes[app.packageName] ?? 0,
    known: app.packageName in SCROLL_PACKAGES,
    pulls: PULL_GROUPS.includes(groupFor(app.packageName, categories[app.packageName])),
  }));
}

export type AppGroup<T extends PickerApp> = { key: AppGroupKey; apps: T[] };

/**
 * The apps in their groups, in GROUP_ORDER, each group most used first (then
 * by name). Empty groups are left out; `query` keeps only names that contain it.
 */
export function groupApps<T extends PickerApp>(
  apps: T[],
  opts: { categories?: Record<string, number>; minutes?: Record<string, number>; query?: string } = {},
): AppGroup<T>[] {
  const q = (opts.query ?? '').trim().toLowerCase();
  const minutes = opts.minutes ?? {};
  const byGroup = new Map<AppGroupKey, T[]>();
  for (const app of apps) {
    if (q && !app.label.toLowerCase().includes(q)) continue;
    const key = groupFor(app.packageName, opts.categories?.[app.packageName]);
    const list = byGroup.get(key) ?? [];
    list.push(app);
    byGroup.set(key, list);
  }
  return GROUP_ORDER.filter((key) => byGroup.has(key)).map((key) => ({
    key,
    apps: byGroup
      .get(key)!
      .sort(
        (a, b) =>
          (minutes[b.packageName] ?? 0) - (minutes[a.packageName] ?? 0) || a.label.localeCompare(b.label),
      ),
  }));
}
