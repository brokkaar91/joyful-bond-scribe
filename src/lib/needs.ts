import type { NeedKey } from '@/data/goals';

/**
 * The answers to "What do you need it for?" on the pause, per kind of app:
 * YouTube has no messages to reply to, and a website has no feed of friends.
 * Every list ends with "Just scrolling" (the honest one), and each answer is
 * stored as one of the needs Insights already counts.
 */
export type Need = 'msg' | 'look' | 'watch' | 'task' | 'scroll';

/** Apps where replying to someone is a real reason to open them. */
const MESSAGES = new Set([
  'com.instagram.android',
  'com.zhiliaoapp.musically',
  'com.ss.android.ugc.trill',
  'com.snapchat.android',
  'com.twitter.android',
  'com.facebook.katana',
  'com.facebook.orca',
  'com.linkedin.android',
  'com.reddit.frontpage',
  'com.whatsapp',
  'org.telegram.messenger',
  'com.discord',
  'org.thoughtcrime.securesms',
  'com.bereal.ft',
  'com.instagram.lite',
  'com.instagram.barcelona',
  'com.zhiliaoapp.musically.go',
  'com.facebook.lite',
  'com.tumblr',
  'xyz.blueskyweb.app',
  'org.joinmastodon.android',
  'com.tinder',
  'com.bumble.app',
  'co.hinge.app',
]);

/** Apps you open to watch or listen to one thing. */
const VIDEO = new Set([
  'com.google.android.youtube',
  'tv.twitch.android.app',
  'com.netflix.mediaclient',
  'com.disney.disneyplus',
  'com.amazon.avod.thirdpartyclient',
  'com.spotify.music',
  'com.google.android.apps.youtube.music',
  'com.hbo.hbonow',
  'nl.npo.player',
  'com.videoland.app',
]);

/** Apps you search in: looking something up is the only purposeful reason. */
const LOOKUP = new Set(['com.pinterest', 'com.google.android.googlequicksearchbox']);

export function needsFor(packageName: string, isSite = false): Need[] {
  if (isSite) return ['look', 'scroll'];
  if (MESSAGES.has(packageName)) return ['msg', 'look', 'scroll'];
  if (VIDEO.has(packageName)) return ['watch', 'look', 'scroll'];
  if (LOOKUP.has(packageName)) return ['look', 'scroll'];
  return ['task', 'scroll'];
}

/** What each answer is stored as, so Insights' "Why you reach" keeps working. */
export const NEED_KEY: Record<Need, NeedKey> = {
  msg: 'connection',
  look: 'specific',
  watch: 'specific',
  task: 'specific',
  scroll: 'bored',
};
