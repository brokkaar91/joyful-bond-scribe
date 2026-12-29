/**
 * A make-believe phone (the audit of 2026-12-21). The real detection code runs
 * against it: apps are opened and left, the screen goes off, minutes run out and
 * set times begin while time passes. Everything around the code (Android, the
 * database, the screens) is played by `phone` below, so whole evenings can be
 * tried in a second, with the blind spots between two moments in them.
 */
import { dayKey } from '../day';
import { FIRST_DEAL, NOTHING_YET, choseInstead, type Deal, type DealLog } from '../deal';
import type { DeepPauseSession } from '../deepPause';
import type { Plan } from '../plan';
import type { UsageEvent } from '../usage';

const IG = 'com.instagram.android';
const TT = 'com.zhiliaoapp.musically';
const YT = 'com.google.android.youtube';
const GAME = 'com.king.candycrushsaga';
const CHAT = 'com.whatsapp';
const CHROME = 'com.android.chrome';

type Screen = { route: string; params: Record<string, string>; at: number };

type AppRow = { package: string; label: string; category: string; selected: boolean };

const mockDb = {
  apps: [] as AppRow[],
  schedules: [] as Plan[],
  sessions: [] as DeepPauseSession[],
  settings: {} as Record<string, unknown>,
  pauses: [] as { id: number; package: string; outcome: string | null }[],
};
const mockDay = () => dayKey(new Date());
/** The day the app last read the phone's log. */
let mockReadOn = '';
const mockState = {
  premium: true,
  headsUp: true,
  turnClock: true,
  freeApp: null as string | null,
  accessibility: true,
  /** "Display over other apps": only the backup needs it. */
  overlay: true,
};

/** The phone itself: what is in front, how long, and what Android would tell us. */
const mockPhone = {
  /** The app (or home screen) the user is in, under any pause of ours. */
  under: 'home.screen' as string,
  /** A pause of ours, or Turtle Mode itself, is in front. */
  ours: false,
  screenOn: true,
  timer: null as { pkg: string; at: number } | null,
  screens: [] as Screen[],
  /** The pause routes on screen now. */
  open: [] as string[],
  listener: null as null | ((e: object) => void),
  urlListener: null as null | ((e: object) => void),
  watched: new Set<string>(),
  quiet: {} as Record<string, number>,
  /** What may wake Turtle Mode while it is not running. */
  wake: [] as string[],
  /** The app it was woken for. */
  pending: null as string | null,
  /** Android's own log, and the app that is in front in it (null: the home screen, Turtle Mode, the screen off). */
  log: [] as UsageEvent[],
  seen: null as string | null,
  /** What the widget on the home screen got: numbers read again, or drawn with the ones it had. */
  widget: [] as ('read' | 'drawn')[],
  /** "1 more minute of …": when each came, and the one that is in view now. */
  messages: [] as { app: string; at: number }[],
  message: null as string | null,
  /** The minutes left, next to the phone's own clock. */
  clock: null as { pkg: string; until: number; title: string } | null,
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
      mockPhone.open.push(route);
      mockPhone.screens.push({ route: route.replace('/pause/', ''), params: typeof to === 'string' ? {} : to.params, at: Date.now() });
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
    consumePendingPause: async () => {
      const pkg = mockPhone.pending;
      mockPhone.pending = null;
      return pkg;
    },
    getUsageEvents: async (from: Date, to: Date) => ({ events: mockPhone.log.filter((e) => e.t >= from.getTime() && e.t <= to.getTime()), ignored: new Set<string>() }),
    setWatchedPackages: async (p: string[]) => {
      mockPhone.watched = new Set(p);
    },
    setWakeRules: async (rules: string[]) => {
      mockPhone.wake = rules;
    },
    setGuardRules: async () => undefined,
    setContentReadingPackages: async () => undefined,
    setQuietUntil: async (p: string, until: Date) => {
      mockPhone.quiet[p] = until.getTime();
    },
    showPause: async () => {
      mockPhone.ours = true;
      mockSee(null);
      return true;
    },
    closePause: async () => {
      mockPhone.ours = false;
      mockSee(mockPhone.under);
      // Android tells us the app underneath is in front again.
      if (mockPhone.under !== 'home.screen') mockTell(mockPhone.under);
    },
    goHome: async () => {
      mockPhone.ours = false;
      mockPhone.under = 'home.screen';
      mockSee(null);
      mockTell('home.screen');
    },
    scheduleCheck: async (pkg: string, at: Date) => {
      mockPhone.timer = { pkg, at: at.getTime() };
    },
    cancelCheck: async () => {
      mockPhone.timer = null;
    },
    showTurnClock: async (pkg: string, until: Date, words: { title: string }) => {
      mockPhone.clock = { pkg, until: until.getTime(), title: words.title };
    },
    hideTurnClock: async () => {
      mockPhone.clock = null;
    },
    scheduleDeepPause: async () => undefined,
    cancelDeepPause: async () => undefined,
    getPermissionStatus: async () => ({ accessibility: mockState.accessibility, overlay: mockState.overlay }),
  },
}));

function mockTell(pkg: string, source = pkg === 'home.screen' ? 'home' : pkg === 'screen.off' ? 'screen' : 'accessibility') {
  mockPhone.listener?.({ packageName: pkg, source, timestamp: Date.now(), watched: mockPhone.watched.has(pkg) });
}

/** What Android writes down itself, also while Turtle Mode is not running. */
function mockSee(pkg: string | null) {
  const now = pkg === 'home.screen' ? null : pkg;
  if (mockPhone.seen === now) return;
  if (mockPhone.seen) mockPhone.log.push({ pkg: mockPhone.seen, component: 1, kind: 'pause', t: Date.now() });
  if (now) mockPhone.log.push({ pkg: now, component: 1, kind: 'resume', t: Date.now() });
  mockPhone.seen = now;
  // While Turtle Mode is closed, the native side takes the minutes away by itself (TurnClock.inFront).
  if (!mockPhone.listener) Object.assign(mockPhone, { clock: null, message: null });
}

jest.mock('../../db/repositories', () => ({
  listApps: async () => mockDb.apps,
  getApp: async (p: string) => mockDb.apps.find((a) => a.package === p) ?? null,
  getSetting: async (k: string, fallback: unknown) => (k in mockDb.settings ? JSON.parse(JSON.stringify(mockDb.settings[k])) : fallback),
  setSetting: async (k: string, v: unknown) => {
    mockDb.settings[k] = JSON.parse(JSON.stringify(v));
  },
  listDeepPauseSchedules: async () => mockDb.schedules,
  saveDeepPauseSchedule: async (plan: Plan) => {
    mockDb.schedules = [...mockDb.schedules.filter((x) => x.id !== plan.id), plan];
  },
  deleteDeepPauseSchedule: async (id: string) => {
    mockDb.schedules = mockDb.schedules.filter((x) => x.id !== id);
  },
  activeDeepPauseSessions: async () => mockDb.sessions.filter((s) => s.startedAt <= Date.now() && s.endsAt > Date.now()),
  insertDeepPauseSession: async (s: DeepPauseSession) => {
    mockDb.sessions.push(s);
  },
  deleteDeepPauseSession: async (id: string) => {
    mockDb.sessions = mockDb.sessions.filter((s) => s.id !== id);
  },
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
}));

