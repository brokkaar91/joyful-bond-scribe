import * as Notifications from 'expo-notifications';

import { nudgeSentToday, nudgesToday, recordNudge } from '@/db/repositories';
import { tr } from '@/i18n';
import { limitedApps, limitFor } from '@/lib/appTimers';
import { formatDuration } from '@/lib/format';
import { composeNudge, planSessionNudge, shouldBudgetNudge } from '@/lib/nudges';
import { sumPackages } from '@/lib/usage';
import { cancelNudge, scheduleIntentionCheck, scheduleNudge } from '@/services/notifications';
import * as systemUsage from '@/services/usage';
import { useSettings } from '@/store/settings';
import { useUsage } from '@/store/usage';

/**
 * N1 nudges (SPEC.md §5). The session nudge is scheduled when the user is in a
 * chosen app — opened without a pause, or with "Open anyway" — and cancelled
 * the moment they leave it or the screen goes off, so it only reaches someone
 * who is really still scrolling. The budget nudge goes out on opening.
 */

const SNOOZE_MIN = 5;

type Pending = { packageName: string; label: string; id: string; fireAt: number };
let pending: Pending | null = null;

// Opening and leaving arrive close together; handle them strictly in order.
let queue: Promise<void> = Promise.resolve();
function inOrder(task: () => Promise<void>): Promise<void> {
  queue = queue.then(task).catch(() => undefined);
  return queue;
}

/** Close the running session: cancel its nudge, or count it if it went out. */
async function settle(now: number): Promise<void> {
  const p = pending;
  if (!p) return;
  pending = null;
  if (now >= p.fireAt) await recordNudge('session', new Date(p.fireAt));
  else await cancelNudge(p.id);
}

/** Any app switch, or the screen going off (`packageName` null). */
export function nudgeOnSwitch(packageName: string | null, now = Date.now()): Promise<void> {
  return inOrder(async () => {
    if (pending && pending.packageName !== packageName) await settle(now);
  });
}

/** The user is in a chosen app now. Staying in it keeps the same session. */
export function startNudgeSession(packageName: string, label: string, now = Date.now()): Promise<void> {
  return inOrder(async () => {
    if (pending?.packageName === packageName) return;
    await settle(now);

    const settings = useSettings.getState();
    if (!settings.isModuleOn('nudges')) return;
    const at = new Date(now);

    // The budget nudge, once a day, on opening.
    const usage = useUsage.getState();
    const limit = limitFor(packageName, settings.appTimers, usage.budgetMin);
    if (settings.isModuleOn('budget') && limit) {
      // Against the app's own minutes, once a day per app; on an old install
      // with one total, the chosen apps together.
      const own = limit.scope === 'app';
      const today = await systemUsage.today(at);
      const chosen = limitedApps(usage.apps.filter((a) => a.selected).map((a) => a.package), settings.appTimers);
      const usedMin = own ? (today.perPackage[packageName] ?? 0) : sumPackages(today, chosen);
      const limitMin = limit.min;
      const key = own ? `budget80:${packageName}` : 'budget80';
      const sent = await nudgesToday(at);
      const send = shouldBudgetNudge({
        now: at,
        usedMin,
        budgetMin: limitMin,
        sentToday: sent.count,
        lastSentAt: sent.lastSentAt,
        budgetNudgeSentToday: await nudgeSentToday(key, at),
        settings: settings.nudges,
      });
      if (send) {
        const title =
          own
            ? tr('{used} of your {budget} on {app} today.', { used: formatDuration(usedMin), budget: formatDuration(limitMin), app: label })
            : tr('{used} of your {budget} today.', { used: formatDuration(usedMin), budget: formatDuration(limitMin) });
        const id = await scheduleNudge({
          title,
          body: tr('Still what you came for? Fine if it is.'),
          inSeconds: null,
          data: { nudge: 'budget80', app: label, package: packageName },
        });
        if (id) await recordNudge(key, at);
      }
    }

    // The session nudge, if they are still here after the chosen minutes. The
    // Doomscroll limit does this job better, in the app itself, when it is on.
    if (settings.isModuleOn('doomscroll')) return;
    const sent = await nudgesToday(at);
    const fireAt = planSessionNudge(at, { sentToday: sent.count, lastSentAt: sent.lastSentAt }, settings.nudges);
    if (!fireAt) return;
    const { title, body } = composeNudge({
      appLabel: label,
      sessionMinutes: settings.nudges.firstAfterMin,
    });
    const id = await scheduleNudge({
      title,
      body,
      inSeconds: (fireAt.getTime() - now) / 1000,
      data: { nudge: 'session', app: label, package: packageName },
    });
    if (id) pending = { packageName, label, id, fireAt: fireAt.getTime() };
  });
}

/**
 * "Open for 10 minutes" on the pause screen: a check-in when the minutes are
 * up, but only for someone still in that app. Leaving it, opening ScreenLimit
 * or switching the screen off cancels it, like a nudge.
 */
export function startIntentionCheck(packageName: string, label: string, minutes: number, now = Date.now()): Promise<void> {
  return inOrder(async () => {
    await settle(now);
    const id = await scheduleIntentionCheck(label, minutes);
    // Never counted as a nudge: the user asked for this one.
    if (id) pending = { packageName, label, id, fireAt: Number.POSITIVE_INFINITY };
  });
}

/**
 * The Scroll limit pause came up in this app: it takes the place of the
 * check-in that was waiting, so the user gets one moment, not two.
 */
export function cancelCheckIn(packageName: string, now = Date.now()): Promise<void> {
  return inOrder(async () => {
    if (pending?.packageName === packageName) await settle(now);
  });
}

/**
 * "5 more min" on a nudge: one quiet check-in five minutes later, cancelled
 * like the nudge itself when the user leaves the app. With the Scroll limit on,
 * there is one "5 more minutes" in the app (Geoff, 2026-12-18): the Scroll limit
 * follows up by itself, so no second notification is planned.
 */
export function snoozeNudge(packageName: string, label: string, now = Date.now()): Promise<void> {
  return inOrder(async () => {
    await settle(now);
    if (useSettings.getState().isModuleOn('doomscroll')) return;
    const id = await scheduleIntentionCheck(label, SNOOZE_MIN);
    // Not counted again: it is the same nudge, a little later.
    if (id) pending = { packageName, label, id, fireAt: Number.POSITIVE_INFINITY };
  });
}

/** Listen for "5 more min". Returns a function that stops listening. */
export function listenForNudgeActions(): () => void {
  const sub = Notifications.addNotificationResponseReceivedListener((response) => {
    if (response.actionIdentifier !== 'snooze') return;
    const data = response.notification.request.content.data as { app?: unknown; package?: unknown } | undefined;
    void Notifications.dismissNotificationAsync(response.notification.request.identifier).catch(() => undefined);
    if (typeof data?.package === 'string' && typeof data.app === 'string') void snoozeNudge(data.package, data.app);
  });
  return () => sub.remove();
}
