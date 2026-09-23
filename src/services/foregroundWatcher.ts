import { router } from 'expo-router';

import { AI_HOSTS, categoryFor, isNeverPaused, knownLabel } from '@/data/apps';
import { activeRule } from '@/lib/hardBlock';
import { activePackages } from '@/lib/deepPause';
import { decidePause } from '@/lib/pauseDecision';
import {
  emergencyUnlocksToday,
  getApp,
  getBudget,
  listApps,
  listHardBlockRules,
  loadLabArms,
  saveLabArms,
  updatePauseOutcome,
} from '@/db/repositories';
import { budgetStatus } from '@/lib/budget';
import { sumPackages } from '@/lib/usage';
import * as systemUsage from '@/services/usage';
import { isSuccess, updateArm } from '@/lib/lab';
import { PauseLoopNative, type ForegroundEvent } from '@/native/PauseLoopNative';
import { usePause } from '@/store/pause';
import { useSettings } from '@/store/settings';
import { useUsage } from '@/store/usage';
import { isNightHour } from '@/theme/ThemeProvider';

/**
 * The bridge between the native detector and the pause flow.
 *
 * The native side only says "this package came to the foreground". Every
 * decision — whether to pause, how long, whether the budget or a hard block
 * applies — is made here in TypeScript (CLAUDE.md rule 10).
 */

/** Ignore a repeat of the same package within this window. */
const DEBOUNCE_MS = 1200;

type Current = { packageName: string; since: number } | null;

let current: Current = null;
let lastHandledAt = 0;
let lastHandledPackage = '';
let subscriptions: { remove: () => void }[] = [];
/** Set while a pause we opened is still on screen. */
let pauseOnScreen = false;

export async function startForegroundWatcher(): Promise<void> {
  stopForegroundWatcher();

  await syncNativeWatchLists();
  await PauseLoopNative.start();

  const foreground = PauseLoopNative.onForeground(handleForeground);
  if (foreground) subscriptions.push(foreground);

  const feed = PauseLoopNative.onFeedView((e) => {
    if (!useSettings.getState().isModuleOn('feed')) return;
    router.push({ pathname: '/pause/feed-blocked', params: { package: e.packageName, view: e.view } });
  });
  if (feed) subscriptions.push(feed);

  const browser = PauseLoopNative.onBrowserUrl((e) => {
    if (!useSettings.getState().isModuleOn('browserAi')) return;
    if (!AI_HOSTS.some((h) => e.host === h || e.host.endsWith(`.${h}`))) return;
    // A browser tab on an AI site gets the same Think first question as the app.
    void beginPause(e.packageName, 'ai');
  });
  if (browser) subscriptions.push(browser);
}

export function stopForegroundWatcher(): void {
  subscriptions.forEach((s) => s.remove());
  subscriptions = [];
  void PauseLoopNative.stop();
}

/**
 * Tell the native side which packages to react to, and — separately — the far
 * smaller list whose window content it may read. Content reading happens only
 * while Feed filter or Browser AI is on (CLAUDE.md rule 2).
 */
export async function syncNativeWatchLists(): Promise<void> {
  const settings = useSettings.getState();
  const apps = useUsage.getState().apps;

  const watched = apps.filter((a) => a.selected).map((a) => a.package);
  await PauseLoopNative.setWatchedPackages(watched);

  const contentPackages: string[] = [];
  if (settings.isModuleOn('feed')) {
    contentPackages.push(...apps.filter((a) => a.selected && a.category === 'scroll').map((a) => a.package));
  }
  if (settings.isModuleOn('browserAi')) {
    const { BROWSER_PACKAGES } = await import('@/data/apps');
    contentPackages.push(...BROWSER_PACKAGES);
  }
  await PauseLoopNative.setContentReadingPackages([...new Set(contentPackages)]);
}

async function handleForeground(event: ForegroundEvent): Promise<void> {
  const { packageName } = event;

  // Close the books on whatever was open before.
  if (current && current.packageName !== packageName) {
    await closeCurrent(new Date(event.timestamp));
  }

  if (isNeverPaused(packageName)) {
    current = null;
    return;
  }

  // An app the user did not select is still recorded as the current app — that
  // is how the previous app's session gets closed — but it is never paused.
  if (!event.watched) {
    current = { packageName, since: event.timestamp };
    return;
  }

  // Our own pause coming to the front is not a new app to react to.
  if (pauseOnScreen) return;

  const now = event.timestamp;
  if (packageName === lastHandledPackage && now - lastHandledAt < DEBOUNCE_MS) return;
  lastHandledPackage = packageName;
  lastHandledAt = now;

  current = { packageName, since: now };

  const app = await getApp(packageName);
  const category = app?.category ?? categoryFor(packageName);
  if (category === 'other') return;

  await beginPause(packageName, category, app?.label);
}

