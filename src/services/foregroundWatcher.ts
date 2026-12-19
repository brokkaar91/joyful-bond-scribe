import { router } from 'expo-router';

import { AI_HOSTS, categoryFor, isNeverPaused } from '@/data/apps';
import { appName, looksLikePackageName } from '@/lib/appName';
import { GRACE_WINDOW_MIN } from '@/config/constants';
import { SITE_GUARD_ENABLED } from '@/config/features';
import { activeRule, rulePackages } from '@/lib/hardBlock';
import { activePackages, isScheduleActive, isSessionActive, nextWindow } from '@/lib/deepPause';
import { feedEndedAfterGrace, filteredPackages, shouldBlockFeed, type FeedFilterEnabled } from '@/lib/feedFilter';
import { decidePause, isPauseAbandoned, staysInApp } from '@/lib/pauseDecision';
import { activeApps, activeSchedules, activeSessions } from '@/lib/premium';
import { matchSite } from '@/lib/sites';
import { categoryOf, encodeCategoryRules, type SiteCategory } from '@/lib/siteCategories';
import { activeCategories } from '@/lib/siteGuard';
import { buildWakeRules, encodeWakeRule } from '@/lib/wakeRules';
import {
  activeDeepPauseSessions,
  getApp,
  getBudget,
  getStrictBudget,
  getSetting,
  listApps,
  listDeepPauseSchedules,
  listHardBlockRules,
  loadLabArms,
  saveLabArms,
  updatePauseOutcome,
} from '@/db/repositories';
import { budgetStatus } from '@/lib/budget';
import { sumPackages } from '@/lib/usage';
import * as systemUsage from '@/services/usage';
import { isSuccess, updateArm } from '@/lib/lab';
import { PauseLoopNative, SCREEN_OFF, type ForegroundEvent } from '@/native/PauseLoopNative';
import { doomscrollCheck, doomscrollLater, doomscrollOnSwitch, doomscrollStart } from '@/services/doomscroll';
import { detoxMorningTick } from '@/services/detoxMorning';
import { nudgeOnSwitch, startNudgeSession } from '@/services/nudges';
import { graceKey, loadPauseWindows, usePause } from '@/store/pause';
import { isPremium } from '@/store/premium';
import { useAppIcons } from '@/store/icons';
import { useSettings } from '@/store/settings';
import { currentSiteGuard } from '@/store/siteGuard';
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
/** The chosen app the user is in without a pause in the way, until they leave it. */
let inside: string | null = null;
let subscriptions: { remove: () => void }[] = [];
/** When a pause or overlay we opened came up; null while none is on screen. */
let pauseShownAt: number | null = null;
/**
 * Set from the moment we start deciding until the pause is up. Deciding reads
 * the database, so without this two quick events could open two pauses.
 */
let pausePending = false;
/**
 * While the think timer runs, the user is invited to think "anywhere" — a
 * notes app included — so leaving is not abandoning. Until this time.
 */
let thinkingUntil = 0;
/** Browser AI: when each browser was last handled, since its URL repeats. */
const lastBrowserAt: Record<string, number> = {};
/** Feed filter: the surfaces switched on, and per app the overlay state. */
let feedEnabled: FeedFilterEnabled = {};
/** Website blocking: the sites on the user's list. */
let blockedSites: string[] = [];
const feedShownAt: Record<string, number> = {};
const feedGraceUntil: Record<string, number> = {};

/** The site categories that are switched on (gambling, adult), kept for the address-bar events. */
let guardCategories: SiteCategory[] = [];

/** A gambling or adult site is open in a browser: its own block screen (PK5). */
async function showSiteBlock(packageName: string, category: SiteCategory): Promise<void> {
  if (busy()) return;
  pausePending = true;
  try {
    if (!(await PauseLoopNative.showPause(packageName, 'site-blocked')) && PauseLoopNative.available) return;
    pauseShownAt = Date.now();
    router.push({ pathname: '/pause/site-blocked', params: { package: packageName, category } });
  } finally {
    pausePending = false;
  }
}

function busy(): boolean {
  return pausePending || pauseShownAt !== null;
}

