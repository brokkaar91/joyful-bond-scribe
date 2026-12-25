/**
 * A make-believe phone (the audit of 2026-12-21). The real detection code runs
 * against it: apps are opened and left, the screen goes off, blocks begin and
 * limits run out while time passes. Everything around the code (Android, the
 * database, the screens) is played by `phone` below, so whole evenings can be
 * tried in a second, with the blind spots between two features in them.
 */
import type { DeepPauseSchedule, DeepPauseSession } from '../deepPause';
import type { HardBlockRule } from '../hardBlock';
import { dayKey } from '../day';

const IG = 'com.instagram.android';
const TT = 'com.zhiliaoapp.musically';
const YT = 'com.google.android.youtube';
const GAME = 'com.king.candycrushsaga';
const CHAT = 'com.whatsapp';
const CHROME = 'com.android.chrome';

type Screen = { route: string; params: Record<string, string>; at: number; overBudget?: boolean; block?: string | null; seconds?: number };

type AppRow = { package: string; label: string; category: string; selected: boolean };

const mockDb = {
  apps: [] as AppRow[],
  schedules: [] as DeepPauseSchedule[],
  sessions: [] as DeepPauseSession[],
  rules: [] as HardBlockRule[],
  settings: {} as Record<string, unknown>,
  budget: 0,
  pauses: [] as { id: number; package: string; outcome: string | null }[],
  scrolls: [] as { id: number; startedAt: number; endedAt?: number; outcome?: string; pauses?: number }[],
};
const mockDay = () => dayKey(new Date());
/** The day the app last read the phone's log. */
let mockReadOn = '';
const mockState = {
  premium: true,
  modules: {} as Record<string, boolean>,
  appTimers: {} as Record<string, number>,
  freeApp: null as string | null,
  accessibility: true,
  /** "Display over other apps": only the backup needs it. */
  overlay: true,
};

/** The phone itself: what is in front, how long, and what Android would tell us. */
const mockPhone = {
  /** The app (or home screen) the user is in, under any pause of ours. */
  under: 'home.screen' as string,
  /** A pause of ours, or ScreenLimit itself, is in front. */
  ours: false,
  screenOn: true,
  usedMs: {} as Record<string, number>,
  meters: {} as Record<string, number>,
  scrolling: true,
  timer: null as { pkg: string; at: number } | null,
  screens: [] as Screen[],
  /** The pause routes on screen now. */
  open: [] as string[],
  listener: null as null | ((e: object) => void),
  urlListener: null as null | ((e: object) => void),
  watched: new Set<string>(),
  quiet: {} as Record<string, number>,
  /** What the widget on the home screen got: numbers read again, or drawn with the ones it had. */
  widget: [] as ('read' | 'drawn')[],
};

jest.mock('react-native', () => ({
  Platform: { OS: 'android' },
  AppState: {
    get currentState() {
      return mockPhone.ours ? 'active' : 'background';
    },
  },
}));

jest.mock('expo-router', () => ({
  router: {
    push: (to: string | { pathname: string; params: Record<string, string> }) => {
      const route = typeof to === 'string' ? to : to.pathname;
      const { usePause } = jest.requireActual('../../store/pause') as typeof import('../../store/pause');
      const active = usePause.getState().active;
      mockPhone.open.push(route);
      mockPhone.screens.push({
        route: route.replace('/pause/', ''),
        params: typeof to === 'string' ? {} : to.params,
        at: Date.now(),
        ...(active && route === '/pause/pause'
          ? { overBudget: active.overBudget, block: active.block?.label ?? null, seconds: active.shape.loops * 8 }
          : {}),
      });
    },
    dismissTo: () => {
      mockPhone.open = [];
    },
  },
}));

jest.mock('../../native/PauseLoopNative', () => ({
  SCREEN_OFF: 'screen.off',
  HOME_SCREEN: 'home.screen',
  PauseLoopNative: {
    available: true,
    start: async () => undefined,
    stop: async () => undefined,
    onForeground: (l: (e: object) => void) => {
      mockPhone.listener = l;
      return { remove: () => (mockPhone.listener = null) };
    },
    onBrowserUrl: (l: (e: object) => void) => {
      mockPhone.urlListener = l;
      return { remove: () => (mockPhone.urlListener = null) };
    },
    consumePendingPause: async () => null,
    setWatchedPackages: async (p: string[]) => {
      mockPhone.watched = new Set(p);
    },
    setWakeRules: async () => undefined,
    setGuardRules: async () => undefined,
    setContentReadingPackages: async () => undefined,
    setQuietUntil: async (p: string, until: Date) => {
      mockPhone.quiet[p] = until.getTime();
    },
    showPause: async () => {
      mockPhone.ours = true;
      return true;
    },
    closePause: async () => {
      mockPhone.ours = false;
      // Android tells us the app underneath is in front again.
      if (mockPhone.under !== 'home.screen') mockTell(mockPhone.under);
    },
    goHome: async () => {
      mockPhone.ours = false;
      mockPhone.under = 'home.screen';
      mockTell('home.screen');
    },
    hasScrollMeter: () => true,
    getScrolledMeters: async () => ({ ...mockPhone.meters }),
    scheduleDoomscrollCheck: async (pkg: string, at: Date) => {
      mockPhone.timer = { pkg, at: at.getTime() };
    },
    cancelDoomscrollCheck: async () => {
      mockPhone.timer = null;
    },
    startDim: async () => true,
    stopDim: async () => undefined,
    getPermissionStatus: async () => ({ accessibility: mockState.accessibility, overlay: mockState.overlay }),
  },
}));

function mockTell(pkg: string, source = pkg === 'home.screen' ? 'home' : pkg === 'screen.off' ? 'screen' : 'accessibility') {
  mockPhone.listener?.({ packageName: pkg, source, timestamp: Date.now(), watched: mockPhone.watched.has(pkg) });
}

