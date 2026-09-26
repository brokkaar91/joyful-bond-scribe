import { tr } from '@/i18n';

/**
 * F1 — Feed filter rules (SPEC.md §6).
 *
 * These rules ship IN THE APP and are updated through app updates. There is no
 * server, so there is nothing to update them remotely — a deliberate trade for
 * the privacy promise.
 *
 * Each surface is identified by view ids / content descriptions that the
 * accessibility service matches, and only for the package it belongs to.
 */
export type FeedSurface = {
  key: 'reels' | 'shorts' | 'explore' | 'for-you' | 'home-feed';
  label: string;
  description: string;
  /** True for surfaces the user must keep — shown but never switchable. */
  alwaysOn?: boolean;
  /** Substrings we look for in view ids or content descriptions. */
  matchers: string[];
};

export type FeedFilterApp = {
  packageName: string;
  label: string;
  surfaces: FeedSurface[];
};

export const FEED_FILTER_APPS: FeedFilterApp[] = [
  {
    packageName: 'com.instagram.android',
    label: 'Instagram',
    surfaces: [
      {
        key: 'reels',
        label: 'Reels',
        get description() { return tr('Endless short videos'); },
        matchers: ['clips_viewer', 'reel_viewer', 'tab_reels', 'Reels'],
      },
      {
        key: 'explore',
        get label() { return tr('Explore'); },
        get description() { return tr('Suggested posts'); },
        matchers: ['explore_grid', 'tab_search', 'Explore'],
      },
      {
        key: 'home-feed',
        get label() { return tr('Home feed'); },
        get description() { return tr('Posts from people you follow'); },
        matchers: ['feed_recycler_view', 'tab_feed'],
      },
    ],
  },
  {
    packageName: 'com.google.android.youtube',
    label: 'YouTube',
    surfaces: [
      {
        key: 'shorts',
        label: 'Shorts',
        get description() { return tr('Endless short videos'); },
        matchers: ['reel_recycler', 'shorts_container', 'Shorts'],
      },
      {
        key: 'home-feed',
        get label() { return tr('Home feed'); },
        get description() { return tr('Recommended videos'); },
        matchers: ['browse_items_fragment', 'tab_home'],
      },
    ],
  },
  {
    packageName: 'com.zhiliaoapp.musically',
    label: 'TikTok',
    surfaces: [
      {
        key: 'for-you',
        get label() { return tr('For You feed'); },
        get description() { return tr('The endless feed'); },
        matchers: ['feed_container', 'For You'],
      },
    ],
  },
];

/**
 * Surfaces we never touch, whatever the user switches on: the parts of these
 * apps people actually need. Messaging is the reason feed-only blocking is
 * easier to stick with than blocking the whole app.
 */
export function neverFilteredLabels(): string[] {
  return [tr('Messages'), tr('Search'), tr('Profiles'), tr('Notifications')];
}

export function appByPackage(packageName: string): FeedFilterApp | undefined {
  return FEED_FILTER_APPS.find((a) => a.packageName === packageName);
}
