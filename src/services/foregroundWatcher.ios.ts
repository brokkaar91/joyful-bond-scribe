import { AppState, Linking } from 'react-native';
import { router } from 'expo-router';

import { categoryFor } from '@/data/apps';
import { appLink } from '@/data/iphoneApps';
import {
  getApp,
  getBudget,
  getSetting,
  getStrictBudget,
  insertDoomscroll,
  insertPause,
  listApps,
  openCountToday,
  recordNudge,
  setSetting,
  updateDoomscroll,
} from '@/db/repositories';
import { appName } from '@/lib/appName';
import { activePackages, isScheduleActive, isSessionActive, nextWindow } from '@/lib/deepPause';
import { isLate, loopsFor } from '@/lib/doomscroll';
import { pauseShape } from '@/lib/firmness';
import { activeRule } from '@/lib/hardBlock';
import { buildPlan } from '@/lib/iphonePlan';
import { shieldHistory, type ShieldLine } from '@/lib/shieldLog';
import { activeCategories } from '@/lib/siteGuard';
import { SITE_GUARD_ENABLED } from '@/config/features';
import { ScreenTime, type Asked } from '@/native/ScreenTimeNative';
import { pausedPackages, runningBlocks, strictRules } from '@/services/blocks';
import { doomscrollSettings, openStretch, setOpenStretch } from '@/services/doomscroll';
import { useAppIcons } from '@/store/icons';
import { useLostApps } from '@/store/lostApps';
import { readPauseWindows, usePause } from '@/store/pause';
import { useSettings } from '@/store/settings';
import { currentSiteGuard } from '@/store/siteGuard';
import { useUsage } from '@/store/usage';
import { isNightHour } from '@/theme/night';

/**
 * The iPhone's half of the pause flow (Android's is foregroundWatcher.ts).
 *
 * An iPhone never says that an app opens. Apple's shield covers the chosen apps
 * ahead of time, also while ScreenLimit is closed, so this does three things:
 *
 *   1. write down what has to be covered, and when (src/lib/iphonePlan.ts),
 *      again after every change;
 *   2. when the button on a shield brought ScreenLimit up: show the same pause,
 *      block or Scroll limit screen as on Android;
 *   3. after "Open anyway": take the shield off and go back to the app. iOS puts
 *      it back once the app has been left (Shared/Engine.swift).
 */

/** The screen of ours that is up, and the app it is about. */
type Over = { kind: 'pause' | 'block' | 'scroll' | 'back'; packageName: string };
let over: Over | null = null;
/** ScreenLimit was away while that screen was up. */
let wasAway = false;
/** While the think timer runs, leaving to think elsewhere is not walking away. */
let thinkingUntil = 0;

let subscriptions: { remove: () => void }[] = [];

export async function startForegroundWatcher(): Promise<void> {
  stopForegroundWatcher();
  // Everything the plan is made of; what is only on disk (the Scroll limit's own
  // settings, blocked sites) is picked up when ScreenLimit goes away.
  const stops = [usePause, useSettings, useUsage].map((store) => store.subscribe(syncSoon));
  const state = AppState.addEventListener('change', (next) => {
    if (next === 'background') wasAway = true;
    if (next !== 'active') void syncNativeWatchLists();
  });
  const permission = ScreenTime.onPermission(() => {
    // Given or taken away: iOS forgot what it was told, and may say more or less about the apps.
    written = '';
    useAppIcons.setState({ loaded: false });
    void useAppIcons.getState().load();
    void readAppsAgain();
  });
  subscriptions = [state, permission, ...stops.map((remove) => ({ remove }))];

  await ScreenTime.refreshApps().catch(() => undefined);
  await ownAppOpened();
  await syncNativeWatchLists();
}

/** Right after a yes iOS may not be able to read our apps yet. One it still cannot read after this is lost. */
async function readAppsAgain(): Promise<void> {
  for (const wait of [0, 1000, 3000]) {
    if (wait) await new Promise((done) => setTimeout(done, wait));
    await ScreenTime.refreshApps().catch(() => undefined);
    if (!(await ScreenTime.apps()).some((a) => a.lost)) break;
  }
  written = '';
  await syncNativeWatchLists();
}

export function stopForegroundWatcher(): void {
  subscriptions.forEach((s) => s.remove());
  subscriptions = [];
}

/* ------------------------------------------------------------ 1. the plan */

let written = '';
let syncing: Promise<void> = Promise.resolve();
let soon: ReturnType<typeof setTimeout> | undefined;

/** Stores change a few times in a row; one plan for all of it. */
function syncSoon(): void {
  clearTimeout(soon);
  soon = setTimeout(() => void syncNativeWatchLists(), 300);
}

export function syncNativeWatchLists(): Promise<void> {
  syncing = syncing.then(writePlan).catch((e: unknown) => console.warn('The plan could not be written', e));
  return syncing;
}

