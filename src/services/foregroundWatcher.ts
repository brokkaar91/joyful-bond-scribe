import { AppState, Platform } from 'react-native';
import { router } from 'expo-router';

import { AI_HOSTS, categoryFor, isNeverPaused } from '@/data/apps';
import { appName, looksLikePackageName } from '@/lib/appName';
import { SITE_GUARD_ENABLED } from '@/config/features';
import { activeRule, rulePackages } from '@/lib/hardBlock';
import { activePackages, isScheduleActive, isSessionActive, nextWindow } from '@/lib/deepPause';
import { decidePause, isPauseAbandoned, staysInApp } from '@/lib/pauseDecision';
import { pauseShape } from '@/lib/firmness';
import { activeApps } from '@/lib/premium';
import { matchSite } from '@/lib/sites';
import { categoryOf, encodeCategoryRules, type SiteCategory } from '@/lib/siteCategories';
import { activeCategories } from '@/lib/siteGuard';
import { buildWakeRules, encodeWakeRule } from '@/lib/wakeRules';
import {
  getApp,
  getBudget,
  getSetting,
  listApps,
  loadLabArms,
  openCountToday,
  saveLabArms,
  updatePauseOutcome,
} from '@/db/repositories';
import { limitedApps, limitFor } from '@/lib/appTimers';
import { budgetStatus } from '@/lib/budget';
import { dayKey } from '@/lib/day';
import { isDoneForToday } from '@/lib/doneForToday';
import { sumPackages } from '@/lib/usage';
import * as systemUsage from '@/services/usage';
import { isSuccess, updateArm } from '@/lib/lab';
import { HOME_SCREEN, PauseLoopNative, SCREEN_OFF, type ForegroundEvent } from '@/native/PauseLoopNative';
import { runningBlocks, strictCount, strictRules } from '@/services/blocks';
import { dealStateOf, firstDeals, stopDealWatch, watchDeal } from '@/services/deal';
import {
  doomscrollCheck,
  doomscrollChoice,
  doomscrollEnd,
  doomscrollLater,
  doomscrollOnSwitch,
  doomscrollStart,
  type Due,
} from '@/services/doomscroll';
import { cancelCheckIn, nudgeOnSwitch, startNudgeSession } from '@/services/nudges';
import { graceKey, readPauseWindows, usePause, type PauseBlock } from '@/store/pause';
import { dealMode, useDeal } from '@/store/deal';
import { isPremium } from '@/store/premium';
import { useAppIcons } from '@/store/icons';
import { useSettings } from '@/store/settings';
import { currentSiteGuard } from '@/store/siteGuard';
import { useUsage } from '@/store/usage';
import { isNightHour } from '@/theme/night';
import { tickTimeLeftWidget } from '@/widgets/timeLeftState';

/**
 * The bridge between the native detector and the pause flow.
 *
 * The native side only says "this package came to the foreground". Every
 * decision — whether to pause, how long, whether the budget or a hard block
 * applies — is made here in TypeScript (CLAUDE.md rule 10).
 *
 * One visit, from start to end (the audit of 2026-12-21):
 *
 *   an app opens → decide once: a pause, a strict block, or nothing
 *   nothing, or "Open anyway" → the user is `inside` (enterApp)
 *   inside → no new pause, whatever they tap there; only what is due next can
 *            come up: a block that begins, a limit that runs out, the Scroll limit
 *   another app, the home screen, the screen off, ScreenLimit itself → they left
 *            (leaveApp); back within a minute is the same visit, later is a new one
 *
 * Every app switch goes through one queue, in the order it happened, so two
 * quick ones can never decide against each other.
 *
 * With one agreement per app (`dealMode`, docs/AFSPRAAK.md) the visits are the
 * same, but the sentence decides instead of the separate limits and blocks:
 * the parts marked "agreement" below. Websites work the same in both.
 */