jest.mock('../../db/repositories', () => ({
  listApps: async () => mockDb.apps,
  getApp: async (p: string) => mockDb.apps.find((a) => a.package === p) ?? null,
  getBudget: async () => mockDb.budget,
  getStrictBudget: async () => mockDb.budget,
  getSetting: async (k: string, fallback: unknown) => (k in mockDb.settings ? JSON.parse(JSON.stringify(mockDb.settings[k])) : fallback),
  setSetting: async (k: string, v: unknown) => {
    mockDb.settings[k] = JSON.parse(JSON.stringify(v));
  },
  listDeepPauseSchedules: async () => mockDb.schedules,
  activeDeepPauseSessions: async () => mockDb.sessions.filter((s) => s.startedAt <= Date.now() && s.endsAt > Date.now()),
  insertDeepPauseSession: async (s: DeepPauseSession) => {
    mockDb.sessions.push(s);
  },
  deleteDeepPauseSession: async (id: string) => {
    mockDb.sessions = mockDb.sessions.filter((s) => s.id !== id);
  },
  listHardBlockRules: async () => mockDb.rules,
  openCountToday: async (p: string) => mockDb.pauses.filter((x) => x.package === p && x.outcome !== null).length,
  insertPause: async (p: { package: string }) => {
    mockDb.pauses.push({ id: mockDb.pauses.length + 1, package: p.package, outcome: null });
    return mockDb.pauses.length;
  },
  updatePauseOutcome: async (id: number, patch: { outcome?: string }) => {
    const row = mockDb.pauses.find((x) => x.id === id);
    if (row && patch.outcome) row.outcome = patch.outcome;
  },
  listFactsSeen: async () => [],
  markFactSeen: async () => undefined,
  loadLabArms: async () => [],
  saveLabArms: async () => undefined,
  insertDoomscroll: async (p: { startedAt: number }) => {
    mockDb.scrolls.push({ id: mockDb.scrolls.length + 1, startedAt: p.startedAt });
    return mockDb.scrolls.length;
  },
  updateDoomscroll: async (id: number, patch: object) => {
    Object.assign(mockDb.scrolls.find((x) => x.id === id)!, patch);
  },
  nudgesToday: async () => ({ count: 0, lastSentAt: null }),
  nudgeSentToday: async () => true,
  recordNudge: async () => undefined,
}));

jest.mock('../../services/usage', () => ({
  today: async () => {
    const perPackage = Object.fromEntries(Object.entries(mockPhone.usedMs).map(([p, ms]) => [p, Math.round(ms / 60_000)]));
    return { key: 'today', perPackage, total: Object.values(perPackage).reduce((a, b) => a + b, 0) };
  },
}));
jest.mock('../../services/notifications', () => ({
  scheduleNudge: async () => 'nudge',
  scheduleIntentionCheck: async () => 'check',
  scheduleCooldownDone: async () => 'cooldown',
  cancelNudge: async () => undefined,
}));
jest.mock('expo-notifications', () => ({ addNotificationResponseReceivedListener: jest.fn(), dismissNotificationAsync: jest.fn() }));
jest.mock('../../store/icons', () => ({ useAppIcons: { getState: () => ({ loaded: true, labels: {}, load: async () => undefined }) } }));
jest.mock('../../store/usage', () => ({
  useUsage: {
    getState: () => ({
      apps: mockDb.apps,
      budgetMin: mockDb.budget,
      today: { key: mockReadOn },
      refresh: async () => {
        mockReadOn = mockDay();
        mockPhone.widget.push('read');
      },
    }),
  },
}));
jest.mock('../../widgets/timeLeftState', () => ({
  tickTimeLeftWidget: async () => {
    mockPhone.widget.push('drawn');
  },
}));
jest.mock('../../store/permissions', () => ({
  usePermissions: { getState: () => ({ accessibility: mockState.accessibility, serviceHealthy: mockState.accessibility }) },
}));
jest.mock('../../store/premium', () => ({ isPremium: () => mockState.premium }));
jest.mock('../../store/siteGuard', () => ({
  currentSiteGuard: async () => ({ gambling: false, adult: false, lock: null, offRequestedAt: null, key: null, pendingKey: null, misses: [] }),
}));
jest.mock('../../store/settings', () => ({
  useSettings: {
    getState: () => ({
      onboardingDone: true,
      firmness: { scroll: 'balanced', ai: 'balanced' },
      appTimers: mockState.appTimers,
      baseline: null,
      freeApp: mockState.freeApp,
      nightModeEnabled: true,
      startedAt: 0,
      nudges: { firstAfterMin: 20, maxPerDay: 3, quietFrom: 23, quietTo: 8, sleepIsGoal: false, triggers: { session: true, budget80: true } },
      isModuleOn: (k: string) =>
        k in mockState.modules ? mockState.modules[k] : ['scroll', 'doomscroll', 'budget', 'deep', 'websites', 'nudges', 'hard'].includes(k),
    }),
  },
}));

const realImmediate = setImmediate;
/** Let everything that is waiting on a promise run. */
async function settle(): Promise<void> {
  // Plenty of rounds: on a busy computer (GitHub, or several checks at once) twelve were
  // sometimes too few, and a pause that did come was missed.
  for (let i = 0; i < 40; i++) await new Promise<void>((r) => realImmediate(r));
}

type Watcher = typeof import('../../services/foregroundWatcher');
type PauseStore = typeof import('../../store/pause');
type Scroll = typeof import('../../services/doomscroll');
type Strict = typeof import('../../services/strictCooldown');
type Done = typeof import('../../services/doneForToday');
let watcher: Watcher;
let pause: PauseStore;
let scroll: Scroll;
let strict: Strict;
let done: Done;

