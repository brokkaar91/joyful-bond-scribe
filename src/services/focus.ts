import {
  activeDeepPauseSessions,
  deleteDeepPauseSession,
  insertDeepPauseSession,
  listApps,
} from '@/db/repositories';
import { tr } from '@/i18n';
import { startSession, type DeepPauseSession } from '@/lib/deepPause';
import { activeApps } from '@/lib/premium';
import { PauseLoopNative } from '@/native/PauseLoopNative';
import { syncNativeWatchLists } from '@/services/foregroundWatcher';
import { usePause } from '@/store/pause';
import { usePremium } from '@/store/premium';
import { useSettings } from '@/store/settings';
import { updateFocusWidget } from '@/widgets/focusWidgetState';

/**
 * Focus, shared by Today and the home-screen widget (Geoff, 2026-12-13: W5,
 * "Focus kiezen"). A Focus closes the apps that are really paused: every
 * chosen one with Premium, three (plus AI apps) without.
 */
export async function focusPackages(): Promise<string[]> {
  const apps = await listApps();
  const settings = useSettings.getState();
  const paused = activeApps(apps, usePremium.getState().entitled, settings.baseline?.perAppDailyMinutes ?? {});
  return apps.filter((a) => paused.has(a.package)).map((a) => a.package);
}

/** Starts a Focus now for `minutes`, and shows it on the widget. Strict: it cannot be stopped halfway. */
export async function startFocus(minutes: number, packages?: string[], strict = false): Promise<DeepPauseSession> {
  const next = startSession({
    label: tr('Focus'),
    minutes,
    packages: packages ?? (await focusPackages()),
    unbreakable: strict,
    now: new Date(),
  });
  await insertDeepPauseSession(next);
  // A Focus covers its apps at once, also one let in by "Open anyway" a moment ago.
  await usePause.getState().endGrace(next.packages);
  await PauseLoopNative.scheduleDeepPause(next.id, new Date(next.startedAt), new Date(next.endsAt));
  // Focus is enforced through blocks, so make sure they are on.
  const settings = useSettings.getState();
  if (!settings.isModuleOn('deep')) await settings.setModule('deep', true);
  await syncNativeWatchLists();
  void updateFocusWidget(next.endsAt);
  return next;
}

/** Ends a breakable Focus early. A strict block is not cancellable: that is what the user asked for. */
export async function endFocus(session: DeepPauseSession): Promise<void> {
  if (session.unbreakable) return;
  await deleteDeepPauseSession(session.id);
  await PauseLoopNative.cancelDeepPause(session.id);
  await syncNativeWatchLists();
  void updateFocusWidget(null);
}

/** The breakable Focus running now, if any. */
export async function runningFocus(): Promise<DeepPauseSession | null> {
  const list = await activeDeepPauseSessions();
  return [...list].reverse().find((x) => !x.unbreakable) ?? null;
}