export async function startForegroundWatcher(): Promise<void> {
  // Only drop our own subscriptions. Stopping the native side here would take
  // the fallback detector (and its notification) down and up on every restart.
  removeSubscriptions();

  await syncNativeWatchLists();
  await PauseLoopNative.start();

  const foreground = PauseLoopNative.onForeground((e) => void handleForeground(e));
  if (foreground) subscriptions.push(foreground);

  const feed = PauseLoopNative.onFeedView((e) => void handleFeedView(e.packageName, e.view));
  if (feed) subscriptions.push(feed);

  const browser = PauseLoopNative.onBrowserUrl((e) => {
    // Gambling and adult sites come first: they are blocked, not paused.
    const guarded = guardCategories.length > 0 ? categoryOf(e.host, guardCategories) : null;
    if (guarded) {
      const key = `${e.packageName}|guard`;
      if (busy() || e.timestamp - (lastBrowserAt[key] ?? 0) < DEBOUNCE_MS) return;
      lastBrowserAt[key] = e.timestamp;
      void showSiteBlock(e.packageName, guarded);
      return;
    }
    const isAi = browserAiOn() && AI_HOSTS.some((h) => e.host === h || e.host.endsWith(`.${h}`));
    const site = isAi ? null : matchSite(e.host, blockedSites);
    if (!isAi && !site) return;
    // The URL bar is read on every content change; one question per visit.
    const key = `${e.packageName}|${site ?? 'ai'}`;
    const last = lastBrowserAt[key] ?? 0;
    if (busy() || e.timestamp - last < DEBOUNCE_MS) return;
    lastBrowserAt[key] = e.timestamp;
    if (isAi) {
      // A browser tab on an AI site gets the same Think first question as the app.
      void beginPause(e.packageName, 'ai', undefined, { fromBrowser: true });
    } else if (site) {
      // A site the user blocked gets the block screen, like an app.
      void beginPause(e.packageName, 'scroll', site, { fromBrowser: true, site });
    }
  });
  if (browser) subscriptions.push(browser);

  // A watched app was opened while this JavaScript was not running (after a
  // reboot, or once Android had closed the app). The native side brought the
  // app up for it and left the package here for us to decide on.
  const pending = await PauseLoopNative.consumePendingPause();
  // A gambling or adult site, opened while nothing was listening: "site|category|package".
  const site = pending?.startsWith('site|') ? pending.split('|') : null;
  if (site && (site[1] === 'gambling' || site[1] === 'adult') && site[2]) {
    await showSiteBlock(site[2], site[1]);
  } else if (pending) {
    await handleForeground({
      packageName: pending,
      source: 'accessibility',
      timestamp: Date.now(),
      watched: true,
    });
    // Nothing to show after all (a grace window, a module switched off): step
    // back out of the way to the app the user opened.
    if (!busy()) await PauseLoopNative.closePause();
  }
}

function removeSubscriptions(): void {
  subscriptions.forEach((s) => s.remove());
  subscriptions = [];
}

export function stopForegroundWatcher(): void {
  removeSubscriptions();
  void PauseLoopNative.stop();
}

/**
 * The chosen apps that are really paused: all of them with Premium, three
 * (plus every AI app) without (src/lib/premium.ts).
 */
function pausedApps(apps: { package: string; category: string; selected: boolean }[]): Set<string> {
  return activeApps(apps, isPremium(), useSettings.getState().baseline?.perAppDailyMinutes ?? {});
}

/** The chosen apps whose kind of pause (Scroll control, Think first) is switched on. */
function pausedAndOn(apps: { package: string; category: string; selected: boolean }[]): Set<string> {
  const settings = useSettings.getState();
  const category = new Map(apps.map((a) => [a.package, a.category]));
  return new Set(
    [...pausedApps(apps)].filter((p) => (category.get(p) === 'ai' ? settings.isModuleOn('ai') : settings.isModuleOn('scroll'))),
  );
}

/** The blocks and focus sessions that run, given Premium. */
async function runningBlocks() {
  const [schedules, sessions] = await Promise.all([listDeepPauseSchedules(), activeDeepPauseSessions()]);
  const premium = isPremium();
  return { schedules: activeSchedules(schedules, premium), sessions: activeSessions(sessions, premium) };
}

/**
 * AI sites in the browser get Think first only while Think first itself is on:
 * switching Think first off (Settings → Your apps) means no question anywhere,
 * and the address bar is no longer read for it.
 */
function browserAiOn(): boolean {
  const settings = useSettings.getState();
  return settings.isModuleOn('ai') && settings.isModuleOn('browserAi');
}

/**
 * Tell the native side which packages to react to, and — separately — the far
 * smaller list whose window content it may read. Content reading happens only
 * while Feed filter, Browser AI or website blocking is on (CLAUDE.md rule 2).
 */