/** What a person does with the phone. */
const user = {
  async opens(pkg: string) {
    mockPhone.ours = false;
    mockPhone.under = pkg;
    mockTell(pkg);
    await settle();
  },
  /** A Reel, a profile, the comments: another window of the same app. */
  async tapsAround(pkg: string) {
    mockTell(pkg);
    await settle();
  },
  async goesHome() {
    mockPhone.ours = false;
    mockPhone.under = 'home.screen';
    mockTell('home.screen');
    await settle();
  },
  async locks() {
    mockPhone.screenOn = false;
    mockTell('screen.off');
    await settle();
  },
  async unlocks() {
    mockPhone.screenOn = true;
    if (!mockPhone.ours && mockPhone.under !== 'home.screen') mockTell(mockPhone.under);
    await settle();
  },
  async opensScreenLimit() {
    mockPhone.ours = true;
    void watcher.ownAppOpened();
    await settle();
  },
  /** "Open anyway" on the pause, as the screen itself does it. */
  async opensAnyway() {
    await pause.usePause.getState().resolve('opened');
    await watcher.leavePause('app');
    await settle();
  },
  async doesSomethingElse() {
    await pause.usePause.getState().resolve('let-go');
    await watcher.leavePause('home');
    await settle();
  },
  /** The purple button, as the pause itself does it. */
  async isDoneForToday(pkg: string) {
    await pause.usePause.getState().resolve('let-go');
    await done.closeForToday(pkg);
    await watcher.leavePause('home');
    await settle();
  },
  async takesFiveMore() {
    await scroll.doomscrollChoice('more');
    await watcher.leavePause('app');
    await settle();
  },
  async stopsScrolling() {
    await scroll.doomscrollChoice('stop');
    await watcher.leavePause('home');
    await settle();
  },
  /** Time goes by with the phone as it is, in steps of five seconds. */
  async waits(minutes: number, tick?: () => void | Promise<void>) {
    const until = Date.now() + minutes * 60_000;
    while (Date.now() < until) {
      const step = Math.min(5000, until - Date.now());
      const inApp = mockPhone.screenOn && !mockPhone.ours && mockPhone.under !== 'home.screen';
      if (inApp) {
        mockPhone.usedMs[mockPhone.under] = (mockPhone.usedMs[mockPhone.under] ?? 0) + step;
        if (mockPhone.scrolling) mockPhone.meters[mockPhone.under] = (mockPhone.meters[mockPhone.under] ?? 0) + (step / 60_000) * 2;
      }
      jest.setSystemTime(Date.now() + step);
      const t = mockPhone.timer;
      if (t && t.at <= Date.now()) {
        mockPhone.timer = null;
        // As ScheduleReceiver.checkStillInFront does: screen on, same app in front.
        if (mockPhone.screenOn && mockPhone.under === t.pkg) mockTell(t.pkg, 'doomscroll');
        await settle();
      }
      if (tick) await tick();
    }
    await settle();
  },
  async visits(host: string) {
    mockPhone.urlListener?.({ packageName: CHROME, host, timestamp: Date.now() });
    await settle();
  },
};

/** The pause or block screen in front of the user right now, or null. */
function onScreen(): Screen | null {
  return mockPhone.ours && mockPhone.open.length > 0 ? mockPhone.screens[mockPhone.screens.length - 1]! : null;
}
const count = () => mockPhone.screens.length;
/** "hh:mm" on the 14th of December 2026, a Monday. */
const clock = (hh: number, mm = 0, day = 14) => new Date(2026, 11, day, hh, mm).getTime();
const time = () => {
  const d = new Date();
  return `${d.getHours()}:${String(d.getMinutes()).padStart(2, '0')}`;
};

function app(pkg: string, label: string, selected = true): AppRow {
  return { package: pkg, label, category: 'scroll', selected };
}
function evening(packages: string[], over: Partial<DeepPauseSchedule> = {}): DeepPauseSchedule {
  return { id: 'evening', label: 'Evening', days: [0, 1, 2, 3, 4, 5, 6], fromHour: 23, toHour: 7, packages, unbreakable: false, enabled: true, ...over };
}

/** ScreenLimit starts, or starts again after Android closed it: only what is on disk is left. */
async function screenLimitStarts(): Promise<void> {
  jest.resetModules();
  watcher = jest.requireActual('../../services/foregroundWatcher');
  pause = jest.requireActual('../../store/pause');
  scroll = jest.requireActual('../../services/doomscroll');
  strict = jest.requireActual('../../services/strictCooldown');
  done = jest.requireActual('../../services/doneForToday');
  await watcher.startForegroundWatcher();
  await settle();
}

async function start(at: number): Promise<void> {
  jest.setSystemTime(at);
  await screenLimitStarts();
}

// Compiling the real code the first time can take seconds; do that before the clock runs.
beforeAll(() => {
  jest.requireActual('../../services/foregroundWatcher');
  jest.requireActual('../../services/strictCooldown');
  jest.requireActual('../../data/apps');
}, 60_000);

beforeEach(() => {
  jest.useFakeTimers({ doNotFake: ['setImmediate', 'nextTick', 'queueMicrotask', 'performance'] });
  Object.assign(mockDb, {
    apps: [app(IG, 'Instagram'), app(TT, 'TikTok'), app(YT, 'YouTube')],
    schedules: [],
    sessions: [],
    rules: [],
    settings: {},
    budget: 0,
    pauses: [],
    scrolls: [],
  });
  Object.assign(mockState, { premium: true, modules: {}, appTimers: {}, freeApp: null, accessibility: true, overlay: true });
  Object.assign(mockPhone, {
    under: 'home.screen',
    ours: false,
    screenOn: true,
    usedMs: {},
    meters: {},
    scrolling: true,
    timer: null,
    screens: [],
    open: [],
    listener: null,
    urlListener: null,
    watched: new Set(),
    quiet: {},
    widget: [],
  });
  mockReadOn = '';
});
afterEach(() => {
  jest.useRealTimers();
});

