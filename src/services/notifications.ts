import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

import { FALLBACK_PRICES } from '@/config/billing';
import { WEEKLY_REPORT_HOUR, WEEKLY_REPORT_WEEKDAY } from '@/config/constants';
import type { Entitlement } from '@/lib/premium';
import { NEVER_ASKED, timeToAskNotifications, type NotificationsAsked } from '@/lib/askNotifications';
import { trialReminder } from '@/lib/trial';
import { planKindOf } from '@/lib/value';
import { getSetting, setSetting } from '@/db/repositories';
import { tr } from '@/i18n';
import { PauseLoopNative } from '@/native/PauseLoopNative';
import { usePermissions } from '@/store/permissions';
import { usePremium } from '@/store/premium';
import { useSettings } from '@/store/settings';

/**
 * Notifications: "1 minute left" while you are in an app, the Sunday weekly
 * report (A7) and the reminder before a free month ends. All local: nothing is
 * scheduled from a server.
 *
 * On Android the channel decides how one looks and sounds. It goes with the
 * trigger, not with the content, or Android uses a loud channel of its own.
 */
const CHANNEL_NEWS = 'pauseloop8-nudges';
const CHANNEL_LAST_MINUTE = 'last-minute';

/** The notification channels, named in the app's language. */
async function ensureChannels(): Promise<void> {
  if (Platform.OS !== 'android') return;
  await Notifications.setNotificationChannelAsync(CHANNEL_NEWS, {
    name: tr('Your week and your plan'),
    importance: Notifications.AndroidImportance.DEFAULT,
    sound: null,
    vibrationPattern: [0, 120],
    lightColor: '#34D399',
  });
  // It has to show over the app that is open, without a sound or a buzz.
  await Notifications.setNotificationChannelAsync(CHANNEL_LAST_MINUTE, {
    name: tr('1 minute left'),
    importance: Notifications.AndroidImportance.HIGH,
    sound: null,
    vibrationPattern: null,
    enableVibrate: false,
  });
  // From the version with separate limits.
  await Notifications.deleteNotificationChannelAsync('pauseloop8-quiet').catch(() => undefined);
}

/**
 * At every start: how our notifications look and sound. It asks for nothing.
 * Without its channel Android would not show a notification as we mean it,
 * also on phones where they are allowed from the start (before Android 13).
 */
export async function prepareNotifications(): Promise<void> {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: false,
      shouldSetBadge: false,
    }),
  });
  await ensureChannels();
}

/**
 * "Allow notifications": Android's own small question. A no there is a no; its
 * settings page opens only when Android no longer asks. True when they are on.
 */
export async function allowNotifications(): Promise<boolean> {
  await prepareNotifications().catch(() => undefined);
  const now = await Notifications.getPermissionsAsync();
  let on = now.granted;
  if (!on && now.canAskAgain) on = (await Notifications.requestPermissionsAsync()).granted;
  else if (!on) await PauseLoopNative.openNotificationSettings();
  // Planned in the setup, but Android drops what it may not show.
  if (on) await scheduleWeeklyReport().catch(() => undefined);
  await usePermissions.getState().refresh();
  return on;
}

/** They are off, and Android's own question would still come up. Never throws. */
export async function canAskNotifications(): Promise<boolean> {
  try {
    const now = await Notifications.getPermissionsAsync();
    return !now.granted && now.canAskAgain;
  } catch {
    return false;
  }
}

const ASKED = 'notificationsOffer';

/** Their minutes just ran out: whether that shield asks "a message next time?" (src/lib/askNotifications.ts). A yes here counts as asked. */
export async function offerNotifications(): Promise<boolean> {
  const [canAsk, asked] = await Promise.all([canAskNotifications(), getSetting<NotificationsAsked>(ASKED, NEVER_ASKED)]);
  if (!timeToAskNotifications({ canAsk, headsUp: useSettings.getState().headsUp, asked })) return false;
  await setSetting(ASKED, { ...asked, shown: asked.shown + 1 });
  return true;
}

/** "Yes, please" on that shield: Android's own question comes up, and ours never does again. True when they are on. */
export async function acceptNotifications(): Promise<boolean> {
  await setSetting(ASKED, { shown: 1, answered: true } satisfies NotificationsAsked);
  return allowNotifications();
}

const LAST_MINUTE_ID = 'last-minute';

/** A minute before the shield is back, over the app they are in. Never throws: without permission there is no message. */
export async function showLastMinute(appLabel: string): Promise<void> {
  await Notifications.scheduleNotificationAsync({
    identifier: LAST_MINUTE_ID,
    content: {
      title: tr('1 more minute of {app}', { app: appLabel }),
      body: tr('Round off in peace. Then your shield is back.'),
      priority: Notifications.AndroidNotificationPriority.HIGH,
    },
    trigger: Platform.OS === 'android' ? { channelId: CHANNEL_LAST_MINUTE } : null,
  }).catch(() => undefined);
}