export async function syncNativeWatchLists(): Promise<void> {
  const settings = useSettings.getState();
  const apps = useUsage.getState().apps;

  // The chosen apps, plus any app a block (schedule or focus session) covers —
  // but only while blocks are switched on.
  const watched = pausedApps(apps);
  const blocksOn = settings.isModuleOn('deep');
  const { schedules, sessions } = blocksOn ? await runningBlocks() : { schedules: [], sessions: [] };
  for (const sch of schedules) if (sch.enabled) sch.packages.forEach((p) => watched.add(p));
  for (const session of sessions) session.packages.forEach((p) => watched.add(p));
  const rules = settings.isModuleOn('hard') ? await listHardBlockRules() : [];
  rulePackages(rules).forEach((p) => watched.add(p));
  await PauseLoopNative.setWatchedPackages([...watched]);
  // While ScreenLimit is not running, the native side may bring it forward only
  // for an app something is switched on for right now (src/lib/wakeRules.ts).
  const wake = buildWakeRules({ pausedOn: pausedAndOn(apps), schedules, sessions, rules, now: new Date() });
  await PauseLoopNative.setWakeRules(wake.map(encodeWakeRule));

  // Only the apps with a surface switched on in Settings → Feed filter have
  // their screen read; every other app is never looked into.
  feedEnabled = await getSetting<FeedFilterEnabled>('feedFilter', {});
  const contentPackages: string[] = [];
  if (settings.isModuleOn('feed')) {
    contentPackages.push(...filteredPackages(feedEnabled));
  }
  // The browsers' address bar is read only for AI sites (Browser AI) or while
  // website blocking is on and there are sites on the list.
  blockedSites = settings.isModuleOn('websites') ? await getSetting<string[]>('blockedSites', []) : [];
  // Gambling and adult sites (free, src/lib/siteGuard.ts): the address bar is
  // read while at least one of the two is switched on.
  guardCategories = SITE_GUARD_ENABLED ? activeCategories(await currentSiteGuard()) : [];
  await PauseLoopNative.setGuardRules(encodeCategoryRules(guardCategories));
  if (browserAiOn() || blockedSites.length > 0 || guardCategories.length > 0) {
    const { BROWSER_PACKAGES } = await import('@/data/apps');
    contentPackages.push(...BROWSER_PACKAGES);
  }
  await PauseLoopNative.setContentReadingPackages([...new Set(contentPackages)]);
}

async function handleForeground(event: ForegroundEvent): Promise<void> {
  const { packageName } = event;

  // The screen went off: whatever was open is closed, like an app switch, but
  // a pause on screen stays where it is for when the screen comes back.
  if (packageName === SCREEN_OFF) {
    inside = null;
    if (current) await closeCurrent(new Date(event.timestamp));
    current = null;
    await nudgeOnSwitch(null, event.timestamp);
    await doomscrollOnSwitch(null, event.timestamp);
    return;
  }

  // The Doomscroll limit's check: the same app is still in front after the
  // limit. Not an app switch, so nothing else below applies.
  if (event.source === 'doomscroll') {
    if (busy()) {
      await doomscrollLater(packageName, event.timestamp);
      return;
    }
    const result = await doomscrollCheck(packageName, event.timestamp, usePause.getState().graceUntilFor(packageName)?.getTime() ?? 0);
    // The App limit or Daily limit ran out while the app was open: the longer
    // pause comes now, also inside a chosen time (a limit goes before a pause).
    if (result === 'limit') {
      const app = await getApp(packageName);
      await beginPause(packageName, 'scroll', app?.label, { ignoreGrace: true });
    }
    return;
  }

  // Moving around inside the app you are already in is not opening it again.
  if (staysInApp(inside, packageName, useSettings.getState().isModuleOn('doomscroll'))) return;
  if (inside !== packageName) inside = null;

  // Thinking first, then going to the AI app: that is the "tried it myself
  // first" the think timer is for, so it is recorded as such.
  const thinking = pauseShownAt !== null && event.timestamp < thinkingUntil;
  const active = usePause.getState().active;
  if (thinking && active && packageName === active.packageName) {
    // Keep the usage books straight, as for any other app switch.
    if (current && current.packageName !== packageName) await closeCurrent(new Date(event.timestamp));
    current = { packageName, since: event.timestamp };
    await usePause.getState().resolve('opened', { alternative: 'thought-first' });
    pauseScreenClosed();
    closePauseRoutes();
    return;
  }

  // Our own app is never reported, so an app switch while our pause is up means
  // the user left it without choosing. Forget that pause, or no app would ever
  // be paused again.
  if (!thinking && isPauseAbandoned(pauseShownAt, event.timestamp)) abandonPause();

  // Close the books on whatever was open before.
  if (current && current.packageName !== packageName) {
    await closeCurrent(new Date(event.timestamp));
  }
  // Leaving an app ends its nudge and its doomscroll stretch, too.
  void nudgeOnSwitch(packageName, event.timestamp);
  void doomscrollOnSwitch(packageName, event.timestamp);
  // The first app switch of the morning brings the Detox Together note.
  void detoxMorningTick(new Date(event.timestamp));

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
  if (busy()) return;

  const now = event.timestamp;
  if (packageName === lastHandledPackage && now - lastHandledAt < DEBOUNCE_MS) return;
  lastHandledPackage = packageName;
  lastHandledAt = now;

  current = { packageName, since: now };

  const app = await getApp(packageName);
  const known = app?.category ?? categoryFor(packageName);
  // An app that is neither a scroll nor an AI app is still blocked when the
  // user put it in a block; it then gets the regular block screen.
  const category = known === 'other' ? ((await blockCovers(packageName)) ? 'scroll' : null) : known;
  if (!category) return;

  await beginPause(packageName, category, app?.label);
}