/** Ignore a repeat of the same package within this window. */
const DEBOUNCE_MS = 1200;

/** The home screen this soon after our pause came up still belongs to opening the app. */
const HOME_SETTLE_MS = 700;

/** An app switch that takes longer than this to handle must not hold up the ones after it. */
const HANDLE_TIMEOUT_MS = 10_000;

/** Leaving an app refreshes the numbers at most this often … */
const REFRESH_EVERY_MS = 60_000;
/** … and coming to the home screen, where the widget is, nearly always. */
const HOME_REFRESH_EVERY_MS = 5_000;

type Current = { packageName: string; since: number; watched: boolean } | null;

let current: Current = null;
let lastHandledAt = 0;
let lastHandledPackage = '';
let lastRefreshAt = 0;
/** A chosen app was used since the numbers were read. */
let numbersStale = false;

/** An app the user is in without a pause in the way. */
type Inside = { packageName: string; label: string; /** Chosen: nudges and the Scroll limit count there. */ chosen: boolean };
let inside: Inside | null = null;

/** The app or site the pause or block screen on top now is about. */
type Over = Inside & { kind: 'pause' | 'block' | 'scroll' | 'site'; /** For a site: the browser they were in, if that is a visit too. */ resume: Inside | null };
let over: Over | null = null;

/** What is in front right now, as last reported; known at once, before its turn in the queue. */
let front: string | null = null;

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
/** Website blocking: the sites on the user's list. */
let blockedSites: string[] = [];

/** The site categories that are switched on (gambling, adult), kept for the address-bar events. */
let guardCategories: SiteCategory[] = [];

/** A gambling or adult site is open in a browser: its own block screen (PK5). */
async function showSiteBlock(packageName: string, category: SiteCategory): Promise<void> {
  if (busy()) return;
  pausePending = true;
  try {
    if (!(await mayComeUp())) return;
    if (!(await PauseLoopNative.showPause(packageName, 'site-blocked')) && PauseLoopNative.available) return;
    shown({ packageName, label: '', chosen: false, kind: 'site', resume: inside });
    router.push({ pathname: '/pause/site-blocked', params: { package: packageName, category } });
  } finally {
    pausePending = false;
  }
}

function busy(): boolean {
  return pausePending || pauseShownAt !== null;
}

/**
 * Whether a screen of ours can come up over another app at all. From Android 10
 * a screen from the background is refused, silently, unless the accessibility
 * service is on or "Display over other apps" is allowed (only the backup needs
 * that one, so the setup does not ask for it). Without this the pause counted
 * as shown, and stood waiting for the next time ScreenLimit was opened.
 */
async function mayComeUp(): Promise<boolean> {
  if (!PauseLoopNative.available || (Platform.OS === 'android' && Number(Platform.Version) < 29)) return true;
  const phone = await PauseLoopNative.getPermissionStatus();
  return phone.accessibility || phone.overlay;
}

/** A pause or block screen of ours is up now, over this app. */
function shown(what: Over): void {
  pauseShownAt = Date.now();
  over = what;
  // It is on screen, so the user is no longer simply in the app.
  inside = null;
}

/** Every app switch waits its turn: see the top of this file. */
let events: Promise<void> = Promise.resolve();
function onEvent(event: ForegroundEvent): Promise<void> {
  // Not an app switch: a minute passed on the home screen, and a Focus runs.
  if (event.source === 'widget') return tickTimeLeftWidget();
  if (event.source !== 'doomscroll') front = event.packageName;
  events = events.then(async () => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const late = new Promise<void>((done) => {
      timer = setTimeout(done, HANDLE_TIMEOUT_MS);
    });
    try {
      await Promise.race([handleForeground(event), late]);
    } catch (e: unknown) {
      console.warn('An app switch could not be handled', e);
    } finally {
      clearTimeout(timer);
    }
  });
  return events;
}

