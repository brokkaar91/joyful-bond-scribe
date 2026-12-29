import {
  activeDeepPauseSessions,
  deleteDeepPauseSession,
  insertDeepPauseSession,
} from '@/db/repositories';
import { tr } from '@/i18n';
import { startSession, type DeepPauseSession } from '@/lib/deepPause';
import { isDoneForToday } from '@/lib/doneForToday';
import { keepShieldTime } from '@/game/facts';
import { PauseLoopNative } from '@/native/PauseLoopNative';
import { dealsChanged } from '@/services/deal';
import { updateFocusWidget } from '@/widgets/timeLeftState';

/**
 * "Shield up", shared by Today and the home-screen widget: all your apps are
 * closed for as long as you picked, however many minutes are left. In the code it
 * is a Focus, as its link (turtlemode://focus) and its widget are.
 */

/** Starts one now for `minutes`, and shows it on the widget. */
export async function startFocus(minutes: number, packages: string[]): Promise<DeepPauseSession> {
  const next = startSession({ label: tr('Turtle mode'), minutes, packages, unbreakable: false, now: new Date() });
  await insertDeepPauseSession(next);
  await PauseLoopNative.scheduleDeepPause(next.id, new Date(next.startedAt), new Date(next.endsAt));
  await dealsChanged(next.packages);
  void updateFocusWidget(next);
  return next;
}

/** What runs can no longer be stopped halfway; it still ends when it would have. */
export async function lockFocus(session: DeepPauseSession): Promise<void> {
  if (session.unbreakable) return;
  await deleteDeepPauseSession(session.id);
  await insertDeepPauseSession({ ...session, unbreakable: true });
}

/** Ends it early. A locked one is not cancellable: that is what the user asked for. */
export async function endFocus(session: DeepPauseSession): Promise<void> {
  if (session.unbreakable) return;
  // The minutes it did stand still count in the game.
  await keepShieldTime(session.startedAt, Date.now()).catch(() => undefined);
  await deleteDeepPauseSession(session.id);
  await PauseLoopNative.cancelDeepPause(session.id);
  await dealsChanged(session.packages);
  void updateFocusWidget(null);
}

/** The one running now, if any: the last to end. */
export async function runningFocus(): Promise<DeepPauseSession | null> {
  const list = await activeDeepPauseSessions();
  return [...list].reverse().find((x) => !isDoneForToday(x)) ?? null;
}