/**
 * The name the block screens show: the stored one, else the name Android gives
 * the app, never its system name. An app that is only in a block was never
 * chosen, so it has no stored name (Geoff, 2026-09-29: "com.…" on a block screen).
 */
async function nameOf(packageName: string, ...names: (string | undefined)[]): Promise<string> {
  const icons = useAppIcons.getState();
  if (!icons.loaded && !names.some((n) => n && !looksLikePackageName(n))) {
    await icons.load().catch(() => undefined);
  }
  return appName(packageName, ...names, useAppIcons.getState().labels[packageName]);
}

/** Work out what this app deserves right now, and show it. */
async function beginPause(
  packageName: string,
  category: 'scroll' | 'ai',
  label?: string,
  opts: { fromBrowser?: boolean; site?: string; ignoreGrace?: boolean } = {},
): Promise<void> {
  if (busy()) return;
  pausePending = true;
  try {
    await decideAndShow(packageName, category, label, opts.fromBrowser ?? false, opts.site ?? null, opts.ignoreGrace ?? false);
  } finally {
    pausePending = false;
  }
}

async function decideAndShow(
  packageName: string,
  category: 'scroll' | 'ai',
  label: string | undefined,
  fromBrowser: boolean,
  site: string | null,
  ignoreGrace = false,
): Promise<void> {
  const settings = useSettings.getState();
  const pause = usePause.getState();

  const [todayUsage, apps, budgetMin, strictBudgetMin, rules, { sessions, schedules }, persisted] = await Promise.all([
    systemUsage.today(),
    listApps(),
    getBudget(),
    getStrictBudget(),
    listHardBlockRules(),
    runningBlocks(),
    loadPauseWindows(),
  ]);
  const app = apps.find((a) => a.package === packageName);
  // The budget counts Android's own screen time for the chosen apps today.
  const usedMin = sumPackages(
    todayUsage,
    new Set(apps.filter((a) => a.selected).map((a) => a.package)),
  );

  const now = new Date();
  // Blocks (Focus, schedules, strict) only count while that module is on.
  const blocksOn = settings.isModuleOn('deep');
  const deep = blocksOn ? activePackages(sessions, schedules, now) : { packages: new Set<string>(), unbreakable: false };
  const inBlock = !site && deep.packages.has(packageName);
  // Blocks and hard-block rules are about apps; a website has its own list.
  const deepCoversThis = !site && deep.packages.has(packageName) && deep.unbreakable;

  const hardRule = !site && settings.isModuleOn('hard')
    ? activeRule(rules, {
        now,
        packageName,
        budgetUsedMin: usedMin,
        // Raising the limit today loosens a strict rule only from tomorrow.
        budgetMin: strictBudgetMin,
        deepPauseActive: deep.packages.has(packageName),
      })
    : null;

  const decision = decidePause({
    packageName,
    category,
    // A browser on an AI site is paused because Browser AI is on, and an app
    // in a running block or a strict rule is blocked because the user put it
    // there, whether or not either is one of the chosen apps.
    selected: fromBrowser || pausedApps(apps).has(packageName) || deep.packages.has(packageName) || hardRule !== null,
    modules: {
      // A blocked website follows the Websites switch, and an app inside a
      // running block follows Blocks, whatever Scroll control says.
      scroll: site ? settings.isModuleOn('websites') : settings.isModuleOn('scroll') || inBlock,
      ai: settings.isModuleOn('ai'),
      budget: settings.isModuleOn('budget'),
      hard: settings.isModuleOn('hard'),
      deep: settings.isModuleOn('deep'),
    },
    firmness: settings.firmness,
    // An app with its own timer (GM1) runs out on its own minutes; any other
    // chosen app on the day's budget for all of them.
    budget: (settings.appTimers[packageName] ?? 0) > 0
      ? budgetStatus(todayUsage.perPackage[packageName] ?? 0, settings.appTimers[packageName]!)
      : budgetStatus(usedMin, budgetMin),
    openCountToday: await openCountForToday(packageName),
    // Windows survive Android closing the app: memory, or what was saved.
    // A limit that ran out inside the app goes before the window it was opened with.
    graceUntil: ignoreGrace ? null : latest(pause.graceUntilFor(graceKey(packageName, site)), persisted.grace[graceKey(packageName, site)]),
    unlockedUntil: latest(pause.unlockedUntilFor(packageName), persisted.unlocked[packageName]),
    hardBlocked: hardRule !== null,
    deepPauseActive: deepCoversThis,
    now,
  });

  if (decision.kind === 'none') {
    // In a chosen app without a pause (a grace window, say): time there counts
    // towards a nudge.
    if (!site && !fromBrowser && category === 'scroll' && pausedApps(apps).has(packageName)) {
      inside = packageName;
      const name = await nameOf(packageName, app?.label, label);
      void startNudgeSession(packageName, name);
      void doomscrollStart(packageName, name);
    }
    return;
  }

  // Name the block this open falls in, for the block screen's first line. A
  // strict one (session or schedule) is the one that decides, so it names the
  // block; among equals, the one that ends last.
  const candidates = [
    ...sessions
      .filter((x) => isSessionActive(x, now) && x.packages.includes(packageName))
      .map((x) => ({ label: x.label, until: x.endsAt, strict: x.unbreakable })),
    ...schedules
      .filter((x) => x.packages.includes(packageName) && isScheduleActive(x, now))
      .map((x) => ({ label: x.label, until: nextWindow(x, now)?.end.getTime() ?? 0, strict: x.unbreakable })),
  ].sort((p, q) => Number(q.strict) - Number(p.strict) || q.until - p.until);
  const block = inBlock && candidates[0] ? { label: candidates[0].label, until: candidates[0].until } : null;


  // A pause or block screen comes up: the user is no longer simply in the app.
  inside = null;

  if (decision.kind === 'hard-block') {
    // Bring our own UI forward first; routing alone would leave the user looking
    // at the app they just opened.
    if (!(await PauseLoopNative.showPause(packageName, 'hard-block')) && PauseLoopNative.available) {
      return;
    }
    pauseShownAt = Date.now();
    router.push({
      pathname: '/pause/hard-block',
      params: {
        package: packageName,
        label: await nameOf(packageName, label, app?.label),
        source: decision.source,
        rule: hardRule?.id ?? '',
        // When a strict block (focus session or schedule) ends, so the screen
        // can say when the app opens again.
        until: decision.source === 'deep-pause' && block ? String(block.until) : '',
        blockLabel: decision.source === 'deep-pause' && block ? block.label : '',
      },
    });
    return;
  }

  const isNight = settings.nightModeEnabled && isNightHour(now);
  await pause.begin({
    block,
    site,
    packageName,
    appLabel: await nameOf(packageName, label, app?.label),
    category,
    shape: decision.shape,
    overBudget: decision.kind === 'pause' ? decision.overBudget : false,
    isNight,
  });

  const route = decision.kind === 'think-first' ? 'think-first' : 'pause';
  const brought = await PauseLoopNative.showPause(packageName, route);
  if (!brought && PauseLoopNative.available) {
    // We cannot show anything, so do not leave a half-finished pause recorded.
    await pause.resolve('opened');
    return;
  }
  pauseShownAt = Date.now();
  router.push(decision.kind === 'think-first' ? '/pause/think-first' : '/pause/pause');
}