describe('one pause per opening', () => {
  it('pauses once, and not again while you move around in the app', async () => {
    await start(clock(14));
    await user.opens(IG);
    expect(onScreen()?.route).toBe('pause');
    await user.opensAnyway();
    expect(onScreen()).toBeNull();
    await user.waits(12, () => user.tapsAround(IG));
    expect(count()).toBe(1);
  });

  it('pauses again after the home screen, but not for a quick hop', async () => {
    await start(clock(14));
    await user.opens(IG);
    await user.opensAnyway();
    await user.waits(2);
    await user.goesHome();
    await user.waits(0.5);
    await user.opens(IG); // back within a minute: the same visit
    expect(count()).toBe(1);
    await user.waits(2);
    await user.goesHome();
    await user.waits(3);
    await user.opens(IG); // three minutes later: opened again
    expect(count()).toBe(2);
    expect(onScreen()?.route).toBe('pause');
  });

  it('pauses again after another app, and after ScreenLimit itself', async () => {
    await start(clock(14));
    await user.opens(IG);
    await user.opensAnyway();
    await user.opens(CHAT);
    await user.waits(4);
    await user.opens(IG);
    expect(count()).toBe(2);
    await user.opensAnyway();
    await user.opensScreenLimit();
    await user.waits(4);
    await user.opens(IG);
    expect(count()).toBe(3);
  });

  it('pauses again when the phone was put away', async () => {
    await start(clock(14));
    await user.opens(IG);
    await user.opensAnyway();
    await user.waits(3);
    await user.locks();
    await user.waits(20);
    await user.unlocks();
    expect(count()).toBe(2);
  });

  it('gives the next app its own pause after "Do something else"', async () => {
    await start(clock(14));
    await user.opens(IG);
    await user.doesSomethingElse();
    await user.opens(IG); // straight away
    expect(count()).toBe(2);
    await user.doesSomethingElse();
    await user.opens(TT);
    expect(count()).toBe(3);
  });

  it('does not open two pauses when Android reports the app twice', async () => {
    await start(clock(14));
    mockPhone.under = IG;
    mockTell(IG);
    mockTell(IG);
    await settle();
    expect(count()).toBe(1);
  });

  it('shows nothing over the home screen when you left again at once', async () => {
    await start(clock(14));
    mockPhone.under = IG;
    mockTell(IG);
    mockPhone.under = 'home.screen';
    mockTell('home.screen');
    await settle();
    expect(count()).toBe(0);
  });

  it('pauses the app a link ends up in, not the browser on the way', async () => {
    mockDb.apps.push(app(CHROME, 'Chrome'));
    await start(clock(14));
    mockPhone.under = CHROME;
    mockTell(CHROME);
    mockPhone.under = YT;
    mockTell(YT);
    await settle();
    expect(count()).toBe(1);
    await user.opensAnyway();
    await user.tapsAround(YT);
    expect(count()).toBe(1);
  });

  it('leaves a pause that was walked away from, and pauses the next app', async () => {
    await start(clock(14));
    await user.opens(IG);
    await user.waits(0.2);
    await user.goesHome();
    expect(mockPhone.open).toEqual([]);
    await user.waits(0.2);
    await user.opens(TT);
    expect(onScreen()?.route).toBe('pause');
    expect(count()).toBe(2);
  });

  it('stays open after Android closed ScreenLimit in the middle of a visit', async () => {
    await start(clock(14));
    await user.opens(IG);
    await user.opensAnyway();
    await user.waits(4);
    await screenLimitStarts();
    await user.tapsAround(IG);
    expect(count()).toBe(1);
  });

  it('pauses one app on the free version, the one picked, and leaves the others alone', async () => {
    mockState.premium = false;
    mockState.freeApp = TT;
    await start(clock(14));
    await user.opens(IG);
    await user.goesHome();
    await user.opens(YT);
    await user.goesHome();
    expect(count()).toBe(0);
    await user.opens(TT);
    expect(count()).toBe(1);
  });

  it('pauses every chosen app again as soon as Premium is there', async () => {
    mockState.premium = true;
    mockState.freeApp = TT;
    await start(clock(14));
    for (const pkg of [IG, TT, YT]) {
      await user.opens(pkg);
      await user.doesSomethingElse();
    }
    expect(count()).toBe(3);
  });

  it('pauses nothing for free once the free app was switched off on purpose', async () => {
    mockState.premium = false;
    mockState.freeApp = '';
    await start(clock(14));
    await user.opens(IG);
    expect(count()).toBe(0);
  });
});

describe('the Scroll limit takes over', () => {
  it('comes after 15 minutes of scrolling, and 5 minutes after "5 more minutes"', async () => {
    await start(clock(14));
    await user.opens(IG);
    await user.opensAnyway();
    await user.waits(14.8, () => user.tapsAround(IG));
    expect(count()).toBe(1);
    await user.waits(0.5);
    expect(onScreen()?.route).toBe('doomscroll');
    expect(onScreen()?.params).toMatchObject({ minutes: '15', loops: '1' });
    await user.takesFiveMore();
    await user.waits(4.8, () => user.tapsAround(IG));
    expect(onScreen()).toBeNull();
    await user.waits(0.5);
    expect(onScreen()?.params).toMatchObject({ loops: '2' });
    expect(count()).toBe(3);
  });

  it('is not pushed back by a quick look at a message', async () => {
    await start(clock(14));
    await user.opens(IG);
    await user.opensAnyway();
    await user.waits(12);
    await user.opens(CHAT);
    await user.waits(0.5);
    await user.opens(IG);
    expect(count()).toBe(1);
    await user.waits(5);
    expect(onScreen()?.route).toBe('doomscroll');
    expect(time()).toBe('14:17');
  });

  it('starts over after a real break', async () => {
    await start(clock(14));
    await user.opens(IG);
    await user.opensAnyway();
    await user.waits(12);
    await user.goesHome();
    await user.waits(10);
    await user.opens(IG);
    await user.opensAnyway();
    await user.waits(14);
    expect(mockPhone.screens.filter((s) => s.route === 'doomscroll')).toHaveLength(0);
  });

  it('leaves a long video alone', async () => {
    mockPhone.scrolling = false;
    await start(clock(14));
    await user.opens(YT);
    await user.opensAnyway();
    await user.waits(50);
    expect(count()).toBe(1);
  });

  it('comes at the minute you chose for the evening, also right after "Open anyway"', async () => {
    mockDb.settings.doomscroll = { afterMin: 20, nightAfterMin: 5 };
    await start(clock(23, 30));
    await user.opens(IG);
    await user.opensAnyway();
    await user.waits(5.2);
    expect(onScreen()?.route).toBe('doomscroll');
    expect(onScreen()?.params.late).toBe('1');
  });

  it('comes at the minute you chose on the free version too', async () => {
    mockState.premium = false;
    mockState.freeApp = IG;
    mockDb.settings.doomscroll = { afterMin: 10, nightAfterMin: 5 };
    await start(clock(14));
    await user.opens(IG);
    await user.opensAnyway();
    await user.waits(9);
    expect(count()).toBe(1);
    await user.waits(1.2);
    expect(onScreen()?.route).toBe('doomscroll');
  });

  it('works without the accessibility service too, right at the limit', async () => {
    mockState.accessibility = false;
    await start(clock(14));
    await user.opens(IG);
    await user.opensAnyway();
    await user.waits(15.2);
    expect(onScreen()?.route).toBe('doomscroll');
  });

  it('says beforehand that the screen gets darker, and only when it will', async () => {
    await start(clock(14));
    expect(await scroll.willDim()).toBe(true);
    mockDb.settings.doomscroll = { dim: false };
    expect(await scroll.willDim()).toBe(false);
    mockDb.settings.doomscroll = { dim: true };
    mockState.accessibility = false; // the slower fallback cannot dim
    expect(await scroll.willDim()).toBe(false);
  });

  it('never comes up over the home screen or another app', async () => {
    await start(clock(14));
    await user.opens(IG);
    await user.opensAnyway();
    await user.waits(14);
    await user.goesHome();
    await user.waits(30);
    expect(count()).toBe(1);
    await user.opens(CHAT);
    await user.waits(30);
    expect(count()).toBe(1);
  });

  it('counts going back past it through recents as 5 more minutes', async () => {
    await start(clock(14));
    await user.opens(IG);
    await user.opensAnyway();
    await user.waits(15.2);
    expect(onScreen()?.route).toBe('doomscroll');
    await user.waits(0.2);
    await user.opens(IG); // from recents, without a choice
    expect(onScreen()).toBeNull();
    await user.waits(5.2);
    expect(onScreen()?.route).toBe('doomscroll');
    // One long scroll, not two.
    expect(mockDb.scrolls).toHaveLength(1);
  });

  it('writes a stop down once, also after a short hop', async () => {
    await start(clock(14));
    await user.opens(IG);
    await user.opensAnyway();
    await user.waits(15.2);
    await user.takesFiveMore();
    await user.waits(2);
    await user.goesHome();
    await user.waits(0.4);
    await user.opens(IG);
    await user.waits(4);
    expect(onScreen()?.route).toBe('doomscroll');
    await user.stopsScrolling();
    expect(mockDb.scrolls).toHaveLength(1);
    expect(mockDb.scrolls[0]).toMatchObject({ outcome: 'stopped' });
  });
});