async function writePlan(): Promise<void> {
  const settings = useSettings.getState();
  await readPauseWindows();
  const [apps, paused, { schedules, sessions }, rules, budgetMin, strictBudgetMin, scroll, sites, guard] = await Promise.all([
    listApps(),
    pausedPackages(),
    runningBlocks(),
    strictRules(),
    getBudget(),
    getStrictBudget(),
    doomscrollSettings(),
    settings.isModuleOn('websites') ? getSetting<string[]>('blockedSites', []) : [],
    SITE_GUARD_ENABLED ? currentSiteGuard().then(activeCategories) : [],
  ]);
  const { labels } = useAppIcons.getState();
  const { grace, unlocked } = usePause.getState();
  const plan = buildPlan({
    now: new Date(),
    apps: apps.filter((a) => a.selected),
    paused,
    on: {
      scroll: settings.isModuleOn('scroll'),
      ai: settings.isModuleOn('ai'),
      budget: settings.isModuleOn('budget'),
      doomscroll: settings.isModuleOn('doomscroll'),
      nudges: settings.isModuleOn('nudges'),
    },
    scroll,
    timers: settings.appTimers,
    budgetMin,
    strictBudgetMin,
    schedules,
    sessions,
    rules,
    grace,
    unlocked,
    sites,
    guard,
    nudges: settings.nudges,
    nameOf: (pkg) => appName(pkg, apps.find((a) => a.package === pkg)?.label, labels[pkg]),
  });
  const next = JSON.stringify(plan);
  if (next === written) return;
  await ScreenTime.setPlan(plan);
  written = next;

  // With the minutes iOS gives every app a new key by itself. Without, only choosing it again helps.
  const covered = ScreenTime.permission() === 'approved' ? new Set((await ScreenTime.apps()).filter((a) => !a.lost).map((a) => a.id)) : null;
  useLostApps.setState({ ids: covered ? apps.filter((a) => a.selected && !covered.has(a.package)).map((a) => a.package) : [] });
}

/* ------------------------------------------------ 2. what a shield asked for */

let arriving: Promise<void> = Promise.resolve();

/** ScreenLimit came to the front: by itself, or from the button on a shield. */
export function ownAppOpened(): Promise<void> {
  arriving = arriving.then(arrive).catch((e: unknown) => console.warn('The shield’s question could not be shown', e));
  return arriving;
}

async function arrive(): Promise<void> {
  // First, because this opening is counted from it; but a pause comes up without it, too.
  await writeHistory().catch((e: unknown) => console.warn('The history could not be written', e));
  const asked = await ScreenTime.takeAsked();
  if (asked) {
    if (over) dropScreen();
    await show(asked);
  } else if (over && wasAway && Date.now() > thinkingUntil) {
    // Walked away from it without choosing: the app is still covered, so this is over.
    dropScreen();
  }
  wasAway = false;
}

function dropScreen(): void {
  over = null;
  usePause.getState().clear();
  closePauseRoutes();
}

async function show({ id, cover, minutes }: Asked): Promise<void> {
  if (cover === 'unknown') {
    // iOS calls this app something else now. Catch up; its own shield follows.
    await ScreenTime.refreshApps();
    written = '';
    await syncNativeWatchLists();
    return;
  }
  const settings = useSettings.getState();
  const app = await getApp(id);
  const label = appName(id, app?.label, useAppIcons.getState().labels[id]);
  const now = new Date();

  if (cover === 'scroll') {
    const [rules, stretch] = await Promise.all([doomscrollSettings(), openStretch()]);
    over = { kind: 'scroll', packageName: id };
    router.push({
      pathname: '/pause/doomscroll',
      params: {
        package: id,
        label,
        minutes: String(minutes ?? rules.afterMin),
        loops: String(loopsFor(Math.max(0, (stretch?.pauses ?? 1) - 1))),
        meters: '0',
        late: isLate(now, rules) ? '1' : '0',
      },
    });
    return;
  }

  const { sessions, schedules } = await runningBlocks();
  const running = [
    ...sessions.filter((s) => isSessionActive(s, now)).map((s) => ({ ...s, until: s.endsAt })),
    ...schedules.filter((s) => isScheduleActive(s, now)).map((s) => ({ ...s, until: nextWindow(s, now)?.end.getTime() ?? 0 })),
  ]
    .filter((b) => b.packages.includes(id))
    .sort((a, b) => Number(b.unbreakable) - Number(a.unbreakable) || b.until - a.until);
  const block = running[0] ? { label: running[0].label, until: running[0].until } : null;

  if (cover === 'strict') {
    const [rules, budgetMin] = await Promise.all([strictRules(), getStrictBudget()]);
    const strict = running[0]?.unbreakable ?? false;
    const deepPauseActive = activePackages(sessions, schedules, now).packages.has(id);
    const rule = (budgetUsedMin: number) => activeRule(rules, { now, packageName: id, budgetUsedMin, budgetMin, deepPauseActive });
    // iOS knows whether the day's minutes are up, we do not: only when nothing else closes it, it must be that.
    const why = rule(0) ?? (strict ? null : rule(Infinity));
    over = { kind: 'block', packageName: id };
    router.push({
      pathname: '/pause/hard-block',
      params: {
        package: id,
        label,
        source: why ? 'rule' : 'deep-pause',
        rule: why?.id ?? '',
        until: !why && block ? String(block.until) : '',
        blockLabel: !why && block ? block.label : '',
      },
    });
    return;
  }

  const category = (app?.category ?? categoryFor(id)) === 'ai' ? 'ai' : 'scroll';
  const overBudget = cover === 'limit';
  await usePause.getState().begin({
    block: cover === 'block' ? block : null,
    site: null,
    packageName: id,
    appLabel: label,
    category,
    shape: pauseShape(settings.firmness[category], overBudget ? 'over' : 'under', await openCountToday(id)),
    overBudget,
    isNight: settings.nightModeEnabled && isNightHour(now),
  });
  over = { kind: 'pause', packageName: id };
  router.push(cover === 'think' ? '/pause/think-first' : '/pause/pause');
}