/** Work out what this app deserves right now, and show it. */
async function beginPause(
  packageName: string,
  category: 'scroll' | 'ai',
  label?: string,
): Promise<void> {
  const settings = useSettings.getState();
  const pause = usePause.getState();

  const app = await getApp(packageName);
  const [todayUsage, apps, budgetMin, rules] = await Promise.all([
    systemUsage.today(),
    listApps(),
    getBudget(),
    listHardBlockRules(),
  ]);
  // The budget counts Android's own screen time for the chosen apps today.
  const usedMin = sumPackages(
    todayUsage,
    new Set(apps.filter((a) => a.selected).map((a) => a.package)),
  );

  const now = new Date();
  const deep = activePackages(null, [], now);
  const deepCoversThis = deep.packages.has(packageName) && deep.unbreakable;

  const hardRule = settings.isModuleOn('hard')
    ? activeRule(rules, {
        now,
        packageName,
        budgetUsedMin: usedMin,
        budgetMin,
        deepPauseActive: deep.packages.has(packageName),
        cooldownUntil: null,
      })
    : null;

  const decision = decidePause({
    packageName,
    category,
    // A browser on an AI site has no `apps` row of its own.
    selected: app?.selected ?? category === 'ai',
    modules: {
      scroll: settings.isModuleOn('scroll'),
      ai: settings.isModuleOn('ai'),
      budget: settings.isModuleOn('budget'),
      hard: settings.isModuleOn('hard'),
      deep: settings.isModuleOn('deep'),
    },
    firmness: settings.firmness,
    budget: budgetStatus(usedMin, budgetMin),
    openCountToday: await openCountForToday(packageName),
    graceUntil: pause.graceUntilFor(packageName),
    hardBlocked: hardRule !== null,
    deepPauseActive: deepCoversThis,
    now,
  });

  if (decision.kind === 'none') return;

  if (decision.kind === 'hard-block') {
    pauseOnScreen = true;
    const unlocksLeft = 1 - (await emergencyUnlocksToday(now));
    // Bring our own UI forward first; routing alone would leave the user looking
    // at the app they just opened.
    await PauseLoopNative.showPause(packageName, 'hard-block');
    router.push({
      pathname: '/pause/hard-block',
      params: {
        package: packageName,
        label: label ?? app?.label ?? knownLabel(packageName) ?? packageName,
        source: decision.source,
        rule: hardRule?.id ?? '',
        unlocksLeft: String(Math.max(0, unlocksLeft)),
      },
    });
    return;
  }

  const isNight = settings.nightModeEnabled && isNightHour(now);
  await pause.begin({
    packageName,
    appLabel: label ?? app?.label ?? knownLabel(packageName) ?? packageName,
    category,
    shape: decision.shape,
    overBudget: decision.kind === 'pause' ? decision.overBudget : false,
    isNight,
  });

  pauseOnScreen = true;
  const route = decision.kind === 'think-first' ? 'think-first' : 'pause';
  const brought = await PauseLoopNative.showPause(packageName, route);
  if (!brought && PauseLoopNative.available) {
    // We cannot show anything, so do not leave a half-finished pause recorded.
    pauseOnScreen = false;
    await pause.resolve('opened');
    return;
  }
  router.push(decision.kind === 'think-first' ? '/pause/think-first' : '/pause/pause');
}

async function openCountForToday(packageName: string): Promise<number> {
  const { openCountToday } = await import('@/db/repositories');
  return openCountToday(packageName);
}

/**
 * The previous app lost the foreground. For a pause the user chose to open,
 * tell the lab whether they were out again within 2 minutes.
 *
 * Screen time itself is not recorded here: Android's usage log is the source of
 * truth (src/services/usage.ts). Recording it from these events used to miss
 * everything while the app's JavaScript was not running.
 */
async function closeCurrent(at: Date): Promise<void> {
  if (!current) return;
  const { packageName, since } = current;
  current = null;

  const duration = at.getTime() - since;

  const active = usePause.getState().active;
  if (active && active.packageName === packageName && active.arm) {
    await updatePauseOutcome(active.id, { openDurationMs: duration });
    const arms = await loadLabArms();
    const next = arms.map((a) => (a.id === active.arm ? updateArm(a, isSuccess('opened', duration)) : a));
    await saveLabArms(next);
  }

  await useUsage.getState().refresh();
}

/** The pause screens call this when they close, so detection resumes. */
export function pauseScreenClosed(): void {
  pauseOnScreen = false;
  lastHandledAt = Date.now();
}