/**
 * F1 — an endless surface the user switched off came on screen. Show the
 * friendly overlay once per visit, over the app, and only for the surfaces the
 * user chose in Settings → Feed filter.
 */
async function handleFeedView(packageName: string, view: string): Promise<void> {
  if (!useSettings.getState().isModuleOn('feed')) return;
  const now = Date.now();
  // A feed on screen while our overlay is up means the user left the overlay.
  if (isPauseAbandoned(pauseShownAt, now)) abandonPause();
  if (
    !shouldBlockFeed({
      enabled: feedEnabled,
      packageName,
      view,
      graceUntil: feedGraceUntil[packageName] ?? null,
      lastShownAt: feedShownAt[packageName] ?? null,
      busy: busy(),
      now,
    })
  ) {
    return;
  }
  feedShownAt[packageName] = now;
  // The first feed after a "show it for 10 minutes" window: the end (FF3).
  const ended = feedEndedAfterGrace(feedGraceUntil[packageName] ?? null, now);
  delete feedGraceUntil[packageName];
  pausePending = true;
  try {
    const brought = await PauseLoopNative.showPause(packageName, 'feed-blocked');
    if (!brought && PauseLoopNative.available) return;
    pauseShownAt = Date.now();
    router.push({ pathname: '/pause/feed-blocked', params: { package: packageName, view, ended: ended ? '1' : '' } });
  } finally {
    pausePending = false;
  }
}

