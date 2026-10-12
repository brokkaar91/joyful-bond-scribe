import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

import { FALLBACK_PRICES } from '@/config/billing';
import { WEEKLY_REPORT_HOUR, WEEKLY_REPORT_WEEKDAY } from '@/config/constants';
import { challengeMoments, type Challenge, type ChallengeMomentId } from '@/lib/challenge';
import { EARLY_OPEN_MIN } from '@/lib/hardBlock';
import { getSetting, setSetting } from '@/db/repositories';
import { tr } from '@/i18n';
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

export async function setupNotifications(): Promise<boolean> {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: false,
      shouldSetBadge: false,
    }),
  });

  await ensureChannels();

  const current = await Notifications.getPermissionsAsync();
  if (current.granted) return true;
  const asked = await Notifications.requestPermissionsAsync();
  return asked.granted;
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
        body: tr('Still in {app}? No judgement — just checking in.', { app: appLabel }),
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
      body: tr('Ten minutes of honest numbers, and one thing to try.'),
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

/**
 * HealthCheck: the accessibility service can be switched off by an OS update or
 * an aggressive OEM. When that happens the app must say so rather than quietly
 * stop working (SPEC.md "Native layer").
 */
export async function notifyServiceStopped(): Promise<void> {
  await Notifications.scheduleNotificationAsync({
    content: {
      title: tr('ScreenLimit has stopped watching.'),
      body: tr('Android switched the service off. Tap to turn it back on.'),
      ...(Platform.OS === 'android' ? { channelId: CHANNEL_NUDGES } : {}),
    },
    trigger: null,
  });
}

/**
 * Detox Together: the morning note about yesterday in the league, shown at
 * once. The caller (src/services/detoxMorning.ts) makes sure it is morning.
 */
export async function notifyDetoxMorning(title: string, body: string): Promise<void> {
  await Notifications.scheduleNotificationAsync({
    identifier: 'detox-morning',
    content: {
      title,
      body,
      data: { url: '/detox' },
      ...(Platform.OS === 'android' ? { channelId: CHANNEL_NUDGES } : {}),
    },
    trigger: null,
  });
}

const CHALLENGE_IDS: ChallengeMomentId[] = ['day1', 'day3', 'reminder', 'result'];

/**
 * The 7-day challenge: a check-in on day 1 and 3, the reminder two days before
 * a free trial turns into a payment, and the result on day 7. All local.
 */
export async function scheduleChallenge(challenge: Challenge, yearlyPrice: string): Promise<void> {
  await cancelChallenge();
  // Kept so the texts can be written again in another language.
  await setSetting('challengePrice', yearlyPrice);
  for (const m of challengeMoments(challenge, new Date(), yearlyPrice)) {
    await Notifications.scheduleNotificationAsync({
      identifier: `challenge-${m.id}`,
      content: {
        title: m.title,
        body: m.body,
        data: { url: '/challenge' },
        ...(Platform.OS === 'android' ? { channelId: CHANNEL_NUDGES } : {}),
      },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: m.at },
    });
  }
}

export async function cancelChallenge(): Promise<void> {
  for (const id of CHALLENGE_IDS) {
    await Notifications.cancelScheduledNotificationAsync(`challenge-${id}`).catch(() => {
      // Not scheduled: nothing to cancel.
    });
  }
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
    const challenge = usePremium.getState().challenge;
    if (challenge && CHALLENGE_IDS.some((id) => ids.has(`challenge-${id}`))) {
      await scheduleChallenge(challenge, (await getSetting('challengePrice', '')) || FALLBACK_PRICES.yearly.price);
    }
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
    if (typeof url === 'string' && url.startsWith('/')) open(url);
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