describe('a block that begins while the app is open', () => {
  it('comes at 23:00 sharp, lets you in for ten minutes, and is back after that', async () => {
    mockDb.schedules = [evening([IG])];
    await start(clock(22, 50));
    await user.opens(IG);
    await user.opensAnyway();
    await user.waits(9);
    expect(count()).toBe(1);
    await user.waits(1.2);
    expect(onScreen()).toMatchObject({ route: 'pause', block: 'Evening' });
    await user.opensAnyway();
    await user.waits(9);
    expect(onScreen()).toBeNull();
    await user.waits(1.5);
    expect(onScreen()).toMatchObject({ route: 'pause', block: 'Evening' });
    expect(count()).toBe(3);
  });

  it('is not kept out by a pause you opened just before it', async () => {
    mockDb.schedules = [evening([IG])];
    await start(clock(22, 59));
    await user.opens(IG);
    await user.opensAnyway();
    await user.goesHome();
    await user.waits(1.2);
    await user.opens(IG);
    expect(onScreen()).toMatchObject({ route: 'pause', block: 'Evening' });
  });

  it('closes the app when it is strict', async () => {
    mockDb.schedules = [evening([IG], { unbreakable: true })];
    await start(clock(22, 57));
    await user.opens(IG);
    await user.opensAnyway();
    await user.waits(3.2);
    expect(onScreen()?.route).toBe('hard-block');
  });

  it('covers an app that is only in the block, like a game', async () => {
    mockDb.schedules = [evening([GAME])];
    await start(clock(22, 40));
    await user.opens(GAME);
    expect(count()).toBe(0);
    await user.waits(19);
    expect(count()).toBe(0);
    await user.waits(1.2);
    expect(onScreen()).toMatchObject({ route: 'pause', block: 'Evening' });
  });

  it('closes the free app in every block on the free version, not only the first', async () => {
    mockState.premium = false;
    mockState.freeApp = IG;
    mockDb.schedules = [evening([TT], { id: 'a', fromHour: 1, toHour: 2 }), evening([IG, TT], { id: 'b' })];
    await start(clock(22, 55));
    await user.opens(IG);
    await user.opensAnyway();
    await user.waits(5.2);
    expect(onScreen()).toMatchObject({ route: 'pause', block: 'Evening' });
  });

  it('leaves the other apps in a block alone on the free version', async () => {
    mockState.premium = false;
    mockState.freeApp = IG;
    mockDb.schedules = [evening([IG, TT])];
    await start(clock(23, 10));
    await user.opens(TT);
    await user.waits(20);
    expect(count()).toBe(0);
  });

  it('is locked on the free version too, for the free app and no other', async () => {
    mockState.premium = false;
    mockState.freeApp = IG;
    mockDb.schedules = [evening([IG, TT], { unbreakable: true })];
    await start(clock(23, 10));
    await user.opens(TT);
    expect(count()).toBe(0);
    await user.opens(IG);
    expect(onScreen()?.route).toBe('hard-block');
  });

  it('counts only the free app for "an hour over my limit" on the free version', async () => {
    mockState.premium = false;
    mockState.freeApp = IG;
    mockState.appTimers = { [IG]: 30, [TT]: 60 };
    mockDb.budget = 90;
    mockPhone.usedMs = { [IG]: 95 * 60_000 };
    mockDb.rules = [{ id: 'r', trigger: 'over-budget-1h', packages: [IG, TT], firmness: 'until-rule-ends', enabled: true, effectiveFrom: 0 }];
    await start(clock(15));
    await user.opens(IG);
    expect(onScreen()?.route).toBe('hard-block');
  });

  it('locks by itself on the free version, only the free app', async () => {
    mockState.premium = false;
    mockState.freeApp = IG;
    mockDb.rules = [{ id: 'r', trigger: 'after-23', packages: [IG, TT], firmness: 'until-rule-ends', enabled: true, fromHour: 23, toHour: 7, effectiveFrom: 0 }];
    await start(clock(23, 10));
    await user.opens(TT);
    expect(count()).toBe(0);
    await user.opens(IG);
    expect(onScreen()?.route).toBe('hard-block');
  });

  it('starts with "After 23:00" in Strict mode', async () => {
    mockDb.rules = [{ id: 'r', trigger: 'after-23', packages: [IG], firmness: 'until-rule-ends', enabled: true, fromHour: 23, toHour: 7, effectiveFrom: 0 }];
    await start(clock(22, 52));
    await user.opens(IG);
    await user.opensAnyway();
    await user.waits(8.2);
    expect(onScreen()?.route).toBe('hard-block');
  });

  it('starts when you are an hour over your limit, in the middle of the app', async () => {
    mockDb.budget = 30;
    mockPhone.usedMs = { [IG]: 85 * 60_000 };
    mockPhone.scrolling = false;
    mockDb.rules = [{ id: 'r', trigger: 'over-budget-1h', packages: [IG], firmness: 'until-rule-ends', enabled: true, effectiveFrom: 0 }];
    await start(clock(15));
    await user.opens(IG);
    expect(onScreen()).toMatchObject({ route: 'pause', overBudget: true });
    await user.opensAnyway();
    await user.waits(4);
    expect(onScreen()).toBeNull();
    await user.waits(1.6);
    expect(onScreen()?.route).toBe('hard-block');
  });

  it('ends an early open after its ten minutes, while you are still in the app', async () => {
    mockDb.schedules = [evening([IG], { unbreakable: true })];
    await start(clock(23, 30));
    await user.opens(IG);
    expect(onScreen()?.route).toBe('hard-block');
    await strict.openInEmergency(IG);
    await watcher.leavePause('app');
    await settle();
    await user.waits(9.5, () => user.tapsAround(IG));
    expect(count()).toBe(1);
    await user.waits(1);
    expect(onScreen()?.route).toBe('hard-block');
    expect(count()).toBe(2);
  });

  it('keeps an early open that was given just before Android closed ScreenLimit', async () => {
    mockDb.schedules = [evening([IG], { unbreakable: true })];
    await start(clock(23, 30));
    await user.opens(IG);
    await strict.openInEmergency(IG);
    await watcher.leavePause('app');
    await screenLimitStarts();
    await user.tapsAround(IG);
    expect(count()).toBe(1);
    await user.waits(10.5);
    expect(onScreen()?.route).toBe('hard-block');
  });
});