/** The shield is back, or they left the app: it has nothing left to say. */
export async function hideLastMinute(): Promise<void> {
  await Notifications.dismissNotificationAsync(LAST_MINUTE_ID).catch(() => undefined);
}

/** A7 — "Your week is ready", Sunday at 19:00. */
export async function scheduleWeeklyReport(): Promise<void> {
  await cancelWeeklyReport();
  await Notifications.scheduleNotificationAsync({
    identifier: 'weekly-report',
    content: {
      title: tr('Your week is ready.'),
      body: tr('See who won the race, and what you won back.'),
      data: { url: '/week' },
    },
    trigger: {
      type: Notifications.SchedulableTriggerInputTypes.WEEKLY,
      channelId: CHANNEL_NEWS,
      // expo-notifications counts weekdays from 1 = Sunday.
      weekday: WEEKLY_REPORT_WEEKDAY + 1,
      hour: WEEKLY_REPORT_HOUR,
      minute: 0,
    },
  });
}

export async function cancelWeeklyReport(): Promise<void> {
  await Notifications.cancelScheduledNotificationAsync('weekly-report').catch(() => {
    // Nothing scheduled yet — that is the normal case on a first run.
  });
}

/** Whether a notification from us would be shown at all. */
export async function notificationsAllowed(): Promise<boolean> {
  try {
    return (await Notifications.getPermissionsAsync()).granted;
  } catch {
    return false;
  }
}

/** Notifications on, and then the reminder before the first payment is set. */
export async function allowTrialReminder(e: Entitlement): Promise<void> {
  await allowNotifications();
  await syncTrialReminder(e);
}

const TRIAL_ID = 'trial-reminder';

/**
 * The reminder two days before a free trial turns into a payment. It follows
 * what the store says and nothing else: canceled in Google Play and it is
 * gone, taken up again and it is back, on a new phone it is set there too.
 */
export async function syncTrialReminder(e: Entitlement): Promise<void> {
  await Notifications.cancelScheduledNotificationAsync(TRIAL_ID).catch(() => undefined);
  // The price in the buyer's own currency, kept when they started the trial.
  const plan = planKindOf(e.productId) === 'student' ? 'student' : 'yearly';
  const r = trialReminder(e, (await getSetting('trialPrice', '')) || FALLBACK_PRICES[plan].price, Date.now());
  if (!r) return;
  await Notifications.scheduleNotificationAsync({
    identifier: TRIAL_ID,
    content: {
      title: r.title,
      body: r.body,
      data: { url: '/settings/subscription' },
    },
    trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: new Date(r.at), channelId: CHANNEL_NEWS },
  });
}

/**
 * The 7-day challenge left the app on 2026-12-23. A phone that still had one
 * drops its check-ins once; a tap on one already shown opens Insights below.
 */
export async function dropChallenge(): Promise<void> {
  if ((await getSetting<unknown>('challenge', null)) === null) return;
  for (const id of ['day1', 'day3', 'result']) {
    await Notifications.cancelScheduledNotificationAsync(`challenge-${id}`).catch(() => undefined);
  }
  await setSetting('challenge', null);
}

/**
 * Scheduled notifications keep the words they were scheduled with. After a
 * change of language, write the ones still waiting again in the new one.
 */
export async function rescheduleForLanguage(): Promise<void> {
  try {
    const scheduled = await Notifications.getAllScheduledNotificationsAsync();
    const ids = new Set(scheduled.map((n) => n.identifier));
    await ensureChannels();
    if (ids.has('weekly-report')) await scheduleWeeklyReport();
    if (ids.has(TRIAL_ID)) await syncTrialReminder(usePremium.getState().entitlement);
  } catch {
    // Without notifications there is nothing to rewrite.
  }
}

/**
 * A tap on one of our notifications opens the screen it is about. Returns a
 * function that stops listening.
 */
export function openNotificationTargets(open: (url: string) => void): () => void {
  const handle = async (response: Notifications.NotificationResponse | null) => {
    if (!response || response.actionIdentifier !== Notifications.DEFAULT_ACTION_IDENTIFIER) return;
    // Android keeps handing back the last tap on every start; open it once.
    const id = `${response.notification.request.identifier}@${response.notification.date}`;
    if ((await getSetting<string>('lastNotificationOpened', '')) === id) return;
    await setSetting('lastNotificationOpened', id);
    const url = response.notification.request.content.data?.url;
    if (typeof url === 'string' && url.startsWith('/')) open(url === '/challenge' ? '/week' : url);
  };
  // The tap that started the app, then every tap while it runs. Where the
  // native side is missing (a web preview) there is nothing to open.
  try {
    void Notifications.getLastNotificationResponseAsync()
      .then(handle)
      .catch(() => undefined);
    const sub = Notifications.addNotificationResponseReceivedListener((r) => void handle(r));
    return () => sub.remove();
  } catch {
    return () => undefined;
  }
}
