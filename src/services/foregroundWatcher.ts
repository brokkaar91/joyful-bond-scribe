import { AppState, Platform } from 'react-native';
import { router } from 'expo-router';

import { AI_HOSTS, categoryFor, isNeverPaused } from '@/data/apps';
import { appName, looksLikePackageName } from '@/lib/appName';
import { SITE_GUARD_ENABLED } from '@/config/features';
import { isPauseAbandoned, staysInApp } from '@/lib/pauseDecision';
import { pauseShape } from '@/lib/firmness';
import { activeApps } from '@/lib/premium';
import { matchSite } from '@/lib/sites';
import { categoryOf, encodeCategoryRules, type SiteCategory } from '@/lib/siteCategories';
import { activeCategories } from '@/lib/siteGuard';
import {
  getApp,
  getSetting,
  listApps,
  loadLabArms,
  openCountToday,
  saveLabArms,
  updatePauseOutcome,
} from '@/db/repositories';
import { dayKey } from '@/lib/day';
import { isSuccess, updateArm } from '@/lib/lab';
import { HOME_SCREEN, PauseLoopNative, SCREEN_OFF, type ForegroundEvent } from '@/native/PauseLoopNative';
import { dealStateOf, firstDeal, lastMinute, settleVisit, stopDealWatch, timerCame, timerMissed, watchDeal } from '@/services/deal';
import { useDeal } from '@/store/deal';
import { useInstead } from '@/store/instead';
import { graceKey, readPauseWindows, usePause } from '@/store/pause';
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
 * One visit, from start to end (docs/TURTLE.md):
 *
 *   an app opens → what does the agreement say about it now? Back within a minute: nothing.
 *   Else the shield: choose it, or it is closed (the evening, a set time, used up)
 *   in the app → the user is `inside` (enterApp) and its time counts; a message
 *            a minute before the minutes in one go are over, and then the shield is back
 *   another app, the home screen, the screen off, ScreenLimit itself, a shield
 *            over it → they left (leaveApp), and the time stands still
 *
 * Every app switch goes through one queue, in the order it happened, so two
 * quick ones can never decide against each other.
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
type Inside = { packageName: string; label: string };
let inside: Inside | null = null;

/** The app or site the pause or block screen on top now is about. */
type Over = Inside & { kind: 'pause' | 'site'; /** For a site: the browser they were in, if that is a visit too. */ resume: Inside | null };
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
    shown({ packageName, label: '', kind: 'site', resume: inside });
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

/** A pause or block screen of ours is up now, over this app: whatever they were in stands still. */
function shown(what: Over): void {
  pauseShownAt = Date.now();
  over = what;
  void stopDealWatch(inside ? { packageName: inside.packageName, at: pauseShownAt } : undefined);
  inside = null;
}