describe('the emergency open', () => {
  it('opens from an ordinary pause, keeps ten minutes free of pauses, and is there once a day', async () => {
    mockDb.settings.doomscroll = { nightAfterMin: 5 };
    await start(clock(23, 10));
    await user.opens(IG);
    expect(await strict.openInEmergency(IG)).toBe(true);
    await user.opensAnyway();
    await user.waits(9.8, () => user.tapsAround(IG));
    expect(count()).toBe(1);
    // The next look at the scrolling is at most three minutes away.
    await user.waits(3.5);
    expect(onScreen()?.route).toBe('doomscroll');
    expect(await strict.openInEmergency(IG)).toBe(false);
    expect(await strict.openInEmergency(TT)).toBe(false);
  });

  it('gives ten minutes from the Scroll limit pause, too', async () => {
    await start(clock(14));
    await user.opens(IG);
    await user.opensAnyway();
    await user.waits(15.3);
    expect(onScreen()?.route).toBe('doomscroll');
    expect(await strict.openInEmergency(IG)).toBe(true);
    await user.takesFiveMore();
    await user.waits(9.8);
    expect(count()).toBe(2);
    // The next look at the scrolling is at most three minutes away.
    await user.waits(3.5);
    expect(count()).toBe(3);
  });
});

describe('two blocks at once', () => {
  it('keeps a Focus one you can open, next to a strict block for another app', async () => {
    const now = clock(20);
    mockDb.sessions = [
      { id: 'f', label: 'Focus', startedAt: now, endsAt: now + 3_600_000, packages: [IG, TT], unbreakable: false },
      { id: 's', label: 'Strict mode', startedAt: now, endsAt: now + 3_600_000, packages: [TT], unbreakable: true },
    ];
    await start(now + 1000);
    await user.opens(IG);
    expect(onScreen()).toMatchObject({ route: 'pause', block: 'Focus' });
    await user.doesSomethingElse();
    await user.opens(TT);
    expect(onScreen()?.route).toBe('hard-block');
  });

  it('lets a Focus that starts now cover an app opened a moment ago', async () => {
    await start(clock(20));
    await user.opens(IG);
    await user.opensAnyway();
    await user.opensScreenLimit();
    const now = Date.now();
    mockDb.sessions = [{ id: 'f', label: 'Focus', startedAt: now, endsAt: now + 3_600_000, packages: [IG], unbreakable: false }];
    await pause.usePause.getState().endGrace([IG]);
    await watcher.syncNativeWatchLists();
    await user.opens(IG);
    expect(onScreen()).toMatchObject({ route: 'pause', block: 'Focus' });
  });

  it('opens normally again when the block is over, without another pause in the middle', async () => {
    const now = clock(20);
    mockDb.sessions = [{ id: 'f', label: 'Focus', startedAt: now, endsAt: now + 4 * 60_000, packages: [IG], unbreakable: false }];
    await start(now + 1000);
    await user.opens(IG);
    await user.opensAnyway();
    await user.waits(13, () => user.tapsAround(IG));
    expect(count()).toBe(1);
  });
});