/* ----------------------------------------------------------- 3. and back */

let leaving: Promise<void> | null = null;

/**
 * Close the pause: 'home' for "Do something else", 'app' for every way of
 * opening the app anyway. An iPhone has no way to send someone to the home
 * screen, so "Do something else" ends on Today.
 */
export function leavePause(to: 'home' | 'app'): Promise<void> {
  // The pause stays on screen until the app is there, so its buttons can be tapped twice.
  leaving ??= leave(to).finally(() => {
    leaving = null;
  });
  return leaving;
}

async function leave(to: 'home' | 'app'): Promise<void> {
  const was = over;
  over = null;
  thinkingUntil = 0;
  if (to === 'home' || !was) {
    closePauseRoutes();
    return;
  }
  // First the plan: ten minutes inside a block, or an early open of a strict one.
  await syncNativeWatchLists();
  // The Scroll limit's own choice opened it already (src/services/doomscroll.ios.ts).
  if (was.kind !== 'scroll') await ScreenTime.openApp(was.packageName);
  const link = appLink(was.packageName);
  const opened = link !== null && (await Linking.openURL(link).then(() => true, () => false));
  if (opened) {
    closePauseRoutes();
    return;
  }
  over = { kind: 'back', packageName: was.packageName };
  // One screen for the other, in a single move: closing the pause and opening
  // this one at the same time leaves an iPhone on an empty screen.
  router.replace({ pathname: '/pause/go-back', params: { package: was.packageName } });
}

/** Close the pause screens and go somewhere in ScreenLimit itself (Websites, say). */
export function leavePauseTo(path: '/blocks?tab=websites'): void {
  over = null;
  closePauseRoutes();
  router.push(path);
}

function closePauseRoutes(): void {
  try {
    if (useSettings.getState().onboardingDone) router.dismissTo('/(tabs)/today');
    // Still setting up, and tried an app in between: on with the step they were at.
    else if (router.canGoBack()) router.back();
    else router.replace('/');
  } catch {
    // Navigation not mounted yet: there is no pause screen to close either.
  }
}

/** The think timer started: leaving to think elsewhere is fine for a while. */
export function thinkingStarted(seconds: number): void {
  thinkingUntil = Date.now() + (seconds + 60) * 1000;
}

export {
  cancelStrictCooldown,
  openAfterCooldown,
  openInEmergency,
  startStrictCooldown,
  strictCooldownState,
  strictEmergencies,
} from './strictCooldown';

/* ------------------------------------------------------------ the history */

const RAW_LOG = 'iphoneLog';

/** What happened on the shields since last time goes into the same history as on Android. */
async function writeHistory(): Promise<void> {
  const lines = await ScreenTime.takeLog();
  if (lines.length === 0) return;
  await setSetting(RAW_LOG, [...(await shieldLog()), ...lines].slice(-60));
  const { firmness } = useSettings.getState();
  for (const line of lines) {
    const h = shieldHistory(line);
    if (h?.kind === 'pause') {
      await insertPause({
        package: h.package, ts: h.at, arm: null, firmness: firmness.scroll, loops: 0, outcome: h.outcome,
        need: null, alternative: null, intentionMin: null, openDurationMs: null,
      });
    } else if (h?.kind === 'nudge') {
      await recordNudge(h.key, new Date(h.at));
    } else if (h?.kind === 'scroll') {
      // After "5 more minutes" the same stretch goes on, so the minutes only grow.
      const last = await openStretch();
      const same = last !== null && last.package === h.package && h.minutes > last.minutes;
      const pauses = same ? last.pauses + 1 : 1;
      const rowId = same ? last.rowId : await insertDoomscroll({ package: h.package, startedAt: h.at - h.minutes * 60_000 });
      await updateDoomscroll(rowId, { endedAt: h.at, outcome: 'left', pauses });
      await setOpenStretch({ package: h.package, rowId, pauses, minutes: h.minutes });
    } else if (h?.kind === 'scroll-stop') {
      const last = await openStretch();
      if (last?.package === h.package) await updateDoomscroll(last.rowId, { endedAt: h.at, outcome: 'stopped' });
      await setOpenStretch(null);
    }
  }
  void useUsage.getState().refresh().catch(() => undefined);
}

/** The last things iOS and the shields did, as they came in: for finding out what a real iPhone does. */
export function shieldLog(): Promise<ShieldLine[]> {
  return getSetting<ShieldLine[]>(RAW_LOG, []);
}