export async function startForegroundWatcher(): Promise<void> {
  // Only drop our own subscriptions. Stopping the native side here would take
  // the fallback detector (and its notification) down and up on every restart.
  removeSubscriptions();

  // What Android closing the app must not erase: the windows given before.
  await Promise.all([readPauseWindows(), useDeal.getState().load()]);
  await syncNativeWatchLists();
  await PauseLoopNative.start();

  const foreground = PauseLoopNative.onForeground((e) => void onEvent(e));
  if (foreground) subscriptions.push(foreground);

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
    await onEvent({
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
 * The chosen apps that are really paused: all of them with Premium, one
 * (plus every AI app) without (src/lib/premium.ts).
 */
function pausedApps(apps: { package: string; category: string; selected: boolean }[]): Set<string> {
  const { baseline, freeApp } = useSettings.getState();
  return activeApps(apps, isPremium(), baseline?.perAppDailyMinutes ?? {}, freeApp);
}

/** Agreement: the chosen apps that have one. AI apps have no turns; they have Think first. */
function dealApps(apps: { package: string; category: string; selected: boolean }[]): Set<string> {
  const ai = new Set(apps.filter((a) => a.category === 'ai').map((a) => a.package));
  return new Set([...pausedApps(apps)].filter((p) => !ai.has(p)));
}

/** The chosen apps whose kind of pause (Scroll control, Think first) is switched on. */
function pausedAndOn(apps: { package: string; category: string; selected: boolean }[]): Set<string> {
  const settings = useSettings.getState();
  const category = new Map(apps.map((a) => [a.package, a.category]));
  return new Set(
    [...pausedApps(apps)].filter((p) => (category.get(p) === 'ai' ? settings.isModuleOn('ai') : settings.isModuleOn('scroll'))),
  );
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
 * while Browser AI or website blocking is on (CLAUDE.md rule 2).
 */
export async function syncNativeWatchLists(): Promise<void> {
  const settings = useSettings.getState();
  const apps = useUsage.getState().apps;

  if (dealMode()) {
    // Agreement: every app that has one, at any hour; inside a turn it is quiet.
    const mine = [...dealApps(apps)];
    await useDeal.getState().ensure(mine, await firstDeals());
    await PauseLoopNative.setWatchedPackages(mine);
    await PauseLoopNative.setWakeRules(mine.map((pkg) => encodeWakeRule({ pkg, kind: 'always' })));
  } else {
    // The chosen apps, plus any app a block (schedule or focus session) covers —
    // but only while blocks are switched on.
    const watched = pausedApps(apps);
    const { schedules, sessions } = await runningBlocks();
    for (const sch of schedules) if (sch.enabled) sch.packages.forEach((p) => watched.add(p));
    for (const session of sessions) session.packages.forEach((p) => watched.add(p));
    const rules = await strictRules();
    rulePackages(rules).forEach((p) => watched.add(p));
    await PauseLoopNative.setWatchedPackages([...watched]);
    // While ScreenLimit is not running, the native side may bring it forward only
    // for an app something is switched on for right now (src/lib/wakeRules.ts).
    const wake = buildWakeRules({ pausedOn: pausedAndOn(apps), schedules, sessions, rules, now: new Date() });
    await PauseLoopNative.setWakeRules(wake.map(encodeWakeRule));
  }

  // Only the browsers' address bar is ever read; no other app is looked into.
  const contentPackages: string[] = [];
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
  const { packageName, timestamp } = event;

  // The native timer: the same app is still in front, and something is due.
  // Not an app switch, so nothing else below applies.
  if (event.source === 'doomscroll') {
    await handleDue(packageName, timestamp);
    return;
  }

  // The screen went off: whatever was open is left, but a pause on screen stays
  // where it is for when the screen comes back.
  if (packageName === SCREEN_OFF) {
    await leaveApp(timestamp, null);
    return;
  }

  // The home screen: the app is left, and so is a pause that was not answered.
  if (packageName === HOME_SCREEN) {
    if (pauseShownAt !== null && timestamp - pauseShownAt > HOME_SETTLE_MS) await abandonPause(null, timestamp);
    await leaveApp(timestamp, null);
    homeScreenShown(timestamp);
    return;
  }

  // Moving around inside the app you are already in is not opening it again.
  if (staysInApp(inside?.packageName ?? null, packageName)) return;

  // The app underneath can still open a window of its own while our pause is
  // plainly in front (a slow start): that is not the user going back to it.
  if (pauseShownAt !== null && over?.packageName === packageName && AppState.currentState === 'active') return;

  // Thinking first, then going to the AI app: that is the "tried it myself
  // first" the think timer is for, so it is recorded as such.
  const thinking = pauseShownAt !== null && timestamp < thinkingUntil;
  const active = usePause.getState().active;
  if (thinking && active && packageName === active.packageName) {
    // Keep the usage books straight, as for any other app switch.
    if (current && current.packageName !== packageName) await closeCurrent(timestamp);
    current = { packageName, since: timestamp, watched: event.watched };
    await usePause.getState().resolve('opened', { alternative: 'thought-first' });
    pauseScreenClosed();
    closePauseRoutes();
    return;
  }

  // Our own app is never reported, so an app switch while our pause is up means
  // the user left it without choosing. Forget that pause, or no app would ever
  // be paused again. Another watched app in front settles it at once: a link
  // that opens the browser and then YouTube is a pause for YouTube.
  const elsewhere = event.watched && over !== null && over.packageName !== packageName;
  if (!thinking && pauseShownAt !== null && (elsewhere || isPauseAbandoned(pauseShownAt, timestamp))) {
    if (await abandonPause(packageName, timestamp)) return;
  }

  await leaveApp(timestamp, packageName);

  if (isNeverPaused(packageName)) {
    current = null;
    return;
  }

  // An app the user did not select is still recorded as the current app — that
  // is how the previous app's session gets closed — but it is never paused.
  if (!event.watched) {
    current = { packageName, since: timestamp, watched: false };
    return;
  }

  // Our own pause coming to the front is not a new app to react to.
  if (busy()) return;

  if (packageName === lastHandledPackage && timestamp - lastHandledAt < DEBOUNCE_MS) return;
  lastHandledPackage = packageName;
  lastHandledAt = timestamp;

  current = { packageName, since: timestamp, watched: true };

  // An app that is only in a block (a game, a shop) gets the same screens as a
  // chosen one; whether anything is due for it now is decided below.
  const app = await getApp(packageName);
  const category = (app?.category ?? categoryFor(packageName)) === 'ai' ? 'ai' : 'scroll';
  await beginPause(packageName, category, app?.label);
}

/**
 * The user is in this app now, without a pause in the way: opened in the same
 * visit, or with "Open anyway". From here time counts towards a nudge and the
 * Scroll limit (a chosen app), and a block or limit that comes is waited for.
 * `afterPause`: straight from a pause of ours, so a limit keeps quiet for a while.
 */
function enterApp(app: Inside, afterPause = false): void {
  inside = app;
  if (dealMode()) {
    void watchDeal(app.packageName);
    return;
  }
  if (app.chosen) void startNudgeSession(app.packageName, app.label);
  void doomscrollStart(app.packageName, app.label, app.chosen, afterPause);
}

/** The app that was open is not in front any more; `to` is what is, or null (home, screen off, ScreenLimit). */
async function leaveApp(at: number, to: string | null): Promise<void> {
  const was = inside;
  inside = null;
  // Opening the last app again after being somewhere else is a real opening,
  // not the same report twice.
  if (to !== lastHandledPackage) lastHandledPackage = '';
  // Agreement: the turn's own clock goes on, and says what happens on coming back.
  if (dealMode()) {
    if (was) await stopDealWatch();
    if (current && current.packageName !== to) await closeCurrent(at);
    return;
  }
  // Back within a minute is the same visit; after that, a new opening.
  if (was) await usePause.getState().leftApp(was.packageName, at);
  if (current && current.packageName !== to) await closeCurrent(at);
  // Leaving an app ends its nudge and its scroll stretch, too.
  await nudgeOnSwitch(to, at);
  await doomscrollOnSwitch(to, at);
}

/**
 * ScreenLimit itself came to the front. Our own app is never reported as an app
 * switch, so the root layout says so; a pause of ours coming up is not it.
 */
export function ownAppOpened(now = Date.now()): Promise<void> {
  if (busy()) return Promise.resolve();
  front = null;
  events = events
    .then(async () => {
      if (!busy()) await leaveApp(now, null);
    })
    .catch(() => undefined);
  return events;
}

/** Something is due in the app that is open: the next stop, or the Scroll limit. */
async function handleDue(packageName: string, at: number): Promise<void> {
  if (dealMode()) {
    // Agreement: the turn is over, the night began, or it was closed meanwhile.
    // Behind a pause of ours (a website, say) it waits: coming back to the app asks again.
    if (!busy() && inside?.packageName === packageName) await beginPause(packageName, 'scroll', inside.label, { because: 'limit' });
    return;
  }
  if (busy()) {
    await doomscrollLater(packageName, at);
    return;
  }
  const app = inside;
  if (app?.packageName !== packageName) return;
  // Ten minutes given by the emergency open (or an early open) are free of pauses.
  if ((usePause.getState().unlockedUntilFor(packageName)?.getTime() ?? 0) > at + 1000) {
    await doomscrollLater(packageName, at);
    return;
  }
  const due = await doomscrollCheck(packageName, at);
  if (!due) return;
  if (due.why === 'scroll') {
    await showScrollPause(app, due, at);
    return;
  }
  // A block began (or its ten minutes are up), or a limit ran out. Nothing to
  // show after all, a changed setting say: the visit just goes on.
  await beginPause(packageName, 'scroll', app.label, { because: due.why });
  if (inside?.packageName === packageName) void doomscrollStart(packageName, app.label, app.chosen);
}

/** The Scroll limit pause, over the app the user is still scrolling in. */
async function showScrollPause(app: Inside, due: Extract<Due, { why: 'scroll' }>, at: number): Promise<void> {
  pausePending = true;
  try {
    // It takes the place of a check-in that was waiting: one moment, not two.
    await cancelCheckIn(app.packageName, at);
    if (!(await mayComeUp()) || (!(await PauseLoopNative.showPause(app.packageName, 'doomscroll')) && PauseLoopNative.available)) {
      await doomscrollChoice('more', at);
      return;
    }
    shown({ ...app, kind: 'scroll', resume: null });
    router.push({
      pathname: '/pause/doomscroll',
      params: {
        package: app.packageName,
        label: due.label,
        minutes: String(due.minutes),
        loops: String(due.loops),
        late: due.late ? '1' : '0',
      },
    });
  } finally {
    pausePending = false;
  }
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

type PauseOptions = {
  fromBrowser?: boolean;
  site?: string;
  /** Asked again while the app is open: a limit ran out, or a block began. */
  because?: 'limit' | 'block';
};

/** Work out what this app deserves right now, and show it. */
async function beginPause(packageName: string, category: 'scroll' | 'ai', label?: string, opts: PauseOptions = {}): Promise<void> {
  if (busy()) return;
  pausePending = true;
  try {
    await decideAndShow(packageName, category, label, opts);
  } finally {
    pausePending = false;
  }
}

async function decideAndShow(
  packageName: string,
  category: 'scroll' | 'ai',
  label: string | undefined,
  { fromBrowser = false, site = null, because }: Omit<PauseOptions, 'site'> & { site?: string | null },
): Promise<void> {
  const settings = useSettings.getState();
  const pause = usePause.getState();
  // Windows survive Android closing the app: read back once, then kept in memory.
  await readPauseWindows();
  if (dealMode() && !site && !fromBrowser) {
    await decideDeal(packageName, label, because !== undefined);
    return;
  }

  const [todayUsage, apps, budgetMin, rules, { sessions, schedules }] = await Promise.all([
    systemUsage.today(),
    listApps(),
    getBudget(),
    strictRules(),
    runningBlocks(),
  ]);
  const app = apps.find((a) => a.package === packageName);
  // The total counts Android's own screen time today, for the apps with a limit.
  const usedMin = sumPackages(
    todayUsage,
    limitedApps(apps.filter((a) => a.selected).map((a) => a.package), settings.appTimers),
  );
  const strict = await strictCount(todayUsage);
  const limit = limitFor(packageName, settings.appTimers, budgetMin);

  const now = new Date();
  // Blocks (Focus, schedules, strict) are about apps; a website has its own list.
  const deep = activePackages(sessions, schedules, now);
  const inBlock = !site && deep.packages.has(packageName);
  const chosen = pausedApps(apps).has(packageName);

  const hardRule = site
    ? null
    : activeRule(rules, {
        now,
        packageName,
        budgetUsedMin: strict.usedMin,
        // Raising the limit today loosens a strict rule only from tomorrow.
        budgetMin: strict.limitMin,
        deepPauseActive: deep.packages.has(packageName),
      });

  const decision = decidePause({
    packageName,
    category,
    // A browser on an AI site is paused because Browser AI is on, and an app
    // in a running block or a strict rule is blocked because the user put it
    // there, whether or not either is one of the chosen apps.
    selected: fromBrowser || chosen || inBlock || hardRule !== null,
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
    // An app runs out on its own minutes; "no limit" never runs out.
    budget: limit ? budgetStatus(limit.scope === 'app' ? (todayUsage.perPackage[packageName] ?? 0) : usedMin, limit.min) : 'under',
    openCountToday: await openCountToday(graceKey(packageName, site)),
    // Inside a block the ten minutes of that block count, not the visit the app
    // was opened in before it began; a limit that ran out goes before both.
    graceUntil: because === 'limit' ? null : pause.graceUntilFor(graceKey(packageName, site, inBlock)),
    unlockedUntil: site ? null : pause.unlockedUntilFor(packageName),
    hardBlocked: hardRule !== null,
    deepPauseActive: !site && deep.strict.has(packageName),
    now,
  });

  // Asked while the app is open: only what it was asked for may interrupt.
  const nothingDue =
    decision.kind === 'none' ||
    (because === 'limit' && decision.kind === 'pause' && !decision.overBudget && !inBlock) ||
    (because === 'block' && decision.kind !== 'hard-block' && !inBlock);
  if (nothingDue) {
    // In the app without a pause: the same visit, or nothing is due for it now.
    if (!because && !site && !fromBrowser) {
      enterApp({ packageName, label: await nameOf(packageName, app?.label, label), chosen: chosen && category === 'scroll' });
    }
    return;
  }

  // Deciding took a moment. Someone who opened the app by mistake and is
  // already somewhere else does not need a pause for it.
  if (front !== null && front !== packageName) return;

  // Nothing of ours can come up now: the app is simply open, and nothing is
  // written down for a pause that nobody saw.
  if (!(await mayComeUp())) {
    if (!because && !site && !fromBrowser) {
      enterApp({ packageName, label: await nameOf(packageName, app?.label, label), chosen: chosen && category === 'scroll' });
    }
    return;
  }

  // Name the block this open falls in, for the block screen's first line. A
  // strict one (session or schedule) is the one that decides, so it names the
  // block; among equals, the one that ends last.
  const candidates: (PauseBlock & { strict: boolean })[] = [
    ...sessions
      .filter((x) => isSessionActive(x, now) && x.packages.includes(packageName))
      .map((x) => ({ label: x.label, until: x.endsAt, strict: x.unbreakable, ...(isDoneForToday(x) ? { today: true, since: x.startedAt } : {}) })),
    ...schedules
      .filter((x) => x.packages.includes(packageName) && isScheduleActive(x, now))
      .map((x) => ({ label: x.label, until: nextWindow(x, now)?.end.getTime() ?? 0, strict: x.unbreakable })),
  ].sort((p, q) => Number(q.strict) - Number(p.strict) || q.until - p.until);
  const [first] = candidates;
  const block: PauseBlock | null =
    inBlock && first ? { label: first.label, until: first.until, ...(first.today ? { today: true, since: first.since } : {}) } : null;

  const about = {
    packageName,
    label: await nameOf(packageName, label, app?.label),
    chosen: chosen && category === 'scroll',
    // A site opens inside the browser: that visit goes on after the choice.
    resume: site ? inside : null,
  };

  if (decision.kind === 'hard-block') {
    // Bring our own UI forward first; routing alone would leave the user looking
    // at the app they just opened.
    if (!(await PauseLoopNative.showPause(packageName, 'hard-block')) && PauseLoopNative.available) {
      return;
    }
    shown({ ...about, kind: 'block' });
    // A pause of ours is a break: what comes after it starts from zero.
    void nudgeOnSwitch(null);
    void doomscrollEnd();
    router.push({
      pathname: '/pause/hard-block',
      params: {
        package: packageName,
        label: about.label,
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
    appLabel: about.label,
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
    if (!site) enterApp({ packageName, label: about.label, chosen: about.chosen });
    return;
  }
  shown({ ...about, kind: site ? 'site' : 'pause' });
  if (!site) {
    void nudgeOnSwitch(null);
    void doomscrollEnd();
  }
  router.push(decision.kind === 'think-first' ? '/pause/think-first' : '/pause/pause');
}

/**
 * Agreement: what the sentence says about this app now. Nothing in a turn that
 * runs; else the shield, which says itself which word of the sentence applies.
 * `due`: the app was open already and its time is over, so it is no new opening.
 */
async function decideDeal(packageName: string, label: string | undefined, due: boolean): Promise<void> {
  const settings = useSettings.getState();
  const pause = usePause.getState();
  const apps = await listApps();
  const app = apps.find((a) => a.package === packageName);
  const about: Inside = { packageName, label: await nameOf(packageName, app?.label, label), chosen: true };
  const moment = dealApps(apps).has(packageName) ? await dealStateOf(packageName) : null;
  if (!moment) {
    // Taken off the list, or resting on the free version: nothing to wait for.
    inside = about;
    return;
  }
  if (moment.state.kind === 'open') {
    enterApp(about);
    return;
  }
  // Already somewhere else, or nothing of ours can come up: the app is simply open.
  if (front !== null && front !== packageName) return;
  if (!(await mayComeUp())) {
    if (!due) enterApp(about);
    return;
  }
  // Only an opening is written down: the shield after a turn is the end of one.
  if (!due) {
    const night = settings.nightModeEnabled && isNightHour(new Date());
    await pause.begin({ packageName, appLabel: about.label, category: 'scroll', shape: pauseShape(settings.firmness.scroll, 'under', 0), overBudget: false, isNight: night });
  }
  if (!(await PauseLoopNative.showPause(packageName, 'deal')) && PauseLoopNative.available) {
    await pause.resolve('opened', { timed: true });
    if (!due) enterApp(about);
    return;
  }
  shown({ ...about, kind: 'pause', resume: null });
  void stopDealWatch();
  router.push({ pathname: '/pause/deal', params: { package: packageName, label: about.label, over: due ? '1' : '0' } });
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
} from './strictCooldown';

/**
 * The previous app lost the foreground. For a pause the user chose to open,
 * tell the lab whether they were out again within 2 minutes.
 *
 * Screen time itself is not recorded here: Android's usage log is the source of
 * truth (src/services/usage.ts). Recording it from these events used to miss
 * everything while the app's JavaScript was not running.
 */
async function closeCurrent(at: number): Promise<void> {
  if (!current) return;
  const { packageName, since, watched } = current;
  current = null;

  const duration = at - since;

  const active = usePause.getState().active;
  if (active && active.packageName === packageName && active.arm) {
    await updatePauseOutcome(active.id, { openDurationMs: duration });
    const arms = await loadLabArms();
    const next = arms.map((a) => (a.id === active.arm ? updateArm(a, isSuccess('opened', duration)) : a));
    await saveLabArms(next);
  }

  // The numbers for the widgets, and for when ScreenLimit is opened next. Reading
  // Android's log on every app switch of the whole phone would cost battery
  // for nothing: only after a watched app, and not every few seconds.
  if (!watched) return;
  numbersStale = true;
  if (at - lastRefreshAt >= REFRESH_EVERY_MS) refreshNumbers(at);
}

function refreshNumbers(at: number): void {
  lastRefreshAt = at;
  numbersStale = false;
  void useUsage.getState().refresh().catch(() => undefined);
}

/** The home screen is where the widget is: what it shows must be right when it comes up. */
function homeScreenShown(at: number): void {
  const newDay = useUsage.getState().today.key !== dayKey(new Date(at));
  if ((numbersStale || newDay) && at - lastRefreshAt >= HOME_REFRESH_EVERY_MS) refreshNumbers(at);
  else void tickTimeLeftWidget();
}

/** A pause screen is gone, so detection resumes. */
function pauseScreenClosed(): void {
  pauseShownAt = null;
  over = null;
  thinkingUntil = 0;
  lastHandledAt = Date.now();
}

/**
 * Close whatever pause screen is up and hand the phone back: 'home' for "Do
 * something else", 'app' for every way of opening the app anyway.
 *
 * `router.dismissAll()` is not enough here: the pause screens are a stack of
 * their own, and from a later step (need → alternative, the think timer) it
 * only goes back to the first pause screen, which then stays behind, empty,
 * for the next time the user opens ScreenLimit.
 */
export async function leavePause(to: 'home' | 'app'): Promise<void> {
  const was = over;
  pauseScreenClosed();
  if (to === 'app' && was) {
    // The user is in the app from this moment on, before Android says so: its
    // own event right after this must not be taken for a new opening.
    if (was.kind !== 'site') enterApp({ packageName: was.packageName, label: was.label, chosen: was.chosen }, true);
    else if (was.resume) enterApp(was.resume, true);
  }
  if (to === 'home') await PauseLoopNative.goHome();
  else await PauseLoopNative.closePause();
  closePauseRoutes();
}

/** Close the pause screens and go somewhere in ScreenLimit itself (Websites, say). */
export function leavePauseTo(path: '/blocks?tab=websites'): void {
  pauseScreenClosed();
  closePauseRoutes();
  try {
    // With one agreement per app the websites have a page of their own, and there is no Blocks tab.
    router.push(dealMode() ? '/settings/sites' : path);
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

/**
 * The user walked away from a pause without choosing, to the home screen
 * (`to` null) or another app. Nothing is recorded. Straight back into the app
 * past a Scroll limit pause (through recents) counts as "5 more minutes": true
 * then, and the visit goes on.
 */
async function abandonPause(to: string | null, at: number): Promise<boolean> {
  const was = over;
  pauseShownAt = null;
  over = null;
  usePause.getState().clear();
  closePauseRoutes();
  if (was?.kind !== 'scroll') return false;
  if (to === was.packageName) {
    await doomscrollChoice('more', at);
    enterApp({ packageName: was.packageName, label: was.label, chosen: was.chosen }, true);
    return true;
  }
  await doomscrollEnd(at);
  return false;
}