describe('done for today', () => {
  it('closes that one app at once, and says so, while the others are as they were', async () => {
    await start(clock(21));
    await user.opens(IG);
    await user.isDoneForToday(IG);
    expect(onScreen()).toBeNull();
    expect(mockPhone.under).toBe('home.screen');
    await user.opens(IG); // straight back: no minute of grace
    expect(onScreen()).toMatchObject({ route: 'pause', block: 'Done for today' });
    expect(pause.usePause.getState().active?.block).toMatchObject({ label: 'Done for today', until: clock(6, 0, 15), today: true });
    await user.doesSomethingElse();
    await user.opens(TT);
    expect(onScreen()).toMatchObject({ route: 'pause', block: null });
  });

  it('still opens for ten minutes with "Open anyway", and closes again in the middle of the app', async () => {
    await start(clock(21));
    await user.opens(IG);
    await user.isDoneForToday(IG);
    await user.opens(IG);
    await user.opensAnyway();
    await user.waits(9, () => user.tapsAround(IG));
    expect(onScreen()).toBeNull();
    await user.waits(1.5);
    expect(onScreen()).toMatchObject({ route: 'pause', block: 'Done for today' });
  });

  it('lasts through the night and a restart, and is over at six', async () => {
    await start(clock(23, 30));
    await user.opens(IG);
    await user.isDoneForToday(IG);
    jest.setSystemTime(clock(5, 50, 15));
    await screenLimitStarts();
    await user.opens(IG);
    expect(onScreen()).toMatchObject({ route: 'pause', block: 'Done for today' });
    await user.doesSomethingElse();
    jest.setSystemTime(clock(6, 1, 15));
    await user.opens(IG);
    expect(onScreen()).toMatchObject({ route: 'pause', block: null });
  });

  it('works from the Scroll limit pause, too, and "Open again" undoes it', async () => {
    await start(clock(14));
    await user.opens(TT);
    await user.opensAnyway();
    await user.waits(15.5);
    expect(onScreen()?.route).toBe('doomscroll');
    await scroll.doomscrollChoice('stop');
    await user.isDoneForToday(TT);
    await user.opens(TT);
    expect(onScreen()).toMatchObject({ route: 'pause', block: 'Done for today' });
    await user.doesSomethingElse();
    expect(await done.closedForToday()).toHaveLength(1);
    await done.openAgainToday(TT);
    await user.opens(TT);
    expect(onScreen()).toMatchObject({ route: 'pause', block: null });
  });

  it('can be undone right after a slip of the thumb: the same pause goes on as an ordinary one', async () => {
    await start(clock(21));
    await user.opens(IG);
    await user.isDoneForToday(IG);
    await user.opens(IG);
    expect(pause.usePause.getState().active?.block?.since).toBe(Date.now());
    await done.openAgainToday(IG);
    pause.usePause.getState().leaveBlock();
    await user.opensAnyway();
    await user.waits(12, () => user.tapsAround(IG)); // the whole visit, not ten minutes
    expect(count()).toBe(2);
    expect(onScreen()).toBeNull();
  });

  it('pressed twice is still one, and leaves a Focus alone', async () => {
    const now = clock(20);
    mockDb.sessions = [{ id: 'f', label: 'Focus', startedAt: now, endsAt: now + 3_600_000, packages: [IG, TT], unbreakable: false }];
    await start(now + 1000);
    await done.closeForToday(IG);
    await done.closeForToday(IG);
    expect(mockDb.sessions.map((s) => s.id)).toEqual(['f', `today-${IG}`]);
    await user.opens(TT);
    expect(onScreen()).toMatchObject({ route: 'pause', block: 'Focus' });
    await user.doesSomethingElse();
    await user.opens(IG); // the one that lasts longest says why
    expect(onScreen()).toMatchObject({ route: 'pause', block: 'Done for today' });
  });

  it('is there in the free version, for the free app', async () => {
    mockState.premium = false;
    mockState.freeApp = IG;
    await start(clock(21));
    await user.opens(IG);
    await user.isDoneForToday(IG);
    await user.opens(IG);
    expect(onScreen()).toMatchObject({ route: 'pause', block: 'Done for today' });
  });
});

describe('the widget on the home screen', () => {
  it('has the minutes of a visit when you get back to it, and only then reads the log', async () => {
    await start(clock(14));
    await user.goesHome();
    mockPhone.widget = [];
    await user.waits(1);
    await user.opens(IG);
    await user.opensAnyway();
    await user.waits(3);
    await user.goesHome();
    expect(mockPhone.widget).toContain('read');
    mockPhone.widget = [];
    await user.waits(1);
    await user.opens(GAME); // not one of your apps: nothing to read
    await user.waits(2);
    await user.goesHome();
    expect(mockPhone.widget).toEqual(['drawn']);
  });

  it('starts over on a new day', async () => {
    await start(clock(23, 55));
    await user.goesHome();
    await user.waits(3);
    await user.locks();
    jest.setSystemTime(clock(7, 0, 15));
    mockPhone.widget = [];
    await user.unlocks();
    await user.goesHome();
    expect(mockPhone.widget).toEqual(['read']);
  });
});