/** Every app switch waits its turn: see the top of this file. */
let events: Promise<void> = Promise.resolve();
function onEvent(event: ForegroundEvent): Promise<void> {
  // Not an app switch: a minute passed on the home screen, and a Focus runs.
  if (event.source === 'widget') return tickTimeLeftWidget();
  if (event.source !== 'timer') front = event.packageName;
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
  await Promise.all([readPauseWindows(), useDeal.getState().load(), useInstead.getState().load()]);
  await settleVisit();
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

/** The chosen apps of the agreement. AI apps are not in it: they have Think first, while that is on. */
function split(apps: { package: string; category: string; selected: boolean }[]): { deals: string[]; thinkFirst: string[] } {
  const ai = new Set(apps.filter((a) => a.category === 'ai').map((a) => a.package));
  const all = [...pausedApps(apps)];
  return { deals: all.filter((p) => !ai.has(p)), thinkFirst: useSettings.getState().isModuleOn('ai') ? all.filter((p) => ai.has(p)) : [] };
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

  // Every app of the agreement, at any hour: while they are in it, it is quiet (setQuietUntil).
  const { deals, thinkFirst } = split(apps);
  await useDeal.getState().cover(deals, () => firstDeal(deals));
  await PauseLoopNative.setWatchedPackages([...deals, ...thinkFirst]);
  // While ScreenLimit is not running, the native side may bring it forward only for these.
  await PauseLoopNative.setWakeRules([...deals, ...thinkFirst]);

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

  // The timer: the same app is still in front, and its time is (nearly) over.
  // Not an app switch, so nothing else below applies.
  if (event.source === 'timer') {
    timerCame();
    await handleDue(packageName);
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
    if (pauseShownAt !== null && timestamp - pauseShownAt > HOME_SETTLE_MS) abandonPause();
    await leaveApp(timestamp, null);
    homeScreenShown(timestamp);
    return;
  }

  // Moving around inside the app you are already in is not opening it again, but
  // its time may be over without the timer having come.
  if (staysInApp(inside?.packageName ?? null, packageName)) {
    if (timerMissed(timestamp)) await handleDue(packageName);
    return;
  }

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
  if (!thinking && pauseShownAt !== null && (elsewhere || isPauseAbandoned(pauseShownAt, timestamp))) abandonPause();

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

  const app = await getApp(packageName);
  const category = (app?.category ?? categoryFor(packageName)) === 'ai' ? 'ai' : 'scroll';
  await beginPause(packageName, category, app?.label);
}

/** The user is in this app now, without a shield in the way: from here its time counts. */
function enterApp(app: Inside): void {
  inside = app;
  void watchDeal(app);
}

/** The app that was open is not in front any more; `to` is what is, or null (home, screen off, ScreenLimit). */
async function leaveApp(at: number, to: string | null): Promise<void> {
  const was = inside;
  inside = null;
  // Opening the last app again after being somewhere else is a real opening,
  // not the same report twice.
  if (to !== lastHandledPackage) lastHandledPackage = '';
  if (was) {
    await stopDealWatch({ packageName: was.packageName, at });
    // Only for Think first: back within a minute is the same visit.
    if (categoryFor(was.packageName) === 'ai') await usePause.getState().leftApp(was.packageName, at);
  }
  if (current && current.packageName !== to) await closeCurrent(at);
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

/**
 * The minutes in one go are nearly over, or they are: or the day is used up, the
 * evening or a set time began, or the emergency minutes are up, with the app still in front. Behind a pause of ours
 * (a website, say) it waits: going back to the app asks again.
 */
async function handleDue(packageName: string): Promise<void> {
  // Nothing known: ScreenLimit started again while they were in it, and Android says they still are.
  if (busy() || (inside !== null && inside.packageName !== packageName)) return;
  await beginPause(packageName, 'scroll', inside?.label, { due: true });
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
  /** The app was open already and its time is over: no new opening. */
  due?: boolean;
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

async function decideAndShow(packageName: string, category: 'scroll' | 'ai', label: string | undefined, { fromBrowser = false, site, due = false }: PauseOptions): Promise<void> {
  // Windows survive Android closing the app: read back once, then kept in memory.
  await readPauseWindows();
  if (category === 'scroll' && !site) await decideDeal(packageName, label, due);
  else await askFirst(packageName, category, label, site ?? null, fromBrowser);
}

/**
 * A website on the user's list, or an AI app or site with Think first: a pause
 * of its own, and ten minutes after "Open anyway".
 */
async function askFirst(packageName: string, category: 'scroll' | 'ai', label: string | undefined, site: string | null, fromBrowser: boolean): Promise<void> {
  const settings = useSettings.getState();
  const pause = usePause.getState();
  const apps = await listApps();
  // A site is asked about by its own name, also when its browser is one of their apps.
  const about: Inside = { packageName, label: site ?? (await nameOf(packageName, apps.find((a) => a.package === packageName)?.label, label)) };
  /** Nothing to ask: an app is simply open, a site is part of the visit to the browser. */
  const letIn = () => {
    if (!site && !fromBrowser) enterApp(about);
  };
  const on = site ? settings.isModuleOn('websites') : settings.isModuleOn('ai') && (fromBrowser || pausedApps(apps).has(packageName));
  const key = graceKey(packageName, site);
  if (!on || (pause.graceUntilFor(key)?.getTime() ?? 0) > Date.now()) return letIn();
  // Already somewhere else, or nothing of ours can come up.
  if (front !== null && front !== packageName) return;
  if (!(await mayComeUp())) return letIn();

  await pause.begin({
    site,
    packageName,
    appLabel: about.label,
    category,
    shape: pauseShape(settings.firmness[category === 'ai' ? 'ai' : 'scroll'], await openCountToday(key)),
    isNight: settings.nightModeEnabled && isNightHour(new Date()),
  });
  const route = category === 'ai' ? 'think-first' : 'site';
  if (!(await PauseLoopNative.showPause(packageName, route)) && PauseLoopNative.available) {
    // We cannot show anything, so do not leave a half-finished pause recorded.
    await pause.resolve('opened');
    return letIn();
  }
  // A site opens inside the browser: that visit goes on after the choice.
  shown({ ...about, kind: site ? 'site' : 'pause', resume: site ? inside : null });
  router.push(category === 'ai' ? '/pause/think-first' : '/pause/site');
}

/**
 * What the sentence says about this app now. Nothing while the visit goes on;
 * else the shield, which says itself which word of the sentence applies.
 * `due`: the app was open already and the timer went off, so it is no new opening.
 */
async function decideDeal(packageName: string, label: string | undefined, due: boolean): Promise<void> {
  const settings = useSettings.getState();
  const pause = usePause.getState();
  const apps = await listApps();
  const app = apps.find((a) => a.package === packageName);
  const about: Inside = { packageName, label: await nameOf(packageName, app?.label, label) };
  const moment = split(apps).deals.includes(packageName) ? await dealStateOf(packageName) : null;
  if (!moment) {
    // Taken off the list, or resting on the free version: nothing to wait for.
    inside = about;
    return;
  }
  if (moment.state.kind === 'open') {
    // The timer, and still open: this is the last minute.
    if (due) void lastMinute(about.label, moment.state.until);
    enterApp(about);
    return;
  }
  // Already somewhere else, or nothing of ours can come up: the app is simply open.
  if (front !== null && front !== packageName) return;
  if (!(await mayComeUp())) {
    if (!due) enterApp(about);
    return;
  }
  // Only an opening is written down: the shield after the minutes in one go is about the same one.
  if (!due) {
    const night = settings.nightModeEnabled && isNightHour(new Date());
    await pause.begin({ packageName, appLabel: about.label, category: 'scroll', shape: pauseShape(settings.firmness.scroll, 0), isNight: night });
  }
  if (!(await PauseLoopNative.showPause(packageName, 'deal')) && PauseLoopNative.available) {
    await pause.resolve('opened', { timed: true });
    if (!due) enterApp(about);
    return;
  }
  shown({ ...about, kind: 'pause', resume: null });
  router.push({ pathname: '/pause/deal', params: { package: packageName, label: about.label, over: due ? '1' : '0' } });
}

/** The think timer started: leaving to think elsewhere is fine for a while. */
export function thinkingStarted(seconds: number): void {
  thinkingUntil = Date.now() + (seconds + 60) * 1000;
}

export { openInEmergency } from './emergency';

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
    if (was.kind !== 'site') enterApp({ packageName: was.packageName, label: was.label });
    else if (was.resume) enterApp(was.resume);
  }
  if (to === 'home') await PauseLoopNative.goHome();
  else await PauseLoopNative.closePause();
  closePauseRoutes();
}

/** Close the pause screens and go somewhere in ScreenLimit itself (Websites, say). */
export function leavePauseTo(path: '/settings/sites'): void {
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

/** The user walked away from a pause without choosing, to the home screen or another app. Nothing is recorded. */
function abandonPause(): void {
  pauseShownAt = null;
  over = null;
  usePause.getState().clear();
  closePauseRoutes();
}
