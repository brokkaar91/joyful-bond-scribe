import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

import { FALLBACK_PRICES } from '@/config/billing';
import { WEEKLY_REPORT_HOUR, WEEKLY_REPORT_WEEKDAY } from '@/config/constants';
import { EARLY_OPEN_MIN } from '@/lib/hardBlock';
import type { Entitlement } from '@/lib/premium';
import { trialReminder } from '@/lib/trial';
import { planKindOf } from '@/lib/value';
import { getSetting, setSetting } from '@/db/repositories';
import { tr } from '@/i18n';
import { PauseLoopNative } from '@/native/PauseLoopNative';
import { usePermissions } from '@/store/permissions';
import { usePremium } from '@/store/premium';

/**
 * Notifications: nudges (N1), the intention check (P5) and the Sunday weekly
 * report (A7). All local — nothing is scheduled from a server, because there
 * is no server for anything but the circle.
 */

const CHANNEL_NUDGES = 'pauseloop8-nudges';
const CHANNEL_QUIET = 'pauseloop8-quiet';

/** The notification channels, named in the app's language. */
async function ensureChannels(): Promise<void> {
  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync(CHANNEL_NUDGES, {
      name: tr('Nudges'),
      importance: Notifications.AndroidImportance.DEFAULT,
      sound: null,
      vibrationPattern: [0, 120],
      lightColor: '#34D399',
    });
    // The intention timer must not be louder than the thing it interrupts.
    await Notifications.setNotificationChannelAsync(CHANNEL_QUIET, {
      name: tr('Quiet timers'),
      importance: Notifications.AndroidImportance.LOW,
      sound: null,
      vibrationPattern: null,
    });
  }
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
  await registerNudgeActions();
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

/**
 * P5: a quiet check-in when the intention runs out. Returns its id, or null
 * when notifications are not allowed. Use startIntentionCheck in
 * src/services/nudges.ts, which cancels it once the user leaves the app.
 */
export async function scheduleIntentionCheck(appLabel: string, minutes: number): Promise<string | null> {
  try {
    return await Notifications.scheduleNotificationAsync({
      content: {
        title: tr('Your {minutes} minutes are up.', { minutes }),
        body: tr('Still in {app}? No judgment, just checking in.', { app: appLabel }),
        ...(Platform.OS === 'android' ? { channelId: CHANNEL_QUIET } : {}),
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL,
        seconds: Math.max(60, minutes * 60),
      },
    });
  } catch {
    return null;
  }
}

/**
 * The end of a strict block's cooldown (src/services/strictCooldown.ts). It
 * says the app may open, and leaves the choice to open it with the user.
 * Returns its id, or null when notifications are not allowed.
 */
export async function scheduleCooldownDone(appLabel: string, minutes: number, inSeconds: number): Promise<string | null> {
  try {
    return await Notifications.scheduleNotificationAsync({
      content: {
        title: tr('You waited {minutes} minutes.', { minutes }),
        body: tr('{app} may open for {open} minutes now. Still need it? Open {app}.', { app: appLabel, open: EARLY_OPEN_MIN }),
        ...(Platform.OS === 'android' ? { channelId: CHANNEL_NUDGES } : {}),
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL,
        seconds: Math.max(1, Math.round(inSeconds)),
      },
    });
  } catch {
    return null;
  }
}

/**
 * N1 — one nudge, now (`inSeconds` null) or later. The rules for whether to
 * send live in src/lib/nudges.ts and src/services/nudges.ts. Returns its id, or
 * null when notifications are not allowed.
 */
export async function scheduleNudge(params: {
  title: string;
  body: string;
  inSeconds: number | null;
  data: Record<string, string>;
}): Promise<string | null> {
  try {
    return await Notifications.scheduleNotificationAsync({
      content: {
        title: params.title,
        body: params.body,
        categoryIdentifier: 'nudge',
        data: params.data,
        ...(Platform.OS === 'android' ? { channelId: CHANNEL_NUDGES } : {}),
      },
      trigger:
        params.inSeconds === null
          ? null
          : { type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL, seconds: Math.max(1, Math.round(params.inSeconds)) },
    });
  } catch {
    return null;
  }
}

export async function cancelNudge(id: string): Promise<void> {
  await Notifications.cancelScheduledNotificationAsync(id).catch(() => {
    // Already shown or never scheduled.
  });
}

/** The two actions on a nudge: "Take a break" / "5 more min". */
export async function registerNudgeActions(): Promise<void> {
  await Notifications.setNotificationCategoryAsync('nudge', [
    { identifier: 'break', buttonTitle: tr('Take a break') },
    // "5 more min" stays where the user is; "Take a break" opens ScreenLimit.
    { identifier: 'snooze', buttonTitle: tr('5 more min'), options: { opensAppToForeground: false } },
  ]);
}

/** A7 — "Your week is ready", Sunday at 19:00. */
export async function scheduleWeeklyReport(): Promise<void> {
  await cancelWeeklyReport();
  await Notifications.scheduleNotificationAsync({
    identifier: 'weekly-report',
    content: {
      title: tr('Your week is ready.'),
      body: tr('See how your week went, day by day.'),
      data: { url: '/week' },
      ...(Platform.OS === 'android' ? { channelId: CHANNEL_NUDGES } : {}),
    },
    trigger: {
      type: Notifications.SchedulableTriggerInputTypes.WEEKLY,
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
      ...(Platform.OS === 'android' ? { channelId: CHANNEL_NUDGES } : {}),
    },
    trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: new Date(r.at) },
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
    await registerNudgeActions();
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