describe('a limit that runs out while the app is open', () => {
  it('brings the longer pause at that moment, once', async () => {
    mockState.appTimers = { [IG]: 30 };
    mockDb.budget = 30;
    mockPhone.usedMs = { [IG]: 22 * 60_000 };
    await start(clock(16));
    await user.opens(IG);
    expect(onScreen()).toMatchObject({ overBudget: false });
    await user.opensAnyway();
    await user.waits(7);
    expect(onScreen()).toBeNull();
    await user.waits(1.2);
    expect(onScreen()).toMatchObject({ route: 'pause', overBudget: true });
    expect(onScreen()!.seconds).toBeGreaterThanOrEqual(16);
    await user.opensAnyway();
    await user.waits(14);
    expect(count()).toBe(2);
    // From here only the Scroll limit is left.
    await user.waits(1.5);
    expect(onScreen()?.route).toBe('doomscroll');
  });

  it('waits until five minutes after the last pause: never two right after each other', async () => {
    // One minute left when the app opens: the pause you just had is enough for now.
    mockState.appTimers = { [IG]: 30 };
    mockDb.budget = 30;
    mockPhone.usedMs = { [IG]: 29 * 60_000 };
    await start(clock(16));
    await user.opens(IG);
    await user.opensAnyway();
    await user.waits(4.8, () => user.tapsAround(IG));
    expect(count()).toBe(1);
    await user.waits(0.4);
    expect(onScreen()).toMatchObject({ route: 'pause', overBudget: true });
    expect(count()).toBe(2);
  });

  it('keeps waiting for its pause when you hop out and back in those five minutes', async () => {
    mockState.appTimers = { [IG]: 30 };
    mockDb.budget = 30;
    mockPhone.usedMs = { [IG]: 29 * 60_000 };
    await start(clock(16));
    await user.opens(IG);
    await user.opensAnyway();
    await user.waits(3);
    await user.opens(CHAT);
    await user.waits(0.5);
    await user.opens(IG);
    expect(count()).toBe(1);
    await user.waits(1.2);
    expect(count()).toBe(1);
    await user.waits(0.6);
    expect(onScreen()).toMatchObject({ route: 'pause', overBudget: true });
    // Once: after this one only the Scroll limit is left.
    await user.opensAnyway();
    await user.waits(14);
    expect(count()).toBe(2);
  });

  it('is one pause, not two, when it runs out right after "5 more minutes"', async () => {
    mockState.appTimers = { [IG]: 30 };
    mockDb.budget = 30;
    mockPhone.usedMs = { [IG]: 14 * 60_000 };
    await start(clock(16));
    await user.opens(IG);
    await user.opensAnyway();
    await user.waits(15.3);
    expect(onScreen()?.route).toBe('doomscroll');
    await user.takesFiveMore();
    await user.waits(4.8);
    expect(count()).toBe(2);
    await user.waits(0.5);
    expect(onScreen()).toMatchObject({ route: 'pause', overBudget: true });
    expect(count()).toBe(3);
  });

  it('lets a block that begins come on the minute, also right after a pause', async () => {
    mockDb.schedules = [evening([IG])];
    await start(clock(22, 58));
    await user.opens(IG);
    await user.opensAnyway();
    await user.waits(2.2);
    expect(onScreen()).toMatchObject({ route: 'pause', block: 'Evening' });
  });

  it('counts the Daily limit over all chosen apps together', async () => {
    mockDb.budget = 60;
    mockPhone.usedMs = { [TT]: 50 * 60_000 };
    await start(clock(16));
    await user.opens(IG);
    await user.opensAnyway();
    await user.waits(10.2);
    expect(onScreen()).toMatchObject({ route: 'pause', overBudget: true });
  });

  it('never holds an app without a limit to the minutes of the others', async () => {
    // "No limit" on WhatsApp: three hours in it neither lengthen its own pause
    // nor use up Instagram's half hour.
    mockDb.apps.push({ package: CHAT, label: 'WhatsApp', category: 'scroll', selected: true });
    mockState.appTimers = { [IG]: 30, [CHAT]: 0 };
    mockDb.budget = 30;
    mockPhone.usedMs = { [CHAT]: 180 * 60_000 };
    await start(clock(16));
    await user.opens(CHAT);
    expect(onScreen()).toMatchObject({ route: 'pause', overBudget: false });
    await user.doesSomethingElse();
    await user.opens(IG);
    expect(onScreen()).toMatchObject({ route: 'pause', overBudget: false });
  });

  it('starts the day fresh at midnight', async () => {
    mockState.appTimers = { [IG]: 30 };
    mockDb.budget = 30;
    mockPhone.scrolling = false;
    mockPhone.usedMs = { [IG]: 10 * 60_000 };
    await start(clock(23, 50));
    await user.opens(IG);
    await user.opensAnyway();
    await user.waits(10);
    mockPhone.usedMs = {}; // a new day
    await user.waits(15);
    expect(count()).toBe(1);
    await user.waits(15.5);
    expect(onScreen()).toMatchObject({ route: 'pause', overBudget: true });
  });

  it('does not come up over the home screen', async () => {
    mockState.appTimers = { [IG]: 30 };
    mockDb.budget = 30;
    mockPhone.usedMs = { [IG]: 25 * 60_000 };
    await start(clock(16));
    await user.opens(IG);
    await user.opensAnyway();
    await user.waits(3);
    await user.goesHome();
    await user.waits(20);
    expect(count()).toBe(1);
  });
});

describe('a blocked website', () => {
  beforeEach(() => {
    mockDb.settings.blockedSites = ['reddit.com'];
  });

  it('gets the pause, opens for ten minutes, and is blocked again after that', async () => {
    await start(clock(14));
    await user.opens(CHROME);
    expect(count()).toBe(0);
    await user.visits('www.reddit.com');
    expect(onScreen()?.route).toBe('pause');
    await user.opensAnyway();
    await user.waits(5, () => user.visits('www.reddit.com'));
    expect(count()).toBe(1);
    await user.waits(6, async () => {
      if (!onScreen()) await user.visits('old.reddit.com');
    });
    expect(count()).toBe(2);
  });

  it('does not start over the visit to a browser you chose as an app', async () => {
    mockDb.apps.push(app(CHROME, 'Chrome'));
    await start(clock(14));
    await user.opens(CHROME);
    await user.opensAnyway();
    await user.waits(2);
    await user.visits('www.reddit.com');
    expect(count()).toBe(2);
    await user.opensAnyway();
    await user.waits(3, () => user.tapsAround(CHROME));
    expect(count()).toBe(2);
  });
});

describe('when Android does not let our screen come up', () => {
  // Accessibility off and "Display over other apps" off: Android refuses a
  // screen from the background, and does not say so.
  beforeEach(() => {
    mockState.accessibility = false;
    mockState.overlay = false;
  });

  it('leaves no pause behind for when you open ScreenLimit, and counts nothing', async () => {
    mockDb.schedules = [evening([TT], { fromHour: 14, toHour: 23, unbreakable: true })];
    await start(clock(16));
    await user.opens(IG);
    await user.waits(3);
    await user.opens(TT);
    await user.waits(3);
    await user.goesHome();
    await user.opensScreenLimit();
    expect(mockPhone.open).toEqual([]);
    expect(count()).toBe(0);
    expect(mockDb.pauses).toEqual([]);
  });

  it('pauses again as soon as one of the two is on', async () => {
    await start(clock(16));
    await user.opens(IG);
    expect(onScreen()).toBeNull();
    await user.goesHome();
    await user.waits(2);
    mockState.overlay = true;
    await user.opens(IG);
    expect(onScreen()?.route).toBe('pause');
  });
});

describe('while ScreenLimit is not running', () => {
  it('Android is told until when an opened app must be left alone', async () => {
    await start(clock(14));
    await user.opens(IG);
    await user.opensAnyway();
    expect(mockPhone.quiet[IG]).toBe(clock(14, 10));
    await user.waits(2);
    const left = Date.now();
    await user.goesHome();
    expect(mockPhone.quiet[IG]).toBe(left + 60_000);
  });
});
