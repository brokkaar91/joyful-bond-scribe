import * as Notifications from 'expo-notifications';

import { listGoals, nudgeSentToday, nudgesToday, recordNudge } from '@/db/repositories';
import { tr } from '@/i18n';
import { formatDuration } from '@/lib/format';
import { composeNudge, planSessionNudge, shouldBudgetNudge } from '@/lib/nudges';
import { sumPackages } from '@/lib/usage';
import { cancelNudge, scheduleNudge } from '@/services/notifications';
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

async function pickMiniGoal(): Promise<string | null> {
  const goals = (await listGoals().catch(() => [])).filter((g) => g.mini);
  if (goals.length === 0) return null;
  return goals[Math.floor(Math.random() * goals.length)]!.mini;
}

/** The user is in a chosen app now. Staying in it keeps the same session. */
export function startNudgeSession(packageName: string, label: string, now = Date.now()): Promise<void> {
  return inOrder(async () => {
    if (pending?.packageName === packageName) return;
    await settle(now);

    const settings = useSettings.getState();
    if (!settings.isModuleOn('nudges')) return;
    const at = new Date(now);
    const miniGoal = await pickMiniGoal();

    // The budget nudge, once a day, on opening.
    const usage = useUsage.getState();
    if (settings.isModuleOn('budget') && usage.budgetMin > 0) {
      const chosen = new Set(usage.apps.filter((a) => a.selected).map((a) => a.package));
      const usedMin = sumPackages(await systemUsage.today(at), chosen);
      const sent = await nudgesToday(at);
      const send = shouldBudgetNudge({
        now: at,
        usedMin,
        budgetMin: usage.budgetMin,
        sentToday: sent.count,
        lastSentAt: sent.lastSentAt,
        budgetNudgeSentToday: await nudgeSentToday('budget80', at),
        settings: settings.nudges,
      });
      if (send) {
        const id = await scheduleNudge({
          title: tr('{used} of your {budget} today.', {
            used: formatDuration(usedMin),
            budget: formatDuration(usage.budgetMin),
          }),
          body: miniGoal
            ? composeNudge({ appLabel: label, sessionMinutes: 0, miniGoal }).body
            : tr('Worth a stretch and a glass of water?'),
          inSeconds: null,
          data: { nudge: 'budget80', app: label, package: packageName },
        });
        if (id) await recordNudge('budget80', at);
      }
    }

    // The session nudge, if they are still here after the chosen minutes.
    const sent = await nudgesToday(at);
    const fireAt = planSessionNudge(at, { sentToday: sent.count, lastSentAt: sent.lastSentAt }, settings.nudges);
    if (!fireAt) return;
    const { title, body } = composeNudge({
      appLabel: label,
      sessionMinutes: settings.nudges.firstAfterMin,
      miniGoal,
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
 * "5 more min" on a nudge: one quiet check-in five minutes later, cancelled
 * like the nudge itself when the user leaves the app.
 */
export function snoozeNudge(packageName: string, label: string, now = Date.now()): Promise<void> {
  return inOrder(async () => {
    await settle(now);
    const id = await scheduleNudge({
      title: tr('Your {minutes} minutes are up.', { minutes: SNOOZE_MIN }),
      body: tr('Still in {app}? No judgement — just checking in.', { app: label }),
      inSeconds: SNOOZE_MIN * 60,
      data: { nudge: 'snooze', app: label, package: packageName },
    });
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