/** The think timer started: leaving to think elsewhere is fine for a while. */
export function thinkingStarted(seconds: number): void {
  thinkingUntil = Date.now() + (seconds + 60) * 1000;
}

/** "Let me carry on" on the Feed filter overlay: no overlay for a while. */
export function allowFeedFor(packageName: string): void {
  feedGraceUntil[packageName] = Date.now() + GRACE_WINDOW_MIN * 60_000;
}

export {
  cancelStrictCooldown,
  openAfterCooldown,
  openInEmergency,
  startStrictCooldown,
  strictCooldownState,
  strictEmergencies,
} from './strictCooldown';

function latest(a: Date | null, b: number | undefined): Date | null {
  const bt = b ?? 0;
  if (!a) return bt ? new Date(bt) : null;
  return a.getTime() >= bt ? a : new Date(bt);
}

/** True when a running focus session or schedule covers this app now. */
/**
 * Whether a block or a strict rule covers this app, so an app outside the
 * scroll and AI lists (a game, a shop) still gets the block screen when the
 * user put it in one.
 */
async function blockCovers(packageName: string): Promise<boolean> {
  const settings = useSettings.getState();
  if (settings.isModuleOn('hard') && rulePackages(await listHardBlockRules()).has(packageName)) return true;
  if (!settings.isModuleOn('deep')) return false;
  const { sessions, schedules } = await runningBlocks();
  return activePackages(sessions, schedules, new Date()).packages.has(packageName);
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
  pauseShownAt = null;
  thinkingUntil = 0;
  lastHandledAt = Date.now();
}

/**
 * Close whatever pause screen is up and hand the phone back: 'home' for "Let it
 * go", 'app' for every way of opening the app anyway.
 *
 * `router.dismissAll()` is not enough here: the pause screens are a stack of
 * their own, and from a later step (need → alternative, the think timer) it
 * only goes back to the first pause screen, which then stays behind, empty,
 * for the next time the user opens ScreenLimit.
 */
export async function leavePause(to: 'home' | 'app'): Promise<void> {
  pauseScreenClosed();
  if (to === 'home') await PauseLoopNative.goHome();
  else await PauseLoopNative.closePause();
  closePauseRoutes();
}

/** Close the pause screens and go somewhere in ScreenLimit itself (Websites, say). */
export function leavePauseTo(path: '/blocks?tab=websites'): void {
  pauseScreenClosed();
  closePauseRoutes();
  try {
    router.push(path);
  } catch {
    // Navigation not mounted yet.
  }
}

function closePauseRoutes(): void {
  try {
    router.dismissTo(useSettings.getState().onboardingDone ? '/(tabs)/today' : '/');
  } catch {
    // Navigation not mounted yet: there is no pause screen to close either.
  }
}

/** The user walked away from a pause without choosing. Nothing is recorded. */
function abandonPause(): void {
  pauseShownAt = null;
  usePause.getState().clear();
  closePauseRoutes();
}