jest.mock('../../services/notifications', () => ({
  showLastMinute: async (app: string) => {
    mockPhone.messages.push({ app, at: Date.now() });
    mockPhone.message = app;
  },
  hideLastMinute: async () => {
    mockPhone.message = null;
  },
}));
jest.mock('../../store/icons', () => ({ useAppIcons: { getState: () => ({ loaded: true, labels: {}, icons: {}, load: async () => undefined }) } }));
jest.mock('../../store/usage', () => ({
  useUsage: {
    getState: () => ({
      apps: mockDb.apps,
      today: { key: mockReadOn },
      refresh: async () => {
        mockReadOn = mockDay();
        mockPhone.widget.push('read');
      },
    }),
  },
}));
jest.mock('../../widgets/timeLeftState', () => ({
  updateFocusWidget: async () => undefined,
  saveTimeLeft: async () => undefined,
  redrawTimeLeftWidget: async () => undefined,
  tickTimeLeftWidget: async () => {
    mockPhone.widget.push('drawn');
  },
}));
jest.mock('../../game/store', () => ({ useGame: { getState: () => ({ game: null }), subscribe: () => () => undefined } }));
jest.mock('../../store/premium', () => ({ isPremium: () => mockState.premium }));
jest.mock('../../store/siteGuard', () => ({
  currentSiteGuard: async () => ({ gambling: false, adult: false, lock: null, offRequestedAt: null, key: null, pendingKey: null, misses: [] }),
}));
jest.mock('../../store/settings', () => ({
  useSettings: {
    getState: () => ({
      onboardingDone: true,
      firmness: { scroll: 'balanced', ai: 'balanced' },
      baseline: null,
      freeApp: mockState.freeApp,
      nightModeEnabled: true,
      startedAt: 0,
      headsUp: mockState.headsUp,
      turnClock: mockState.turnClock,
      isModuleOn: (k: string) => k === 'websites',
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
type Emergency = typeof import('../../services/emergency');
type Done = typeof import('../../services/doneForToday');
type Service = typeof import('../../services/deal');
type Focus = typeof import('../../services/focus');
type Plans = typeof import('../../services/plans');
type Deals = typeof import('../../store/deal');
let watcher: Watcher;
let pause: PauseStore;
let emergency: Emergency;
let done: Done;
let service: Service;
let focus: Focus;
let plans: Plans;
let deals: Deals;

/** Turtle Mode is closed: what the native side does by itself then (ForegroundBus.showWithoutListener). */
async function androidAlone(pkg: string): Promise<void> {
  if (!mockPhone.wake.includes(pkg)) return;
  const until = mockPhone.quiet[pkg] ?? 0;
  if (until > Date.now()) {
    mockPhone.timer = { pkg, at: until + 500 };
    return;
  }
  mockPhone.pending = pkg;
  mockPhone.ours = true;
  mockSee(null);
  await screenLimitStarts();
}

/** What a person does with the phone. */
const user = {
  async opens(pkg: string) {
    mockPhone.ours = false;
    mockPhone.under = pkg;
    mockSee(pkg);
    mockTell(pkg);
    await settle();
    if (!mockPhone.listener) await androidAlone(pkg);
  },
  /** A Reel, a profile, the comments: another window of the same app. */
  async tapsAround(pkg: string) {
    mockTell(pkg);
    await settle();
  },
  async goesHome() {
    mockPhone.ours = false;
    mockPhone.under = 'home.screen';
    mockSee(null);
    mockTell('home.screen');
    await settle();
  },
  async locks() {
    mockPhone.screenOn = false;
    mockSee(null);
    mockTell('screen.off');
    await settle();
  },
  async unlocks() {
    mockPhone.screenOn = true;
    if (!mockPhone.ours && mockPhone.under !== 'home.screen') {
      mockSee(mockPhone.under);
      mockTell(mockPhone.under);
      await settle();
      if (!mockPhone.listener) await androidAlone(mockPhone.under);
    }
    await settle();
  },
  /** To free memory, say. What is on disk stays, and so does what the native side was told. */
  androidClosesScreenLimit() {
    mockPhone.listener = null;
    mockPhone.urlListener = null;
  },
  async opensScreenLimit() {
    mockPhone.ours = true;
    mockSee(null);
    void watcher.ownAppOpened();
    await settle();
  },
  /** "Open anyway" on a website, as the screen itself does it. */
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
  /** The emergency button, held. */
  async needsItNow(pkg: string) {
    const opened = await emergency.openInEmergency(pkg);
    if (opened) await watcher.leavePause('app');
    await settle();
    return opened;
  },
  /** "Open for 10 min" on the shield, or "10 more min". */
  async uses(pkg: string) {
    await service.openFromShield(pkg);
    await pause.usePause.getState().resolve('opened', { timed: true });
    await watcher.leavePause('app');
    await settle();
  },
  /** Time goes by with the phone as it is, in steps of five seconds. */
  async waits(minutes: number, tick?: () => void | Promise<void>) {
    const until = Date.now() + minutes * 60_000;
    while (Date.now() < until) {
      jest.setSystemTime(Date.now() + Math.min(5000, until - Date.now()));
      const t = mockPhone.timer;
      if (t && t.at <= Date.now()) {
        mockPhone.timer = null;
        // As ScheduleReceiver.checkStillInFront does: screen on, same app in front.
        if (mockPhone.screenOn && mockPhone.under === t.pkg) {
          if (mockPhone.listener) mockTell(t.pkg, 'timer');
          else await androidAlone(t.pkg);
        }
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

/** The shield in front of the user right now, or null. */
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
function plan(over: Partial<Plan> = {}): Plan {
  return { id: 'study', label: 'Study', days: [1, 2, 3, 4, 5], fromHour: 15, toHour: 17, packages: ['*'], unbreakable: false, enabled: true, ...over };
}

/** Turtle Mode starts, or starts again after Android closed it: only what is on disk is left. */
async function screenLimitStarts(): Promise<void> {
  jest.resetModules();
  watcher = jest.requireActual('../../services/foregroundWatcher');
  pause = jest.requireActual('../../store/pause');
  emergency = jest.requireActual('../../services/emergency');
  done = jest.requireActual('../../services/doneForToday');
  service = jest.requireActual('../../services/deal');
  deals = jest.requireActual('../../store/deal');
  focus = jest.requireActual('../../services/focus');
  plans = jest.requireActual('../../services/plans');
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
  jest.requireActual('../../services/plans');
  jest.requireActual('../../data/apps');
}, 60_000);

beforeEach(() => {
  jest.useFakeTimers({ doNotFake: ['setImmediate', 'nextTick', 'queueMicrotask', 'performance'] });
  Object.assign(mockDb, {
    apps: [app(IG, 'Instagram'), app(TT, 'TikTok'), app(YT, 'YouTube')],
    schedules: [],
    sessions: [],
    settings: {},
    pauses: [],
  });
  Object.assign(mockState, { premium: true, headsUp: true, turnClock: true, freeApp: null, accessibility: true, overlay: true });
  Object.assign(mockPhone, {
    under: 'home.screen',
    ours: false,
    screenOn: true,
    timer: null,
    screens: [],
    open: [],
    listener: null,
    urlListener: null,
    watched: new Set(),
    quiet: {},
    wake: [],
    widget: [],
    messages: [],
    message: null,
    clock: null,
    pending: null,
    log: [],
    seen: null,
  });
  mockReadOn = '';
});
afterEach(() => {
  jest.useRealTimers();
});

/** "I use my 3 apps 30 minutes a day together, at most 10 in one go, closed from 22:30 to 07:00." */
const SENTENCE: Deal = { ...FIRST_DEAL, day: 30 };
const MIN = 60_000;
const SINCE = '2026-12-01';
const agree = (over: Partial<Deal> = {}) => {
  mockDb.settings.agreement = { saved: { deal: { ...SENTENCE, ...over }, started: SINCE, changedAt: 0 }, apps: { [IG]: SINCE, [TT]: SINCE, [YT]: SINCE } };
};
const state = async (pkg = IG) => (await service.dealStateOf(pkg))?.state;
/** What was written down about this app today: only what is over, not the visit that goes on. */
const kept = (pkg = IG) => deals.recordOf(deals.useDeal.getState(), pkg, new Date());
const ask = (left: number, more = false) => ({ kind: 'ask', left: left * MIN, more });
beforeEach(() => agree());

describe('one question per opening', () => {
  it('asks once, and not again while you move around in the app', async () => {
    await start(clock(14));
    await user.opens(IG);
    expect(onScreen()).toMatchObject({ route: 'deal', params: { package: IG, label: 'Instagram', over: '0' } });
    await user.uses(IG);
    expect(onScreen()).toBeNull();
    await user.waits(9.5, () => user.tapsAround(IG));
    expect(count()).toBe(1);
  });

  it('asks each app for itself, also right after "Do something else"', async () => {
    await start(clock(14));
    await user.opens(IG);
    await user.doesSomethingElse();
    await user.opens(IG); // straight away
    expect(count()).toBe(2);
    await user.doesSomethingElse();
    await user.opens(TT);
    expect(onScreen()?.params.package).toBe(TT);
    expect(count()).toBe(3);
  });

  it('does not open two shields when Android reports the app twice', async () => {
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

  it('asks for the app a link ends up in, not the browser on the way', async () => {
    mockDb.apps.push(app(CHROME, 'Chrome'));
    await start(clock(14));
    mockPhone.under = CHROME;
    mockTell(CHROME);
    mockPhone.under = YT;
    mockTell(YT);
    await settle();
    expect(count()).toBe(1);
    expect(onScreen()?.params.package).toBe(YT);
  });

  it('leaves a shield that was walked away from, and asks for the next app', async () => {
    await start(clock(14));
    await user.opens(IG);
    await user.waits(0.2);
    await user.goesHome();
    expect(mockPhone.open).toEqual([]);
    await user.waits(0.2);
    await user.opens(TT);
    expect(onScreen()?.route).toBe('deal');
    expect(count()).toBe(2);
  });

  it('asks nothing for an app you did not choose', async () => {
    await start(clock(14));
    await user.opens(GAME);
    await user.waits(30);
    await user.opens(CHAT);
    await user.waits(30);
    expect(count()).toBe(0);
  });
});

describe('one agreement for all apps', () => {
  it('counts only the time in the app, and is back after the minutes in one go', async () => {
    await start(clock(14));
    await user.opens(IG);
    await user.uses(IG);
    await user.waits(4, () => user.tapsAround(IG));
    // A chat in between and the screen off, both for less than a minute: the same visit, and the time stands still.
    await user.opens(CHAT);
    await user.waits(0.75);
    await user.opens(IG);
    await user.waits(2);
    await user.locks();
    await user.waits(0.5);
    await user.unlocks();
    expect(count()).toBe(1);
    await user.waits(4.1);
    expect(onScreen()).toMatchObject({ route: 'deal', params: { over: '1' }, at: clock(14, 11) + 15_000 });
    expect(await state()).toEqual(ask(20, true));
    expect(kept()).toMatchObject({ spent: 10 * MIN, opens: 1 });
  });

  it('asks again after a minute somewhere else, with everything that was left', async () => {
    await start(clock(14));
    await user.opens(IG);
    await user.uses(IG);
    await user.waits(3);
    await user.goesHome();
    await user.waits(45);
    await user.opens(IG);
    expect(onScreen()?.params.over).toBe('0');
    expect(await state()).toEqual(ask(27));
    await user.uses(IG);
    // Ten new minutes in one go: the three from before are another visit.
    await user.waits(9.5);
    expect(onScreen()).toBeNull();
    expect(kept()).toMatchObject({ spent: 3 * MIN, opens: 2 });
  });

  it('costs nothing to look at the shield and do something else', async () => {
    await start(clock(14));
    for (let i = 0; i < 6; i++) {
      await user.opens(IG);
      expect(onScreen()?.route).toBe('deal');
      if (i % 2) await user.doesSomethingElse();
      else await user.goesHome();
      await user.waits(1);
    }
    expect(await state()).toEqual(ask(30));
    expect(kept()).toEqual(NOTHING_YET);
  });

  it('is used up after the minutes of today, and full again the next morning, not at midnight', async () => {
    agree({ from: null, lock: true });
    await start(clock(20));
    for (let i = 0; i < 3; i++) {
      await user.opens(IG);
      await user.uses(IG);
      await user.waits(10);
      expect(onScreen()?.params.over).toBe('1');
      await user.doesSomethingElse();
      await user.waits(5);
    }
    await user.opens(IG);
    expect(await state()).toEqual({ kind: 'closed', why: 'day', until: clock(6, 0, 15) });
    expect(await service.openFromShield(IG)).toBe(false);
    // The other apps have the same minutes, so they are closed too.
    await user.goesHome();
    await user.waits(2);
    await user.opens(TT);
    expect(onScreen()?.route).toBe('deal');
    expect(await state(TT)).toEqual({ kind: 'closed', why: 'day', until: clock(6, 0, 15) });
    jest.setSystemTime(clock(1, 0, 15));
    await user.opens(IG);
    expect(await state()).toMatchObject({ kind: 'closed', why: 'day' });
    await user.goesHome();
    jest.setSystemTime(clock(6, 1, 15));
    await user.opens(IG);
    expect(await state()).toEqual(ask(30));
  });

  it('adds up the minutes of every app, and asks in each of them', async () => {
    await start(clock(14));
    await user.opens(IG);
    await user.uses(IG);
    await user.waits(8);
    await user.opens(TT);
    expect(onScreen()?.params.package).toBe(TT);
    expect(await state(TT)).toEqual(ask(22));
    await user.uses(TT);
    await user.waits(9);
    await user.opens(YT);
    expect(await state(YT)).toEqual(ask(13));
    await user.uses(YT);
    await user.waits(10);
    expect(await state(YT)).toEqual(ask(3, true));
    await user.uses(YT);
    // Three minutes were left for all of them, so that is when the shield is back.
    await user.waits(3);
    expect(onScreen()?.at).toBe(clock(14, 30));
    expect(await state(YT)).toEqual({ kind: 'extra', of: 'day', wait: 30, more: true });
    await user.goesHome();
    await user.waits(2);
    await user.opens(IG);
    expect(await state(IG)).toEqual({ kind: 'extra', of: 'day', wait: 30, more: false });
  });

  it('closes an app at its own maximum, and leaves the others what is left', async () => {
    agree({ own: { [TT]: 5 }, lock: true });
    await start(clock(14));
    await user.opens(TT);
    expect(await state(TT)).toEqual(ask(5));
    await user.uses(TT);
    await user.waits(5);
    expect(onScreen()).toMatchObject({ at: clock(14, 5), params: { over: '1' } });
    expect(await state(TT)).toEqual({ kind: 'closed', why: 'own', until: clock(6, 0, 15) });
    await user.goesHome();
    await user.waits(2);
    await user.opens(IG);
    expect(await state(IG)).toEqual(ask(25));
  });

  it('goes on in the same app after the shield', async () => {
    await start(clock(14));
    await user.opens(IG);
    await user.uses(IG);
    await user.waits(10);
    await user.uses(IG);
    expect(onScreen()).toBeNull();
    await user.waits(9.75);
    expect(count()).toBe(2);
    await user.waits(0.4);
    expect(onScreen()?.at).toBe(clock(14, 20));
    // It was opened once, however often they went on.
    expect(mockDb.pauses).toHaveLength(1);
    expect(kept()).toMatchObject({ opens: 1, passed: 2, spent: 20 * MIN });
  });

  it('closes for the night, also halfway', async () => {
    await start(clock(22, 24));
    await user.opens(IG);
    await user.uses(IG);
    await user.waits(7);
    expect(onScreen()).toMatchObject({ params: { over: '1' }, at: clock(22, 30) });
    expect(await state()).toEqual({ kind: 'closed', why: 'night', until: clock(7, 0, 15) });
    await user.goesHome();
    await user.waits(2);
    await user.opens(TT);
    expect(await state(TT)).toMatchObject({ kind: 'closed', why: 'night' });
  });

  it('gives five more after a wait, longer every time, when used up is not final', async () => {
    agree({ day: 10 });
    await start(clock(14));
    await user.opens(IG);
    await user.uses(IG);
    await user.waits(10);
    expect(await state()).toEqual({ kind: 'extra', of: 'day', wait: 30, more: true });
    await user.uses(IG);
    expect(await state()).toMatchObject({ kind: 'open', until: clock(14, 15) });
    await user.waits(5);
    expect(await state()).toEqual({ kind: 'extra', of: 'day', wait: 60, more: true });
    await user.doesSomethingElse();
    await user.waits(2);
    await user.opens(IG);
    expect(await state()).toEqual({ kind: 'extra', of: 'day', wait: 60, more: false });
    expect(kept()).toMatchObject({ extras: 1, extra: 5 * MIN, spent: 15 * MIN });
  });

  it('opens a number of times, when that was agreed: going on is not opening again', async () => {
    agree({ times: 2, lock: true });
    await start(clock(14));
    await user.opens(IG);
    await user.uses(IG);
    await user.waits(10);
    await user.uses(IG);
    await user.waits(1);
    await user.opens(CHAT);
    await user.waits(0.5);
    await user.opens(IG);
    expect(onScreen()).toBeNull();
    await user.goesHome();
    await user.waits(3);
    await user.opens(IG);
    expect(await state()).toMatchObject({ kind: 'ask', more: false });
    await user.uses(IG);
    await user.waits(1);
    await user.goesHome();
    await user.waits(3);
    await user.opens(IG);
    expect(await state()).toEqual({ kind: 'closed', why: 'times', until: clock(6, 0, 15) });
  });

  it('stays closed in the morning, when that was agreed', async () => {
    agree({ till: 9 });
    await start(clock(8, 50));
    await user.opens(IG);
    expect(await state()).toEqual({ kind: 'closed', why: 'night', until: clock(9) });
    await user.goesHome();
    await user.waits(11);
    await user.opens(IG);
    expect(await state()).toEqual(ask(30));
  });

  it('asks again when you go back to the app past the shield', async () => {
    await start(clock(14));
    await user.opens(IG);
    await user.uses(IG);
    await user.waits(10);
    const before = count();
    await user.waits(0.2);
    await user.opens(IG); // through recents
    expect(count()).toBe(before + 1);
    expect(onScreen()?.route).toBe('deal');
  });

  it('counts for the app you are in, however fast you switch', async () => {
    await start(clock(14));
    for (const pkg of [IG, TT]) {
      await user.opens(pkg);
      await user.uses(pkg);
      await user.waits(0.5);
    }
    // Back and forth without a breath in between: the last one counts.
    mockPhone.under = IG;
    mockTell(IG);
    mockPhone.under = TT;
    mockTell(TT);
    await settle();
    expect(mockPhone.timer).toEqual({ pkg: TT, at: clock(14, 9) + 30_000 });
    await user.goesHome();
    expect(mockPhone.timer).toBeNull();
    expect([kept(IG).spent, kept(TT).spent]).toEqual([30_000, 30_000]);
  });

  it('holds for an app you choose later too, with the minutes that are left', async () => {
    await start(clock(14));
    await user.opens(IG);
    await user.uses(IG);
    await user.waits(6);
    await user.goesHome();
    mockDb.apps.push(app(GAME, 'Candy Crush'));
    await watcher.syncNativeWatchLists();
    await user.waits(2);
    await user.opens(GAME);
    expect(await state(GAME)).toEqual(ask(24));
    expect(deals.useDeal.getState().apps).toEqual({ [IG]: SINCE, [TT]: SINCE, [YT]: SINCE, [GAME]: '2026-12-14' });
    // Taken off the list again: its shield is gone, and so are its minutes.
    await user.uses(GAME);
    await user.waits(4);
    await user.goesHome();
    expect(await state(IG)).toEqual(ask(20));
    mockDb.apps.pop();
    await watcher.syncNativeWatchLists();
    expect(await state(IG)).toEqual(ask(24));
    expect(await state(GAME)).toBeUndefined();
  });

  it('a whole restless evening: never two shields right after each other without a choice in between', async () => {
    agree({ day: 40, stretch: 5, lock: true });
    mockDb.schedules = [plan({ fromHour: 21, toHour: 21.5 })];
    await start(clock(20));
    const apps = [IG, TT, YT, CHAT];
    let used = 0;
    for (let i = 0; Date.now() < clock(23, 30); i++) {
      const pkg = apps[(i * 7 + 3) % 4]!;
      const before = count();
      await user.opens(pkg);
      if (pkg === CHAT) expect(count()).toBe(before);
      const now = await state(pkg);
      if (onScreen() && now?.kind === 'ask' && i % 3) {
        await user.uses(pkg);
        used += 1;
        expect(onScreen()).toBeNull();
      } else if (onScreen() && i % 2) await user.doesSomethingElse();
      await user.waits(1 + ((i * 5) % 7));
      if (onScreen()) expect(['ask', 'closed']).toContain((await state(pkg))?.kind);
      await user.goesHome();
      await user.waits(0.5);
    }
    expect(used).toBeGreaterThan(5);
    expect(new Set(mockPhone.screens.map((x) => x.route))).toEqual(new Set(['deal']));
    expect(kept(IG).spent + kept(TT).spent + kept(YT).spent).toBeLessThanOrEqual(40 * MIN + 15_000);
    expect(await state(IG)).toMatchObject({ kind: 'closed', why: 'night' });
  });
});

describe('time that counts, and time that does not', () => {
  it('a look of half a minute costs half a minute', async () => {
    await start(clock(14));
    await user.opens(IG);
    await user.uses(IG);
    await user.waits(0.5);
    await user.goesHome();
    await user.waits(12);
    await user.opens(IG);
    expect(await state()).toEqual(ask(29.5));
  });

  it('in one go cannot be stretched by going in and out', async () => {
    await start(clock(14));
    await user.opens(IG);
    await user.uses(IG);
    for (let i = 0; i < 30 && !onScreen(); i++) {
      await user.waits(0.75);
      if (onScreen()) break;
      await user.goesHome();
      await user.waits(0.25);
      await user.opens(IG);
    }
    // Ten minutes in the app, with thirteen quarters of a minute outside it.
    expect(onScreen()?.at).toBe(clock(14, 13) + 15_000);
    expect(kept()).toMatchObject({ spent: 10 * MIN, opens: 1 });
  });

  it('stands still while the phone sleeps', async () => {
    await start(clock(14));
    await user.opens(IG);
    await user.uses(IG);
    await user.waits(2);
    await user.locks();
    await user.waits(180);
    await user.unlocks();
    expect(await state()).toEqual(ask(28));
  });

  it('cannot use up the day when the phone fell asleep without a word, or the clock was changed', async () => {
    await start(clock(14));
    await user.opens(IG);
    await user.uses(IG);
    // No "screen off" came, and the timer finds the screen off.
    mockPhone.screenOn = false;
    await user.waits(240);
    mockPhone.screenOn = true;
    // The first thing they touch in it brings the shield up: the timer did not.
    await user.tapsAround(IG);
    expect(onScreen()?.params.over).toBe('1');
    expect(await state()).toEqual(ask(20, true));
  });

  it('comes back when a phone holds the timer back to save battery', async () => {
    await start(clock(14));
    await user.opens(IG);
    await user.uses(IG);
    mockPhone.timer = null;
    await user.waits(8);
    await user.tapsAround(IG);
    expect(onScreen()).toBeNull();
    await user.waits(1.2);
    await user.tapsAround(IG); // the last minute was missed, so this says it
    expect(mockPhone.messages).toHaveLength(1);
    mockPhone.timer = null;
    await user.waits(1);
    await user.tapsAround(IG);
    expect(onScreen()?.params.over).toBe('1');
  });

  it('begins again at six in the morning, also halfway', async () => {
    agree({ from: null });
    await start(clock(5, 55));
    await user.opens(YT);
    await user.uses(YT);
    await user.waits(6);
    expect(await state(YT)).toMatchObject({ kind: 'open', why: 'visit' });
    expect(count()).toBe(1);
    await user.waits(9.2);
    expect(onScreen()).toMatchObject({ at: clock(6, 10), params: { package: YT, over: '1' } });
    expect(await state(YT)).toEqual(ask(20, true));
    // "1 more minute" came once, and not where the old day would have ended.
    expect(mockPhone.messages).toEqual([{ app: 'YouTube', at: clock(6, 9) }]);
  });
});

describe('when Android closes Turtle Mode', () => {
  it('halfway, someone who comes back within a minute goes on with the same minutes', async () => {
    await start(clock(14));
    await user.opens(IG);
    await user.uses(IG);
    expect(mockPhone.quiet[IG]).toBe(clock(14, 10));
    await user.waits(4);
    await user.goesHome();
    expect(mockPhone.quiet[IG]).toBe(clock(14, 5));
    await screenLimitStarts();
    await user.opens(IG);
    expect(onScreen()).toBeNull();
    await user.waits(6.1);
    expect(onScreen()?.at).toBe(clock(14, 10));
    expect(await state()).toEqual(ask(20, true));
  });

  it('while they are in the app, Android wakes it for the shield, and its log says how long they were in it', async () => {
    await start(clock(14));
    await user.opens(IG);
    await user.uses(IG);
    await user.waits(3);
    user.androidClosesScreenLimit();
    await user.waits(4);
    await user.goesHome();
    await user.waits(0.5);
    await user.opens(IG);
    expect(onScreen()).toBeNull();
    // Woken a little late (the time outside did not count, but nothing could know that), it lets them go on.
    await user.waits(2.7);
    expect(count()).toBe(1);
    expect(mockPhone.listener).not.toBeNull();
    expect(kept().spent).toBeGreaterThan(9.4 * MIN);
    await user.waits(0.5);
    expect(onScreen()?.route).toBe('deal');
    expect(await state()).toMatchObject({ kind: 'ask', more: true });
    expect(kept().spent).toBe(10 * MIN);
  });

  it('and starts again hours later, only the minutes in the app are gone', async () => {
    await start(clock(14));
    await user.opens(IG);
    await user.uses(IG);
    await user.waits(2);
    user.androidClosesScreenLimit();
    await user.waits(3);
    await user.goesHome();
    await user.waits(150);
    await user.opens(IG);
    expect(onScreen()?.params.over).toBe('0');
    expect(await state()).toEqual(ask(25));
  });

  it('and a night went by, those minutes belong to the day they began on', async () => {
    agree({ from: null });
    await start(clock(23));
    await user.opens(IG);
    await user.uses(IG);
    await user.waits(2);
    user.androidClosesScreenLimit();
    await user.waits(3);
    await user.locks();
    jest.setSystemTime(clock(9, 0, 15));
    await screenLimitStarts();
    expect((mockDb.settings.dealLog as DealLog)['2026-12-14']![IG]).toMatchObject({ spent: 5 * MIN });
    expect(await state()).toEqual(ask(30));
  });

  it('and cannot read the log, it counts no more than the minutes in one go', async () => {
    await start(clock(14));
    await user.opens(IG);
    await user.uses(IG);
    user.androidClosesScreenLimit();
    mockPhone.log = [];
    jest.setSystemTime(clock(18));
    mockPhone.under = 'home.screen';
    mockPhone.seen = null;
    await screenLimitStarts();
    expect(kept().spent).toBe(10 * MIN);
  });

  it('and starts again on its own while they are in it, the shield still comes', async () => {
    await start(clock(14));
    await user.opens(IG);
    await user.uses(IG);
    await user.waits(3);
    await screenLimitStarts();
    await user.waits(7.1);
    expect(onScreen()).toMatchObject({ route: 'deal', params: { package: IG } });
  });
});

describe('the last minute', () => {
  it('says so a minute before the shield is back, and is gone when it is', async () => {
    await start(clock(14));
    await user.opens(IG);
    await user.uses(IG);
    await user.waits(8.75);
    expect(mockPhone.messages).toEqual([]);
    await user.waits(0.5);
    expect(mockPhone.messages).toEqual([{ app: 'Instagram', at: clock(14, 9) }]);
    expect(mockPhone.message).toBe('Instagram');
    expect(onScreen()).toBeNull();
    await user.waits(1);
    expect(onScreen()?.at).toBe(clock(14, 10));
    expect(mockPhone.message).toBeNull();
    expect(mockPhone.messages).toHaveLength(1);
  });

  it('goes away with the app, and does not come for one you are not in', async () => {
    await start(clock(14));
    await user.opens(IG);
    await user.uses(IG);
    await user.waits(9.2);
    await user.goesHome();
    expect(mockPhone.message).toBeNull();
    await user.opens(TT);
    await user.uses(TT);
    await user.goesHome();
    await user.waits(12);
    expect(mockPhone.messages).toHaveLength(1);
  });

  it('comes before the evening and a set time, too', async () => {
    mockDb.schedules = [plan()];
    await start(clock(14, 53));
    await user.opens(IG);
    await user.uses(IG);
    await user.waits(6.25);
    expect(mockPhone.messages).toEqual([{ app: 'Instagram', at: clock(14, 59) }]);
    await user.waits(1);
    expect(onScreen()?.at).toBe(clock(15));
  });

  it('leaves out one that would come right after you opened the app', async () => {
    mockDb.schedules = [plan()];
    await start(clock(14, 58, 14) + 30_000);
    await user.opens(IG);
    await user.uses(IG);
    await user.waits(1.6);
    expect(mockPhone.messages).toEqual([]);
    expect(onScreen()?.at).toBe(clock(15));
  });

  it('comes before the last minutes of the day, too', async () => {
    agree({ day: 5 });
    await start(clock(14));
    await user.opens(IG);
    await user.uses(IG);
    await user.waits(5.2);
    expect(mockPhone.messages).toEqual([{ app: 'Instagram', at: clock(14, 4) }]);
    expect(onScreen()?.at).toBe(clock(14, 5));
    expect(await state()).toMatchObject({ kind: 'extra', of: 'day' });
  });

  it('stays away when it is switched off, and the shield still comes on time', async () => {
    mockState.headsUp = false;
    await start(clock(14));
    await user.opens(IG);
    await user.uses(IG);
    await user.waits(10);
    expect(mockPhone.messages).toEqual([]);
    expect(onScreen()?.at).toBe(clock(14, 10));
  });
});

describe('the minutes next to the phone\'s clock', () => {
  it('count down for as long as they are in the app, stand still outside it, and call nobody back', async () => {
    agree({ from: null });
    await start(clock(15));
    await user.opens(IG);
    expect(mockPhone.clock).toBeNull();
    await user.uses(IG);
    expect(mockPhone.clock).toEqual({ pkg: IG, until: clock(15, 10), title: 'Instagram, 30\u00a0min left today' });

    await user.waits(4);
    await user.opens(CHAT);
    expect(mockPhone.clock).toBeNull();
    await user.waits(0.5);
    await user.opens(IG);
    expect(mockPhone.clock).toEqual({ pkg: IG, until: clock(15, 10) + 30_000, title: 'Instagram, 26\u00a0min left today' });
    await user.locks();
    expect(mockPhone.clock).toBeNull();
    await user.unlocks();
    expect(mockPhone.clock?.until).toBe(clock(15, 10) + 30_000);

    await user.waits(6.2);
    expect(onScreen()?.route).toBe('deal');
    expect(mockPhone.clock).toBeNull();
  });

  it('stop where the evening begins, or the day is used up, and say so for the emergency open too', async () => {
    agree({ day: 60, stretch: 20 });
    await start(clock(22, 20));
    await user.opens(IG);
    await user.uses(IG);
    expect(mockPhone.clock).toEqual({ pkg: IG, until: clock(22, 30), title: 'Instagram, 60\u00a0min left today' });
    await user.waits(10.1);
    await user.needsItNow(IG);
    expect(mockPhone.clock?.title).toBe('Instagram');
    expect(Math.round((mockPhone.clock!.until - Date.now()) / 60_000)).toBe(10);
  });

  it('stay away when they are switched off', async () => {
    mockState.turnClock = false;
    agree({ from: null });
    await start(clock(15));
    await user.opens(IG);
    await user.uses(IG);
    expect(mockPhone.clock).toBeNull();
  });
});

describe('something that closes an app while it is open', () => {
  it('closes it at once, also next to Turtle Mode on a split screen', async () => {
    await start(clock(14));
    await user.opens(IG);
    await user.uses(IG);
    await user.waits(2);
    await focus.startFocus(30, [IG, TT, YT]);
    await user.waits(0.1);
    expect(onScreen()?.params.package).toBe(IG);
    expect(await state()).toMatchObject({ kind: 'closed', why: 'quiet' });
  });
});

describe('a set time', () => {
  it('closes every app at its hour, also halfway, and opens them after it', async () => {
    mockDb.schedules = [plan()];
    await start(clock(14, 55));
    await user.opens(IG);
    await user.uses(IG);
    expect(mockPhone.quiet[IG]).toBe(clock(15)); // not 15:05
    await user.waits(5.2);
    expect(onScreen()).toMatchObject({ route: 'deal', params: { over: '1' }, at: clock(15) });
    expect(await state()).toMatchObject({ kind: 'closed', why: 'quiet', until: clock(17), quiet: { strict: false, plan: { label: 'Study' } } });
    await user.doesSomethingElse();
    await user.opens(TT);
    expect(await state(TT)).toMatchObject({ kind: 'closed', why: 'quiet' });
    await user.goesHome();
    jest.setSystemTime(clock(17));
    await user.opens(IG);
    // Five minutes were used before it; the others are still there.
    expect(await state()).toEqual(ask(25));
  });

  it('keeps to its days and its apps', async () => {
    mockDb.schedules = [plan({ packages: [IG], days: [1] })];
    await start(clock(15, 30));
    expect(await state(IG)).toMatchObject({ why: 'quiet' });
    expect(await state(TT)).toMatchObject({ kind: 'ask' });
    jest.setSystemTime(clock(15, 30, 15)); // Tuesday
    expect(await state(IG)).toMatchObject({ kind: 'ask' });
  });

  it('can be ended early, for this time only', async () => {
    mockDb.schedules = [plan()];
    await start(clock(15, 10));
    await user.opens(IG);
    expect(await state()).toMatchObject({ why: 'quiet' });
    await plans.openAgain();
    expect(await state()).toEqual(ask(30));
    await user.uses(IG);
    // Not cut short by the set time that was ended.
    expect(await state()).toMatchObject({ kind: 'open', until: clock(15, 20) });
    await user.goesHome();
    jest.setSystemTime(clock(16, 59));
    expect(await state(TT)).toMatchObject({ kind: 'ask' });
    jest.setSystemTime(clock(15, 1, 15));
    expect(await state(TT)).toMatchObject({ why: 'quiet' });
  });

  it('that is locked cannot, but the emergency button works', async () => {
    mockDb.schedules = [plan({ unbreakable: true })];
    await start(clock(15, 10));
    await user.opens(IG);
    await plans.openAgain();
    expect(await state()).toMatchObject({ why: 'quiet', quiet: { strict: true } });
    expect(await user.needsItNow(IG)).toBe(true);
    await user.waits(9.75);
    expect(onScreen()).toBeNull();
    await user.waits(0.5);
    expect(onScreen()?.at).toBe(clock(15, 20));
  });

  it('starts over when it is changed after it was ended early', async () => {
    mockDb.schedules = [plan()];
    await start(clock(15, 10));
    await plans.openAgain();
    expect(await state()).toMatchObject({ kind: 'ask' });
    await plans.savePlan(plan({ toHour: 18 }));
    expect(await state()).toMatchObject({ why: 'quiet', until: clock(18) });
    await plans.deletePlan('study');
    expect(await state()).toMatchObject({ kind: 'ask' });
  });

  it('through the night belongs to the day it starts on', async () => {
    agree({ from: null });
    mockDb.schedules = [plan({ fromHour: 23, toHour: 7, days: [1] })];
    await start(clock(23, 30));
    expect(await state()).toMatchObject({ why: 'quiet', until: clock(7, 0, 15) });
    jest.setSystemTime(clock(3, 0, 15));
    expect(await state()).toMatchObject({ why: 'quiet' });
    jest.setSystemTime(clock(23, 30, 15));
    expect(await state()).toMatchObject({ kind: 'ask' });
  });

  it('reaches Android at once, for while Turtle Mode is not running', async () => {
    await start(clock(14, 55));
    await user.opens(IG);
    await user.uses(IG);
    expect(mockPhone.quiet[IG]).toBe(clock(15, 5));
    await plans.savePlan(plan());
    expect(mockPhone.quiet[IG]).toBe(clock(15));
  });

  it('goes along with the free app', async () => {
    mockState.premium = false;
    mockState.freeApp = IG;
    mockDb.schedules = [plan({ packages: [IG] }), plan({ id: 'all' })];
    await start(clock(15, 10));
    await plans.movePlansToFreeApp(IG, TT);
    expect(mockDb.schedules.find((p) => p.id === 'study')?.packages).toEqual([IG, TT]);
    expect(mockDb.schedules.find((p) => p.id === 'all')?.packages).toEqual(['*']);
  });
});

describe('"Shield up" and "Done for today"', () => {
  it('"Shield up" closes every app at once, also halfway, and leaves the minutes as they were', async () => {
    await start(clock(14));
    await user.opens(IG);
    await user.uses(IG);
    await user.waits(1);
    await user.opensScreenLimit();
    await focus.startFocus(30, [IG, TT, YT]);
    expect(mockPhone.quiet[IG]).toBe(0);
    await user.opens(IG);
    expect(await state()).toMatchObject({ kind: 'closed', why: 'quiet', until: clock(14, 31), quiet: { strict: false, plan: null } });
    await user.goesHome();
    await user.opens(YT);
    expect(await state(YT)).toMatchObject({ kind: 'closed', why: 'quiet' });
    await user.goesHome();
    await plans.openAgain();
    await user.waits(1);
    await user.opens(IG);
    expect(await state()).toEqual(ask(29));
  });

  it('a lock on it holds until the end, next to a set time that can be stopped', async () => {
    mockDb.schedules = [plan()];
    await start(clock(15, 10));
    await focus.lockFocus(await focus.startFocus(30, [IG, TT, YT]));
    await plans.openAgain();
    expect(await state()).toMatchObject({ why: 'quiet', until: clock(15, 40), quiet: { strict: true } });
    jest.setSystemTime(clock(15, 41));
    expect(await state()).toMatchObject({ kind: 'ask' });
  });

  it('"Done for today" closes one app until 06:00, whatever else is closed', async () => {
    await start(clock(14));
    await user.opens(IG);
    await user.isDoneForToday(IG);
    expect(mockPhone.under).toBe('home.screen');
    await user.opens(IG);
    expect(await state()).toEqual({ kind: 'closed', why: 'done', until: clock(6, 0, 15) });
    expect(await state(TT)).toMatchObject({ kind: 'ask' });
    // "Shield down" is about the other one, not about this.
    await focus.startFocus(30, [IG, TT, YT]);
    await plans.openAgain();
    expect(await state()).toMatchObject({ why: 'done' });
    await done.openAgainToday(IG);
    expect(await state()).toEqual(ask(30));
  });

  it('pressed twice is still one, and it survives a restart', async () => {
    await start(clock(20));
    await done.closeForToday(IG);
    await done.closeForToday(IG);
    expect(mockDb.sessions.map((s) => s.id)).toEqual([`today-${IG}`]);
    await screenLimitStarts();
    await user.opens(IG);
    expect(await state()).toMatchObject({ why: 'done' });
  });
});

describe('the emergency button', () => {
  it('opens ten minutes, once a day for all apps, and then holds again', async () => {
    agree({ day: 0 });
    await start(clock(14));
    await user.opens(IG);
    expect(await user.needsItNow(IG)).toBe(true);
    await user.waits(9.75, () => user.tapsAround(IG));
    expect(onScreen()).toBeNull();
    expect(mockPhone.quiet[IG]).toBe(clock(14, 10));
    await user.waits(0.4);
    expect(onScreen()).toMatchObject({ route: 'deal', at: clock(14, 10) });
    expect(await user.needsItNow(TT)).toBe(false);
  });

  it('is not lost when Android closes Turtle Mode right after it', async () => {
    await start(clock(23, 30));
    await user.opens(IG);
    await user.needsItNow(IG);
    await screenLimitStarts();
    await user.tapsAround(IG);
    expect(count()).toBe(1);
    await user.waits(10.5);
    expect(onScreen()?.route).toBe('deal');
  });

  it('costs none of the minutes, and they go on where they were', async () => {
    await start(clock(14));
    await user.opens(IG);
    await user.needsItNow(IG);
    await user.waits(0.5);
    await user.goesHome();
    expect(kept()).toMatchObject({ spent: 0, opens: 0 });
    await user.opens(IG);
    await user.waits(9.75);
    expect(onScreen()?.at).toBe(clock(14, 10));
    expect(await state()).toEqual(ask(30));
    await user.uses(IG);
    await user.waits(9.75);
    expect(onScreen()).toBeNull();
  });
});

describe('what is kept to look back at', () => {
  const today = () => (mockDb.settings.dealLog as DealLog)['2026-12-14']![IG]!;
  it('says that the emergency button was used, with what was agreed that day', async () => {
    await start(clock(15));
    await user.opens(IG);
    await user.needsItNow(IG);
    expect(today()).toMatchObject({ spent: 0, emergency: true, day: 30 });
    await user.goesHome();
    await user.waits(11);
    await user.opens(IG);
    await user.uses(IG);
    await user.waits(2);
    await user.goesHome();
    expect(today()).toMatchObject({ spent: 2 * MIN, opens: 1, emergency: true, day: 30 });
  });

  it('counts what they chose instead, at the start and after the minutes in one go', async () => {
    await start(clock(15));
    await user.opens(IG);
    const chooses = async () => {
      await deals.useDeal.getState().note(IG, (r) => choseInstead(r, 'read'));
      await user.doesSomethingElse();
    };
    await chooses();
    expect(today()).toMatchObject({ opens: 0, day: 30, did: { read: 1 } });
    await user.opens(IG);
    await user.uses(IG);
    await user.waits(10.1);
    expect(onScreen()?.params.over).toBe('1');
    await chooses();
    expect(today()).toMatchObject({ opens: 1, spent: 10 * MIN, did: { read: 2 } });
    // Nothing is kept about an app without an agreement.
    await deals.useDeal.getState().note(GAME, (r) => choseInstead(r, 'read'));
    expect((mockDb.settings.dealLog as DealLog)['2026-12-14']![GAME]).toBeUndefined();
  });
});

describe('a sentence from the question on Sunday', () => {
  it('starts the next morning, also when it is stricter and today is not used up', async () => {
    agree();
    await start(clock(20, 0, 20));
    await user.opens(IG);
    await user.uses(IG);
    await user.goesHome();
    await deals.useDeal.getState().changeTomorrow({ ...SENTENCE, day: 20 });
    await service.dealsChanged([IG]);
    expect(await service.dealStateOf(IG)).toMatchObject({ deal: { day: 30 } });
    jest.setSystemTime(clock(9, 0, 21));
    expect(await service.dealStateOf(IG)).toMatchObject({ deal: { day: 20 }, state: ask(20) });
  });
});

describe('the free version', () => {
  it('has an agreement for one app, the one picked, and leaves the others alone', async () => {
    mockState.premium = false;
    mockState.freeApp = TT;
    mockDb.schedules = [plan({ fromHour: 16, toHour: 17 })];
    await start(clock(14));
    await user.opens(IG);
    await user.waits(12);
    await user.opens(YT);
    await user.goesHome();
    expect(count()).toBe(0);
    await user.opens(TT);
    expect(onScreen()?.route).toBe('deal');
    expect(mockPhone.wake).toEqual([TT]);
    await user.goesHome();
    // A set time closes that one app, and no other.
    jest.setSystemTime(clock(16, 10));
    await user.opens(IG);
    expect(count()).toBe(1);
    await user.opens(TT);
    expect(await state(TT)).toMatchObject({ why: 'quiet' });
  });

  it('has none once the free app was switched off on purpose', async () => {
    mockState.premium = false;
    mockState.freeApp = '';
    await start(clock(14));
    await user.opens(IG);
    expect(count()).toBe(0);
  });
});

describe('coming from the version with separate limits', () => {
  const moveIn = () => (jest.requireActual('../../services/settleIn') as typeof import('../../services/settleIn')).settleIn();
  const agreed = () => deals.useDeal.getState().saved?.deal;
  /** As src/app/_layout.tsx does it: first what was there, then the agreement is read. */
  const movesIn = async (at = clock(14)) => {
    jest.setSystemTime(at);
    jest.resetModules();
    await moveIn();
    await screenLimitStarts();
  };
  beforeEach(() => {
    delete mockDb.settings.agreement;
  });

  it('makes one sentence of the App limits, the Scroll limit and the evening', async () => {
    mockDb.settings.appTimers = { [IG]: 45, [TT]: 15, [YT]: 30 };
    mockDb.settings.doomscroll = { afterMin: 20 };
    mockDb.schedules = [plan({ id: 'evening', label: 'Bedtime', fromHour: 23, toHour: 7, packages: [IG, TT, YT] }), plan()];
    await movesIn();
    expect(agreed()).toEqual({ ...FIRST_DEAL, day: 90, stretch: 20, from: 23 });
    // The evening is in the sentence now; the other block goes on as a set time.
    expect(mockDb.schedules.map((p) => p.id)).toEqual(['study']);
    expect(await state(TT)).toEqual({ kind: 'ask', left: 90 * MIN, more: false });
  });

  it('keeps one App limit as that app\'s own, when the others had none', async () => {
    mockDb.settings.appTimers = { [IG]: 45 };
    await movesIn();
    expect(agreed()).toEqual({ ...FIRST_DEAL, day: null, stretch: 15, from: null, own: { [IG]: 45 } });
    expect(await state(IG)).toEqual(ask(45));
    expect(await state(TT)).toEqual({ kind: 'ask', left: null, more: false });
  });

  it('keeps one limit for all apps, and invents no evening', async () => {
    mockDb.settings.budgetMin = 90;
    await movesIn();
    expect(agreed()).toEqual({ ...FIRST_DEAL, day: 90, stretch: 15, from: null });
  });

  it('leaves the evening alone that someone makes after "Delete everything"', async () => {
    await start(clock(14));
    // As src/services/reset.ts does: everything is gone, and that counts as settled.
    Object.assign(mockDb, { settings: {}, schedules: [], apps: [] });
    deals.useDeal.getState().forget();
    await moveIn();
    mockDb.apps = [app(IG, 'Instagram')];
    mockDb.settings.onboardingDone = true;
    mockDb.schedules = [plan({ id: 'mine', label: 'Night', fromHour: 22, toHour: 6 })];
    await moveIn();
    expect(mockDb.schedules.map((x) => x.id)).toEqual(['mine']);
  });

  it('happens once, and leaves an agreement that is there alone', async () => {
    agree({ day: 20 });
    await movesIn();
    expect(agreed()).toMatchObject({ day: 20 });
    mockDb.schedules = [plan({ id: 'late', fromHour: 22, toHour: 6 })];
    await moveIn();
    expect(mockDb.schedules).toHaveLength(1);
  });

  it('puts the agreements of each app together, with what was used today', async () => {
    const each = { deal: { day: 30, stretch: 10, from: 22.5, early: null, times: null, longer: false, lock: false }, started: '2026-12-10', changedAt: 0 };
    mockDb.settings.deals = { base: null, deals: { [IG]: each, [TT]: each, [YT]: { ...each, deal: { ...each.deal, day: 15 } } } };
    mockDb.settings.dealLog = { '2026-12-14': { [IG]: { ...NOTHING_YET, spent: 12 * MIN, opens: 1, day: 30 }, [TT]: { ...NOTHING_YET, spent: 3 * MIN, opens: 1, day: 30 } } };
    await movesIn();
    expect(agreed()).toEqual({ ...FIRST_DEAL, day: 75 });
    expect(await state()).toEqual(ask(60));
    expect(deals.useDeal.getState().apps).toEqual({ [IG]: '2026-12-10', [TT]: '2026-12-10', [YT]: '2026-12-10' });
  });
});

describe('the widget on the home screen', () => {
  it('is drawn anew when you get back from one of your apps, and only then the log is read', async () => {
    await start(clock(14));
    await user.goesHome();
    mockPhone.widget = [];
    await user.waits(1);
    await user.opens(IG);
    await user.uses(IG);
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

describe('a website that stays closed', () => {
  beforeEach(() => {
    mockDb.settings.blockedSites = ['reddit.com'];
  });

  it('gets its own shield, opens for ten minutes, and is closed again after that', async () => {
    await start(clock(14));
    await user.opens(CHROME);
    await user.visits('www.reddit.com');
    expect(onScreen()?.route).toBe('site');
    await user.opensAnyway();
    await user.waits(9);
    await user.visits('www.reddit.com');
    expect(onScreen()).toBeNull();
    await user.waits(1.5);
    await user.visits('www.reddit.com');
    expect(onScreen()?.route).toBe('site');
    await user.doesSomethingElse();
    await user.visits('www.example.com');
    expect(count()).toBe(2);
  });

  it('stands on top of a browser with an agreement, whose time stands still meanwhile', async () => {
    mockDb.apps.push(app(CHROME, 'Chrome'));
    mockDb.settings.deals = { base: SENTENCE, deals: {} };
    await start(clock(14));
    await user.opens(CHROME);
    await user.uses(CHROME);
    await user.waits(2);
    await user.visits('www.reddit.com');
    expect(onScreen()?.route).toBe('site');
    await user.waits(0.5);
    await user.opensAnyway();
    expect(onScreen()).toBeNull();
    await user.waits(8.1);
    expect(onScreen()).toMatchObject({ route: 'deal', at: clock(14, 10) + 30_000 });
  });
});

describe('when Android does not let our screen come up', () => {
  // No accessibility service and no "Display over other apps": the shield would only
  // stand waiting behind the app.
  beforeEach(() => {
    mockState.accessibility = false;
    mockState.overlay = false;
  });

  it('leaves no shield behind for when you open Turtle Mode, and counts nothing', async () => {
    await start(clock(14));
    await user.opens(IG);
    await user.waits(20);
    expect(count()).toBe(0);
    expect(mockPhone.ours).toBe(false);
    expect(pause.usePause.getState().active).toBeNull();
    expect(mockDb.pauses).toHaveLength(0);
  });

  it('asks again as soon as one of the two is on', async () => {
    await start(clock(14));
    await user.opens(IG);
    await user.goesHome();
    mockState.overlay = true; // the backup, without the accessibility service
    await user.waits(2);
    await user.opens(IG);
    expect(count()).toBe(1);
  });
});

/**
 * Days nobody thought of: someone opens apps, walks away from shields, locks the phone, puts the shield up, changes
 * their sentence, and Android closes Turtle Mode now and then. Whatever they do, these must hold. The dice are seeded:
 * a day that goes wrong can be played again (RANDOM_FROM=<seed> RANDOM_DAYS=1).
 */
describe('whole days, at random', () => {
  const FROM = Number(process.env.RANDOM_FROM ?? 1);
  const DAYS = Number(process.env.RANDOM_DAYS ?? 25);
  const AGREED = [IG, TT, YT];
  /** Which shields came up, how often: a test that no longer reaches them proves nothing. */
  const shields: Record<string, number> = {};
  const dice = (seed: number) => {
    let x = Math.imul(seed, 2654435761) >>> 0 || 1;
    return () => {
      x ^= x << 13;
      x >>>= 0;
      x ^= x >>> 17;
      x ^= x << 5;
      x >>>= 0;
      return x / 2 ** 32;
    };
  };

  async function day(seed: number): Promise<void> {
    const roll = dice(seed);
    const pick = <T,>(list: readonly T[]): T => list[Math.floor(roll() * list.length)]!;
    const chance = (n: number) => roll() < n;
    const wanted = (): Deal => ({
      day: pick([15, 30, 60, 90, 90, null]), stretch: pick([5, 10, 20]), from: pick([21, 22.5, 0, null]), till: pick([7, 7, 9]), times: pick([null, null, 5, 9]), lock: chance(0.5),
      own: Object.fromEntries(AGREED.flatMap((p) => (chance(0.25) ? [[p, pick([0, 5, 10, 20])]] : []))),
    });
    const story: string[] = [];
    const say = (what: string) => story.push(`${time()} ${what}`);
    const fail = (what: string): never => {
      throw new Error(`seed ${seed}, ${time()}: ${what}\n${story.slice(-14).join('\n')}`);
    };

    let deal = wanted();
    agree(deal);
    if (chance(0.6)) {
      const fromHour = Math.floor(roll() * 48) / 2;
      mockDb.schedules = [plan({ days: [0, 1, 2, 3, 4, 5, 6], fromHour, toHour: (fromHour + 0.5 + Math.floor(roll() * 8) / 2) % 24, packages: chance(0.6) ? ['*'] : [IG], unbreakable: chance(0.4) })];
    }
    await start(clock(5, 30));
    say(JSON.stringify(deal));
    say(`set times: ${JSON.stringify(mockDb.schedules.map((x) => [x.fromHour, x.toHour, x.packages, x.unbreakable]))}`);

    /** Per app since 06:00: in it (not in the emergency minutes), opened, shields after the minutes in one go, and what came on top of its own maximum. */
    type Page = { front: number; opened: number; overs: number; extra: number };
    let book: Record<string, Page> = {};
    const page = (pkg: string) => (book[pkg] ??= { front: 0, opened: 0, overs: 0, extra: 0 });
    const all = (what: 'front' | 'opened' | 'overs') => AGREED.reduce((sum, p) => sum + page(p)[what], 0);
    /** What came on top of the minutes together. */
    let extra = 0;
    /** In it since they passed its shield, and when they were in it last. */
    const run: Record<string, number> = {};
    const lastIn: Record<string, number> = {};
    /** The minutes of the emergency open do not count. */
    const free: Record<string, number> = {};
    /** The sentence was changed today: then the numbers of this book say nothing. */
    let changed = false;
    /** The app they were in at the last look. */
    let before: string | null = null;
    /** Whether Turtle Mode was running then, or else the app whose visit it had written down when it was closed. */
    let knew: boolean | string = true;
    let openTooLong = 0;
    /** In an app while Turtle Mode was closed, after what Android was told is over. */
    let unseen = 0;
    let wrongClock = 0;
    let seen = count();
    let last = Date.now();
    const slackOf = (overs: number) => 6000 * (1 + overs);

    async function look(): Promise<void> {
      const at = Date.now();
      let passed = at - last;
      const sixth = new Date(at).setHours(6, 0, 0, 0);
      if (last < sixth && at >= sixth) {
        book = {};
        extra = 0;
        // What was changed before six in the morning holds for this day.
        deal = deals.dealToday(deals.useDeal.getState(), new Date(at))!;
        changed = false;
        for (const pkg of AGREED) run[pkg] = 0;
        passed = at - sixth;
      }
      last = at;
      const { under, ours, screenOn, open, message, clock: minutes } = mockPhone;
      const running = mockPhone.listener !== null;
      if (open.length > 1) fail(`two shields at once: ${open.join(', ')}`);
      const inApp = !ours && screenOn && AGREED.includes(under);
      // Until the shield came up they were in it.
      const about = seen < count() ? mockPhone.screens[count() - 1]!.params.package! : null;
      const wasIn = inApp ? under : about !== null && about === before ? about : null;
      before = inApp ? under : null;
      // Closed while they were in it: Android's log says how long that went on. Back within a minute while it is
      // closed, nothing knows: at most that minute is not counted.
      const known = knew === true || knew === wasIn;
      knew = running || ((mockDb.settings.dealVisit as { pkg: string } | null)?.pkg ?? false);
      if (wasIn && known && at > (free[wasIn] ?? 0)) {
        page(wasIn).front += passed;
        run[wasIn] = (run[wasIn] ?? 0) + passed;
        if (passed > 1000) lastIn[wasIn] = at;
      }
      unseen = inApp && !running && at > (mockPhone.quiet[under] ?? 0) ? unseen + passed : 0;
      if (unseen > 10_000) fail(`in ${under} without anyone looking`);
      if (about !== null) {
        seen = count();
        const shield = mockPhone.screens[seen - 1]!;
        if (!AGREED.includes(about)) fail(`a shield over ${about}`);
        if (about !== under) fail(`the shield of ${about} over ${under}`);
        const moment = (await service.dealStateOf(about))!;
        const st = moment.state;
        const over = shield.params.over === '1';
        if (over) page(about).overs += 1;
        say(`   shield over ${about}${over ? ' (over)' : ''}: ${JSON.stringify(st)} ${JSON.stringify(moment.record)}`);
        const kind = st.kind === 'closed' ? st.why : st.kind === 'ask' && st.more ? 'more' : st.kind;
        shields[kind] = (shields[kind] ?? 0) + 1;
        if (!changed) {
          const { front, overs } = page(about);
          const now = moment.deal;
          // The minutes of the emergency open are no visit: after them it asks as for the first time.
          const justIn = at - (lastIn[about] ?? 0) < 59_000 && at > (free[about] ?? 0) + MIN;
          if (kind === 'ask' && justIn) fail('asked again within a minute');
          if (kind === 'more' && run[about]! < now.stretch * MIN - 6000) fail(`a shield halfway: ${Math.round(run[about]! / 1000)} s of ${now.stretch} min`);
          const of = st.kind === 'extra' ? st.of : kind;
          if (of === 'day' && all('front') < now.day! * MIN + extra - 30_000 - slackOf(all('overs'))) fail(`"used up" after ${Math.round(all('front') / 1000)} s, ${now.day} min agreed`);
          if (of === 'own' && front < now.own[about]! * MIN + page(about).extra - 30_000 - slackOf(overs)) fail(`"used up" after ${Math.round(front / 1000)} s of ${now.own[about]} min of its own`);
          if (of === 'times' && all('opened') < now.times!) fail(`opened ${all('opened')} times, ${now.times} agreed`);
        }
      }
      const st = inApp && running ? await state(under) : null;
      openTooLong = st && st.kind !== 'open' ? openTooLong + passed : 0;
      if (openTooLong > 10_000) fail(`in ${under} without a shield: ${JSON.stringify(st)}`);
      if (running && message !== null && (!screenOn || ours || !inApp)) fail(`"1 more minute of ${message}" while not in it`);
      if (running && minutes && (!inApp || minutes.pkg !== under)) fail(`the minutes of ${minutes.pkg} next to the clock while not in it`);
      wrongClock = st?.kind === 'open' && Math.abs((minutes?.until ?? 0) - st.until) > 1000 ? wrongClock + passed : 0;
      if (wrongClock > 10_000) fail(`the clock says ${minutes ? new Date(minutes.until).toTimeString().slice(0, 8) : 'nothing'}, it is ${JSON.stringify(st)}`);
    }

    /** Five more minutes: whatever had run out is filled up to that. */
    function takesMore(pkg: string): void {
      const up = (left: number) => Math.max(0, 5 * MIN - left);
      if (deal.day !== null) extra += up(deal.day * MIN + extra - all('front'));
      const own = deal.own[pkg];
      if (own !== undefined) page(pkg).extra += up(own * MIN + page(pkg).extra - page(pkg).front);
    }

    /** Turtle Mode counted what they really did, and that is never more than the sentence and what they took on top. */
    function balance(): void {
      if (!mockPhone.listener) return;
      for (const pkg of AGREED) {
        const s = deals.useDeal.getState();
        const { front, overs } = page(pkg);
        const since = deals.sinceOf(s, pkg, new Date());
        const counted = kept(pkg).spent + (since === null ? 0 : Date.now() - since);
        // A shield can be five seconds late here, and those do not count.
        const slack = slackOf(overs);
        if (counted > front + 2000 || counted < front - slack) fail(`${Math.round(front / 1000)} s in ${pkg}, ${Math.round(counted / 1000)} s counted`);
        const own = deal.own[pkg];
        if (!changed && own !== undefined && front > own * MIN + page(pkg).extra + slack) fail(`${Math.round(front / MIN)} minutes in ${pkg}, at most ${own} of its own`);
      }
      if (!changed && deal.day !== null && all('front') > deal.day * MIN + extra + slackOf(all('overs'))) fail(`${Math.round(all('front') / MIN)} minutes together, at most ${deal.day} and ${extra / MIN} more`);
    }

    const end = clock(5, 58, 15);
    while (Date.now() < end) {
      const shield = onScreen();
      if (shield) {
        const pkg = shield.params.package!;
        await user.waits(0.1 + roll() * 0.6, look);
        const st = await state(pkg);
        if (!onScreen()) continue;
        const r = roll();
        if (r < 0.18) {
          say('goes home without choosing');
          await user.goesHome();
        } else if (r < 0.25) {
          const other = pick([CHAT, GAME, ...AGREED.filter((x) => x !== pkg)]);
          say(`leaves the shield for ${other}`);
          await user.opens(other);
        } else if (r < 0.3) {
          say('needs it now');
          if (await user.needsItNow(pkg)) free[pkg] = Date.now() + 10 * MIN;
          else await user.doesSomethingElse();
        } else if (r < 0.33 && st?.kind === 'ask') {
          say('done for today');
          await user.isDoneForToday(pkg);
        } else if (st?.kind === 'ask' || st?.kind === 'extra') {
          if (r < 0.85) {
            say(st.kind === 'extra' ? `takes more of ${pkg} after all` : `uses ${pkg}`);
            if (st.kind === 'extra' && st.of !== 'times') takesMore(pkg);
            if (!st.more) page(pkg).opened += 1;
            run[pkg] = 0;
            await user.uses(pkg);
            if (onScreen()) fail(`the shield did not open: ${JSON.stringify(await state(pkg))}`);
          } else {
            say('does something else');
            await user.doesSomethingElse();
          }
        } else if (st?.kind === 'closed' && st.why === 'quiet' && !st.quiet.strict && r < 0.6) {
          say('opens their apps again');
          // As the shield does it: end it, and look again.
          await plans.openAgain();
          if ((await state(pkg))?.kind === 'open') {
            await pause.usePause.getState().resolve('opened', { timed: true });
            await watcher.leavePause('app');
            await settle();
          }
        } else {
          say('does something else');
          await user.doesSomethingElse();
        }
      } else {
        const r = roll();
        if (r < 0.42) {
          const pkg = pick([...AGREED, ...AGREED, CHAT, GAME]);
          say(`opens ${pkg}`);
          await user.opens(pkg);
        } else if (r < 0.68) {
          const min = chance(0.4) ? roll() * 0.9 : roll() * 16;
          say(`waits ${min.toFixed(1)} min in ${mockPhone.under}`);
          await user.waits(min, look);
        } else if (r < 0.8) {
          say('goes home');
          await user.goesHome();
          await user.waits(chance(0.3) ? roll() * 0.9 : roll() * 25, look);
        } else if (r < 0.88) {
          say('locks the phone');
          await user.locks();
          await user.waits(roll() * (chance(0.3) ? 180 : chance(0.3) ? 0.9 : 12), look);
          say('unlocks it');
          await user.unlocks();
        } else if (r < 0.905) {
          const min = pick([15, 30, 60]);
          say(`shield up, ${min} min`);
          const session = await focus.startFocus(min, AGREED);
          if (chance(0.3)) await focus.lockFocus(session);
          await user.waits(0.1, look);
        } else if (r < 0.925) {
          // To change it, Turtle Mode has to be open.
          if (!mockPhone.listener) {
            await user.goesHome();
            await screenLimitStarts();
          }
          const to = wanted();
          const waits = await deals.useDeal.getState().change(to);
          await service.dealsChanged();
          say(`changes it to ${JSON.stringify(to)}${waits ? ', from tomorrow' : ''}`);
          changed = true;
          await user.waits(0.1, look);
        } else if (r < 0.945) {
          say('Android closes Turtle Mode, and starts it again');
          await user.goesHome();
          await screenLimitStarts();
        } else if (r < 0.97) {
          say(`Android closes Turtle Mode in ${mockPhone.under}`);
          user.androidClosesScreenLimit();
        } else {
          say('opens Turtle Mode');
          mockSee(null);
          mockPhone.ours = true;
          if (!mockPhone.listener) await screenLimitStarts();
          await user.opensScreenLimit();
          await user.waits(roll() * 2, look);
          await user.goesHome();
        }
      }
      await look();
      balance();
    }
  }

  it(`keeps its word on ${DAYS} days nobody planned`, async () => {
    for (let i = 0; i < DAYS; i++) {
      if (i > 0) {
        Object.assign(mockDb, { schedules: [], sessions: [], settings: {}, pauses: [] });
        Object.assign(mockPhone, { under: 'home.screen', ours: false, screenOn: true, timer: null, screens: [], open: [], listener: null, watched: new Set(), quiet: {}, messages: [], message: null, clock: null, pending: null, log: [], seen: null });
      }
      await day(FROM + i);
    }
    if (process.env.RANDOM_DAYS) console.log(JSON.stringify(shields));
    else for (const kind of ['ask', 'more', 'extra', 'day', 'own', 'times', 'night', 'quiet', 'done', 'never']) expect(shields[kind] ?? 0).toBeGreaterThan(3);
  }, 600_000);
});
