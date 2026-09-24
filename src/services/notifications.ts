import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

import { WEEKLY_REPORT_HOUR, WEEKLY_REPORT_WEEKDAY } from '@/config/constants';
import { challengeMoments, type Challenge, type ChallengeMomentId } from '@/lib/challenge';
import { composeNudge, shouldNudge, type NudgeTrigger } from '@/lib/nudges';
import { getSetting, nudgesToday, recordNudge, setSetting } from '@/db/repositories';
import { useSettings } from '@/store/settings';

/**
 * Notifications: nudges (N1), the intention check (P5) and the Sunday weekly
 * report (A7). All local — nothing is scheduled from a server, because there
 * is no server for anything but the circle.
 */

const CHANNEL_NUDGES = 'pauseloop8-nudges';
const CHANNEL_QUIET = 'pauseloop8-quiet';

export async function setupNotifications(): Promise<boolean> {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: false,
      shouldSetBadge: false,
    }),
  });

  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync(CHANNEL_NUDGES, {
      name: 'Nudges',
      importance: Notifications.AndroidImportance.DEFAULT,
      sound: null,
      vibrationPattern: [0, 120],
      lightColor: '#6A4CE0',
    });
    // The intention timer must not be louder than the thing it interrupts.
    await Notifications.setNotificationChannelAsync(CHANNEL_QUIET, {
      name: 'Quiet timers',
      importance: Notifications.AndroidImportance.LOW,
      sound: null,
      vibrationPattern: null,
    });
  }

  const current = await Notifications.getPermissionsAsync();
  if (current.granted) return true;
  const asked = await Notifications.requestPermissionsAsync();
  return asked.granted;
}

/** P5: a quiet check-in when the intention runs out. */
export async function scheduleIntentionCheck(appLabel: string, minutes: number): Promise<void> {
  await Notifications.scheduleNotificationAsync({
    content: {
      title: `Your ${minutes} minutes are up.`,
      body: `Still in ${appLabel}? No judgement — just checking in.`,
      ...(Platform.OS === 'android' ? { channelId: CHANNEL_QUIET } : {}),
    },
    trigger: {
      type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL,
      seconds: Math.max(60, minutes * 60),
    },
  });
}

/**
 * N1 — send a nudge if the rules allow it. Everything about whether to send is
 * decided by `shouldNudge`, which is pure and unit-tested.
 */
export async function maybeSendNudge(params: {
  appLabel: string;
  sessionMinutes: number;
  budgetUsedRatio: number;
  miniGoal?: string | null;
  firstName?: string | null;
}): Promise<NudgeTrigger | null> {
  const settings = useSettings.getState();
  if (!settings.isModuleOn('nudges')) return null;

  const { count, lastSentAt } = await nudgesToday();
  const decision = shouldNudge({
    now: new Date(),
    sessionMinutes: params.sessionMinutes,
    budgetUsedRatio: params.budgetUsedRatio,
    sentToday: count,
    lastSentAt,
    settings: settings.nudges,
  });
  if (!decision.send) return null;

  const { title, body } = composeNudge({
    appLabel: params.appLabel,
    sessionMinutes: params.sessionMinutes,
    miniGoal: params.miniGoal ?? null,
    firstName: params.firstName ?? null,
  });

  await Notifications.scheduleNotificationAsync({
    content: {
      title,
      body,
      categoryIdentifier: 'nudge',
      ...(Platform.OS === 'android' ? { channelId: CHANNEL_NUDGES } : {}),
    },
    trigger: null,
  });
  await recordNudge(decision.trigger);
  return decision.trigger;
}

/** The two actions on a nudge: "Take a break" / "5 more min". */
export async function registerNudgeActions(): Promise<void> {
  await Notifications.setNotificationCategoryAsync('nudge', [
    { identifier: 'break', buttonTitle: 'Take a break' },
    { identifier: 'snooze', buttonTitle: '5 more min' },
  ]);
}

/** A7 — "Your week is ready", Sunday at 19:00. */
export async function scheduleWeeklyReport(): Promise<void> {
  await cancelWeeklyReport();
  await Notifications.scheduleNotificationAsync({
    identifier: 'weekly-report',
    content: {
      title: 'Your week is ready.',
      body: 'Ten minutes of honest numbers, and one thing to try.',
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
      title: 'Screenlimit has stopped watching.',
      body: 'Android switched the service off. Tap to turn it back on.',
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
