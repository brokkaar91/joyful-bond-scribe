/**
 * A make-believe phone (the audit of 2026-12-21). The real detection code runs
 * against it: apps are opened and left, the screen goes off, turns end and set
 * times begin while time passes. Everything around the code (Android, the
 * database, the screens) is played by `phone` below, so whole evenings can be
 * tried in a second, with the blind spots between two moments in them.
 */
import { dayKey } from '../day';
import { choseInstead, type Deal, type DealLog } from '../deal';
import type { DeepPauseSession } from '../deepPause';
import type { Plan } from '../plan';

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
  /** A pause of ours, or ScreenLimit itself, is in front. */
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
  /** What may wake ScreenLimit while it is not running. */
  wake: [] as string[],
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
    consumePendingPause: async () => null,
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
type Turns = typeof import('../../services/deal');
type Focus = typeof import('../../services/focus');
type Plans = typeof import('../../services/plans');
type Deals = typeof import('../../store/deal');
let watcher: Watcher;
let pause: PauseStore;
let emergency: Emergency;
let done: Done;
let turns: Turns;
let focus: Focus;
let plans: Plans;
let deals: Deals;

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
  /** "Use turn 2" on the shield. */
  async usesTurn(pkg: string) {
    await turns.startTurn(pkg);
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
        if (mockPhone.screenOn && mockPhone.under === t.pkg) mockTell(t.pkg, 'timer');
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

/** ScreenLimit starts, or starts again after Android closed it: only what is on disk is left. */
async function screenLimitStarts(): Promise<void> {
  jest.resetModules();
  watcher = jest.requireActual('../../services/foregroundWatcher');
  pause = jest.requireActual('../../store/pause');
  emergency = jest.requireActual('../../services/emergency');
  done = jest.requireActual('../../services/doneForToday');
  turns = jest.requireActual('../../services/deal');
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
  });
  mockReadOn = '';
});
afterEach(() => {
  jest.useRealTimers();
});

/** "I open Instagram 3 times a day, 10 minutes at a time, not after 22:30. After that it stays closed." */
const SENTENCE: Deal = { times: 3, minutes: 10, from: 22.5, lock: true };
const agree = (over: Partial<Deal> = {}) => {
  const saved = { deal: { ...SENTENCE, ...over }, started: '2026-12-01', changedAt: 0 };
  mockDb.settings.deals = { base: null, deals: { [IG]: saved, [TT]: saved, [YT]: saved } };
};
const state = async (pkg = IG) => (await turns.dealStateOf(pkg))?.state;
beforeEach(() => agree());

describe('one question per opening', () => {
  it('asks once, and not again while you move around in the app', async () => {
    await start(clock(14));
    await user.opens(IG);
    expect(onScreen()).toMatchObject({ route: 'deal', params: { package: IG, label: 'Instagram', over: '0' } });
    await user.usesTurn(IG);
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

describe('one agreement per app', () => {
  it('leaves you alone for as long as a turn lasts, and is back on the minute', async () => {
    await start(clock(14));
    await user.opens(IG);
    await user.usesTurn(IG);
    // In and out, a chat in between, the screen off: all inside the same turn.
    await user.waits(3, () => user.tapsAround(IG));
    await user.opens(CHAT);
    await user.waits(2);
    await user.opens(IG);
    await user.locks();
    await user.waits(2);
    await user.unlocks();
    expect(count()).toBe(1);
    await user.waits(3.2);
    expect(time()).toBe('14:10');
    expect(onScreen()).toMatchObject({ route: 'deal', params: { over: '1' }, at: clock(14, 10) });
    expect(await state()).toEqual({ kind: 'ask', turn: 2, left: 1 });
  });

  it('costs no turn to look at the shield and do something else', async () => {
    await start(clock(14));
    for (let i = 0; i < 6; i++) {
      await user.opens(IG);
      expect(onScreen()?.route).toBe('deal');
      if (i % 2) await user.doesSomethingElse();
      else await user.goesHome();
      await user.waits(1);
    }
    expect(await state()).toEqual({ kind: 'ask', turn: 1, left: 2 });
  });

  it('is closed after the last turn, and full again the next morning, not at midnight', async () => {
    agree({ from: null });
    await start(clock(20));
    for (let i = 0; i < 3; i++) {
      await user.opens(IG);
      await user.usesTurn(IG);
      await user.waits(10);
      expect(onScreen()?.params.over).toBe('1');
      await user.doesSomethingElse();
      await user.waits(5);
    }
    await user.opens(IG);
    expect(await state()).toEqual({ kind: 'closed', why: 'used', until: clock(6, 0, 15) });
    expect(await turns.startTurn(IG)).toBe(false);
    // The other apps have turns of their own.
    await user.goesHome();
    expect(await state(TT)).toEqual({ kind: 'ask', turn: 1, left: 2 });
    jest.setSystemTime(clock(1, 0, 15));
    await user.opens(IG);
    expect(await state()).toMatchObject({ kind: 'closed', why: 'used' });
    await user.goesHome();
    jest.setSystemTime(clock(6, 1, 15));
    await user.opens(IG);
    expect(await state()).toEqual({ kind: 'ask', turn: 1, left: 2 });
  });

  it('goes on in the same app with the next turn', async () => {
    await start(clock(14));
    await user.opens(IG);
    await user.usesTurn(IG);
    await user.waits(10);
    await user.usesTurn(IG);
    expect(onScreen()).toBeNull();
    await user.waits(9.75);
    expect(count()).toBe(2);
    await user.waits(0.4);
    expect(onScreen()?.at).toBe(clock(14, 20));
    // Opening the app was one time, however many turns it took.
    expect(mockDb.pauses).toHaveLength(1);
  });

  it('closes for the night, also halfway through a turn', async () => {
    await start(clock(22, 24));
    await user.opens(IG);
    await user.usesTurn(IG);
    await user.waits(7);
    expect(onScreen()).toMatchObject({ params: { over: '1' }, at: clock(22, 30) });
    expect(await state()).toEqual({ kind: 'closed', why: 'late', until: clock(7, 0, 15) });
    await user.goesHome();
    await user.waits(2);
    await user.opens(TT);
    expect(await state(TT)).toMatchObject({ kind: 'closed', why: 'late' });
  });

  it('gives one more after the wait, when used up is not final', async () => {
    agree({ times: 1, lock: false });
    await start(clock(14));
    await user.opens(IG);
    await user.usesTurn(IG);
    await user.waits(10);
    expect(await state()).toEqual({ kind: 'extra' });
    await user.usesTurn(IG);
    expect(await state()).toMatchObject({ kind: 'open', until: clock(14, 20) });
    await user.waits(10);
    expect(await state()).toMatchObject({ kind: 'closed', why: 'used' });
  });

  it('asks again when you go back to the app past the shield', async () => {
    await start(clock(14));
    await user.opens(IG);
    await user.usesTurn(IG);
    await user.waits(10);
    const before = count();
    await user.waits(0.2);
    await user.opens(IG); // through recents
    expect(count()).toBe(before + 1);
    expect(onScreen()?.route).toBe('deal');
  });

  it('waits for the app you are in, however fast you switch', async () => {
    await start(clock(14));
    for (const pkg of [IG, TT]) {
      await user.opens(pkg);
      await user.usesTurn(pkg);
      await user.waits(1);
    }
    // Back and forth without a breath in between: the last one counts.
    mockPhone.under = IG;
    mockTell(IG);
    mockPhone.under = TT;
    mockTell(TT);
    await settle();
    expect(mockPhone.timer).toEqual({ pkg: TT, at: clock(14, 10) });
    await user.goesHome();
    expect(mockPhone.timer).toBeNull();
  });

  it('gives an app you choose later the sentence you gave the others', async () => {
    mockDb.settings.deals = { base: { ...SENTENCE, times: 5 }, deals: {} };
    await start(clock(14));
    mockDb.apps.push(app(GAME, 'Candy Crush'));
    await watcher.syncNativeWatchLists();
    await user.opens(GAME);
    expect(await state(GAME)).toEqual({ kind: 'ask', turn: 1, left: 4 });
  });

  it('knows a turn that runs after Android closed ScreenLimit, and tells Android until when', async () => {
    await start(clock(14));
    await user.opens(IG);
    await user.usesTurn(IG);
    expect(mockPhone.quiet[IG]).toBe(clock(14, 10));
    await user.waits(4);
    await user.goesHome();
    expect(mockPhone.quiet[IG]).toBe(clock(14, 10));
    await screenLimitStarts();
    await user.opens(IG);
    expect(onScreen()).toBeNull();
    await user.waits(6.1);
    expect(onScreen()?.at).toBe(clock(14, 10));
    expect(await state()).toEqual({ kind: 'ask', turn: 2, left: 1 });
  });

  it('a whole restless evening: never two shields right after each other without a choice in between', async () => {
    agree({ times: 4, minutes: 5 });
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
        await user.usesTurn(pkg);
        used += 1;
        expect(onScreen()).toBeNull();
      } else if (onScreen() && i % 2) await user.doesSomethingElse();
      await user.waits(1 + ((i * 5) % 7));
      if (onScreen()) expect(['ask', 'extra', 'closed']).toContain((await state(pkg))?.kind);
      await user.goesHome();
      await user.waits(0.5);
    }
    expect(used).toBeGreaterThan(5);
    expect(new Set(mockPhone.screens.map((x) => x.route))).toEqual(new Set(['deal']));
    for (const p of [IG, TT, YT]) expect(deals.recordOf(deals.useDeal.getState(), p, new Date()).used).toBeLessThanOrEqual(4);
    expect(await state(IG)).toMatchObject({ kind: 'closed', why: 'late' });
  });
});

describe('a look of less than a minute', () => {
  const used = (pkg = IG) => deals.recordOf(deals.useDeal.getState(), pkg, new Date()).used;

  it('costs nothing, and the shield asks again after those minutes', async () => {
    await start(clock(14));
    await user.opens(IG);
    await user.usesTurn(IG);
    expect(used()).toBe(1);
    await user.waits(0.6);
    await user.goesHome();
    expect(used()).toBe(0);
    await user.waits(11);
    await user.opens(IG);
    expect(await state()).toEqual({ kind: 'ask', turn: 1, left: 2 });
    expect(onScreen()?.route).toBe('deal');
  });

  it('is a turn after all when you come back in the same minutes, on the same clock', async () => {
    await start(clock(14));
    await user.opens(IG);
    await user.usesTurn(IG);
    await user.waits(0.5);
    await user.opens(CHAT);
    expect(used()).toBe(0);
    expect(await state()).toMatchObject({ kind: 'open', why: 'look', until: clock(14, 10) });
    await user.waits(4);
    await user.opens(IG);
    expect(onScreen()).toBeNull();
    expect(used()).toBe(1);
    await user.waits(3);
    await user.goesHome();
    expect(used()).toBe(1);
    await user.opens(IG);
    await user.waits(3);
    expect(onScreen()?.at).toBe(clock(14, 10));
  });

  it('cannot be stretched: a minute of scrolling after another is one turn', async () => {
    await start(clock(14));
    await user.opens(IG);
    await user.usesTurn(IG);
    for (let i = 0; i < 12; i++) {
      await user.waits(0.75);
      await user.goesHome();
      await user.opens(IG);
      if (onScreen()) break;
    }
    expect(time()).toBe('14:09');
    expect(used()).toBe(1);
  });

  it('counts from a minute on', async () => {
    await start(clock(14));
    await user.opens(IG);
    await user.usesTurn(IG);
    await user.waits(1);
    await user.goesHome();
    expect(used()).toBe(1);
  });

  it('gives back the last turn, and the one extra, as what they were', async () => {
    agree({ times: 1, lock: false });
    await start(clock(14));
    await user.opens(IG);
    await user.usesTurn(IG);
    await user.waits(0.5);
    await user.locks();
    await user.waits(12);
    await user.unlocks();
    expect(await state()).toEqual({ kind: 'ask', turn: 1, left: 0 });
    await user.usesTurn(IG);
    await user.waits(10);
    expect(await state()).toEqual({ kind: 'extra' });
    await user.usesTurn(IG);
    await user.waits(0.5);
    await user.goesHome();
    await user.waits(12);
    await user.opens(IG);
    expect(await state()).toEqual({ kind: 'extra' });
  });

  it('holds when Android closes ScreenLimit in between', async () => {
    await start(clock(14));
    await user.opens(IG);
    await user.usesTurn(IG);
    await user.waits(0.5);
    await user.goesHome();
    await screenLimitStarts();
    expect(used()).toBe(0);
    await user.opens(IG);
    expect(used()).toBe(1);
  });
});

describe('a turn around six in the morning', () => {
  it('runs on into the new day, and does not count for it', async () => {
    agree({ from: null });
    await start(clock(5, 55));
    await user.opens(YT);
    await user.usesTurn(YT);
    await user.waits(6);
    expect(await state(YT)).toMatchObject({ kind: 'open', why: 'turn' });
    expect(count()).toBe(1);
    await user.waits(4.2);
    expect(onScreen()?.params).toMatchObject({ package: YT, over: '1' });
    expect(await state(YT)).toMatchObject({ kind: 'ask', turn: 1 });
  });
});

describe('the last minute', () => {
  it('says so a minute before the shield is back, and is gone when it is', async () => {
    await start(clock(14));
    await user.opens(IG);
    await user.usesTurn(IG);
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
    await user.usesTurn(IG);
    await user.waits(9.2);
    await user.goesHome();
    expect(mockPhone.message).toBeNull();
    await user.opens(TT);
    await user.usesTurn(TT);
    await user.goesHome();
    await user.waits(12);
    expect(mockPhone.messages).toHaveLength(1);
  });

  it('comes before the evening and a set time, too', async () => {
    mockDb.schedules = [plan()];
    await start(clock(14, 53));
    await user.opens(IG);
    await user.usesTurn(IG);
    await user.waits(6.25);
    expect(mockPhone.messages).toEqual([{ app: 'Instagram', at: clock(14, 59) }]);
    await user.waits(1);
    expect(onScreen()?.at).toBe(clock(15));
  });

  it('leaves out one that would come right after you opened the app', async () => {
    mockDb.schedules = [plan()];
    await start(clock(14, 58, 14) + 30_000);
    await user.opens(IG);
    await user.usesTurn(IG);
    await user.waits(1.6);
    expect(mockPhone.messages).toEqual([]);
    expect(onScreen()?.at).toBe(clock(15));
  });

  it('stays away when it is switched off, and the shield still comes on time', async () => {
    mockState.headsUp = false;
    await start(clock(14));
    await user.opens(IG);
    await user.usesTurn(IG);
    await user.waits(10);
    expect(mockPhone.messages).toEqual([]);
    expect(onScreen()?.at).toBe(clock(14, 10));
  });
});

describe('the minutes next to the phone\'s clock', () => {
  it('count down to the end of the turn for as long as they are in the app, and call nobody back', async () => {
    agree({ from: null });
    await start(clock(15));
    await user.opens(IG);
    expect(mockPhone.clock).toBeNull();
    await user.usesTurn(IG);
    expect(mockPhone.clock).toEqual({ pkg: IG, until: clock(15, 10), title: 'Instagram, time 1 of 3' });

    await user.waits(4);
    await user.opens(CHAT);
    expect(mockPhone.clock).toBeNull();
    await user.opens(IG);
    expect(mockPhone.clock?.until).toBe(clock(15, 10));
    await user.locks();
    expect(mockPhone.clock).toBeNull();
    await user.unlocks();
    expect(mockPhone.clock?.until).toBe(clock(15, 10));

    await user.waits(6.2);
    expect(onScreen()?.route).toBe('deal');
    expect(mockPhone.clock).toBeNull();
  });

  it('stop where the evening begins, and say so for the emergency open too', async () => {
    agree({ times: 2, minutes: 20 });
    await start(clock(22, 20));
    await user.opens(IG);
    await user.usesTurn(IG);
    expect(mockPhone.clock).toEqual({ pkg: IG, until: clock(22, 30), title: 'Instagram, time 1 of 2' });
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
    await user.usesTurn(IG);
    expect(mockPhone.clock).toBeNull();
  });
});

describe('something that closes an app while it is open', () => {
  it('closes it at once, also next to ScreenLimit on a split screen', async () => {
    await start(clock(14));
    await user.opens(IG);
    await user.usesTurn(IG);
    await user.waits(2);
    await focus.startFocus(30, [IG, TT, YT]);
    await user.waits(0.1);
    expect(onScreen()?.params.package).toBe(IG);
    expect(await state()).toMatchObject({ kind: 'closed', why: 'quiet' });
  });
});

describe('a set time', () => {
  it('closes every app at its hour, also halfway through a turn, and opens them after it', async () => {
    mockDb.schedules = [plan()];
    await start(clock(14, 55));
    await user.opens(IG);
    await user.usesTurn(IG);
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
    // The five minutes that were left are over by then; the other turns are still there.
    expect(await state()).toEqual({ kind: 'ask', turn: 2, left: 1 });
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
    expect(await state()).toMatchObject({ kind: 'ask', turn: 1 });
    await user.usesTurn(IG);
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

  it('reaches Android at once, for while ScreenLimit is not running', async () => {
    await start(clock(14, 55));
    await user.opens(IG);
    await user.usesTurn(IG);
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

describe('"Quiet time" and "Done for today"', () => {
  it('"Quiet time" closes every app at once, also in a turn, and gives the turn back after it', async () => {
    await start(clock(14));
    await user.opens(IG);
    await user.usesTurn(IG);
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
    expect(onScreen()).toBeNull();
    expect(await state()).toMatchObject({ kind: 'open', until: clock(14, 10) });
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
    // "Open my apps again" is about the quiet time, not about this one.
    await focus.startFocus(30, [IG, TT, YT]);
    await plans.openAgain();
    expect(await state()).toMatchObject({ why: 'done' });
    await done.openAgainToday(IG);
    expect(await state()).toMatchObject({ kind: 'ask', turn: 1 });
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
    agree({ times: 0 });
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

  it('is not lost when Android closes ScreenLimit right after it', async () => {
    await start(clock(23, 30));
    await user.opens(IG);
    await user.needsItNow(IG);
    await screenLimitStarts();
    await user.tapsAround(IG);
    expect(count()).toBe(1);
    await user.waits(10.5);
    expect(onScreen()?.route).toBe('deal');
  });

  it('costs no turn, also when they are out again at once', async () => {
    await start(clock(14));
    await user.opens(IG);
    await user.needsItNow(IG);
    await user.waits(0.5);
    await user.goesHome();
    expect(deals.recordOf(deals.useDeal.getState(), IG, new Date()).used).toBe(0);
  });
});

describe('what is kept to look back at', () => {
  const today = () => (mockDb.settings.dealLog as DealLog)['2026-12-14']![IG]!;
  it('says that the emergency button was used, with what was agreed that day, and does not count it as a turn', async () => {
    agree();
    await start(clock(15));
    await user.opens(IG);
    await user.needsItNow(IG);
    expect(today()).toMatchObject({ used: 0, emergency: true, times: 3, minutes: 10 });
    await user.goesHome();
    await user.waits(11);
    await user.opens(IG);
    await user.usesTurn(IG);
    expect(today()).toMatchObject({ used: 1, emergency: true, times: 3 });
  });

  it('counts what they chose instead, before and after a turn', async () => {
    agree({ instead: 'read' });
    await start(clock(15));
    await user.opens(IG);
    const chooses = async () => {
      await deals.useDeal.getState().note(IG, (r) => choseInstead(r, 'read'));
      await user.doesSomethingElse();
    };
    await chooses();
    expect(today()).toMatchObject({ used: 0, times: 3, did: { read: 1 } });
    await user.opens(IG);
    await user.usesTurn(IG);
    await user.waits(10.1);
    expect(onScreen()?.params.over).toBe('1');
    await chooses();
    expect(today()).toMatchObject({ used: 1, did: { read: 2 } });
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
    await user.usesTurn(IG);
    await user.goesHome();
    await deals.useDeal.getState().changeTomorrow(IG, { ...SENTENCE, times: 1 });
    await turns.dealsChanged([IG]);
    expect(await turns.dealStateOf(IG)).toMatchObject({ deal: { times: 3 } });
    jest.setSystemTime(clock(9, 0, 21));
    expect(await turns.dealStateOf(IG)).toMatchObject({ deal: { times: 1 }, state: { kind: 'ask', turn: 1, left: 0 } });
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
  const dealOf = (pkg: string) => deals.useDeal.getState().deals[pkg]?.deal;
  beforeEach(() => {
    delete mockDb.settings.deals;
  });

  it('makes one sentence of an App limit, the Scroll limit and the evening', async () => {
    mockDb.settings.appTimers = { [IG]: 45 };
    mockDb.settings.budgetMin = 45;
    mockDb.settings.doomscroll = { afterMin: 20 };
    mockDb.schedules = [plan({ id: 'evening', label: 'Bedtime', fromHour: 23, toHour: 7, packages: [IG, TT, YT] }), plan()];
    await start(clock(14));
    deals.useDeal.getState().forget();
    delete mockDb.settings.deals;
    await moveIn();
    expect(dealOf(IG)).toEqual({ times: 4, minutes: 10, from: 23, lock: true });
    // No App limit: the shield asked every time, without a maximum.
    expect(dealOf(TT)).toEqual({ times: null, minutes: 20, from: 23, lock: true });
    // The evening is in the sentences now; the other block goes on as a set time.
    expect(mockDb.schedules.map((p) => p.id)).toEqual(['study']);
  });

  it('spreads one limit for all apps, and invents no evening', async () => {
    mockDb.settings.budgetMin = 90;
    jest.setSystemTime(clock(14));
    await screenLimitStarts();
    deals.useDeal.getState().forget();
    delete mockDb.settings.deals;
    await moveIn();
    expect(dealOf(YT)).toEqual({ times: 3, minutes: 10, from: null, lock: true });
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
    agree({ times: 2 });
    await start(clock(14));
    await moveIn();
    expect(dealOf(IG)).toMatchObject({ times: 2 });
    mockDb.schedules = [plan({ id: 'late', fromHour: 22, toHour: 6 })];
    await moveIn();
    expect(mockDb.schedules).toHaveLength(1);
  });
});

describe('the widget on the home screen', () => {
  it('is drawn anew when you get back from one of your apps, and only then the log is read', async () => {
    await start(clock(14));
    await user.goesHome();
    mockPhone.widget = [];
    await user.waits(1);
    await user.opens(IG);
    await user.usesTurn(IG);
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

  it('leaves the turn of a browser with an agreement as it was', async () => {
    mockDb.apps.push(app(CHROME, 'Chrome'));
    mockDb.settings.deals = { base: SENTENCE, deals: {} };
    await start(clock(14));
    await user.opens(CHROME);
    await user.usesTurn(CHROME);
    await user.waits(2);
    await user.visits('www.reddit.com');
    expect(onScreen()?.route).toBe('site');
    await user.opensAnyway();
    expect(onScreen()).toBeNull();
    await user.waits(8.1);
    expect(onScreen()).toMatchObject({ route: 'deal', at: clock(14, 10) });
  });
});

describe('when Android does not let our screen come up', () => {
  // No accessibility service and no "Display over other apps": the shield would only
  // stand waiting behind the app.
  beforeEach(() => {
    mockState.accessibility = false;
    mockState.overlay = false;
  });

  it('leaves no shield behind for when you open ScreenLimit, and counts nothing', async () => {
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
 * Days nobody thought of: someone opens apps, walks away from shields, locks the phone, starts "Quiet time", changes
 * their sentence, and Android closes ScreenLimit now and then. Whatever they do, these must hold. The dice are seeded:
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
    const wanted = (): Deal => ({ times: pick([0, 1, 2, 3, 4, null]), minutes: pick([5, 10, 20]), from: pick([21, 22.5, 0, null]), lock: chance(0.7) });
    const story: string[] = [];
    const say = (what: string) => story.push(`${time()} ${what}`);
    const fail = (what: string): never => {
      throw new Error(`seed ${seed}, ${time()}: ${what}\n${story.slice(-14).join('\n')}`);
    };

    const first = Object.fromEntries(AGREED.map((pkg) => [pkg, { deal: wanted(), started: '2026-12-01', changedAt: 0 }]));
    mockDb.settings.deals = { base: null, deals: first };
    if (chance(0.6)) {
      const fromHour = Math.floor(roll() * 48) / 2;
      mockDb.schedules = [plan({ days: [0, 1, 2, 3, 4, 5, 6], fromHour, toHour: (fromHour + 0.5 + Math.floor(roll() * 8) / 2) % 24, packages: chance(0.6) ? ['*'] : [IG], unbreakable: chance(0.4) })];
    }
    await start(clock(5, 30));
    for (const pkg of AGREED) say(`${pkg}: ${JSON.stringify(first[pkg]!.deal)}`);
    say(`set times: ${JSON.stringify(mockDb.schedules.map((x) => [x.fromHour, x.toHour, x.packages, x.unbreakable]))}`);

    /** When the turn they took would end by itself. */
    const ends: Record<string, number> = {};
    /** Minutes in front, turns started and changes, per app since 06:00. */
    let book: Record<string, { front: number; turns: number; free: boolean }> = {};
    const page = (pkg: string) => (book[pkg] ??= { front: 0, turns: 0, free: false });
    let openTooLong = 0;
    let wrongClock = 0;
    let seen = count();
    let last = Date.now();

    async function look(): Promise<void> {
      const at = Date.now();
      const passed = at - last;
      const sixth = new Date(at).setHours(6, 0, 0, 0);
      if (last < sixth && at >= sixth) {
        book = {};
        // A turn from before six runs on, on yesterday's account.
        for (const pkg of AGREED) if ((ends[pkg] ?? 0) > at) page(pkg).front -= ends[pkg]! - at;
      }
      last = at;
      const { under, ours, screenOn, open, message, clock: minutes } = mockPhone;
      if (open.length > 1) fail(`two shields at once: ${open.join(', ')}`);
      if (seen < count()) {
        seen = count();
        const shield = mockPhone.screens[seen - 1]!;
        const about = shield.params.package!;
        if (!AGREED.includes(about)) fail(`a shield over ${about}`);
        if (about !== under) fail(`the shield of ${about} over ${under}`);
        const st = await state(about);
        say(`   shield over ${about}: ${JSON.stringify(st)}`);
        const kind = shield.params.over === '1' ? 'after a turn' : st?.kind === 'closed' ? st.why : (st?.kind ?? 'none');
        shields[kind] = (shields[kind] ?? 0) + 1;
        const byRule = st?.kind === 'closed' && st.why !== 'used';
        if ((ends[about] ?? 0) > at + 1000 && !byRule) fail(`a shield in the middle of a turn, ${Math.round((ends[about]! - at) / 1000)} s too early`);
      }
      const inApp = !ours && screenOn && AGREED.includes(under);
      if (inApp) page(under).front += passed;
      const st = inApp ? await state(under) : null;
      openTooLong = st && st.kind !== 'open' ? openTooLong + passed : 0;
      if (openTooLong > 10_000) fail(`in ${under} without a shield: ${JSON.stringify(st)}`);
      if (message !== null && (!screenOn || ours || !inApp)) fail(`"1 more minute of ${message}" while not in it`);
      if (minutes && (!inApp || minutes.pkg !== under)) fail(`the minutes of ${minutes.pkg} next to the clock while not in it`);
      wrongClock = st?.kind === 'open' && Math.abs((minutes?.until ?? 0) - st.until) > 1000 ? wrongClock + passed : 0;
      if (wrongClock > 10_000) fail(`the clock says ${minutes ? new Date(minutes.until).toTimeString().slice(0, 8) : 'nothing'}, it is ${JSON.stringify(st)}`);
    }

    /** What they had can never be more than the sentence, the emergency open, and the looks that were free. */
    function count24h(): void {
      for (const pkg of AGREED) {
        const { deal } = first[pkg]!;
        const { front, turns: started, free } = page(pkg);
        if (deal.times === null || free) continue;
        const most = deal.times * deal.minutes + (deal.lock ? 0 : deal.minutes) + 10 + started * 1.2 + 2;
        if (front / 60_000 > most) fail(`${Math.round(front / 60_000)} minutes in ${pkg}, at most ${Math.round(most)}`);
      }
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
        } else if (r < 0.32) {
          say('needs it now');
          if (await user.needsItNow(pkg)) ends[pkg] = 0;
          else await user.doesSomethingElse();
        } else if (r < 0.36 && st?.kind === 'ask') {
          say('done for today');
          await user.isDoneForToday(pkg);
        } else if (st?.kind === 'ask' || st?.kind === 'extra') {
          if (r < 0.8) {
            say(`uses a turn of ${pkg}`);
            page(pkg).turns += 1;
            const deal = (await turns.dealStateOf(pkg))!.deal;
            ends[pkg] = Date.now() + deal.minutes * 60_000;
            await user.usesTurn(pkg);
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
        } else if (r < 0.66) {
          const min = chance(0.4) ? roll() * 0.9 : roll() * 16;
          say(`waits ${min.toFixed(1)} min in ${mockPhone.under}`);
          await user.waits(min, look);
        } else if (r < 0.8) {
          say('goes home');
          await user.goesHome();
          await user.waits(roll() * 25, look);
        } else if (r < 0.88) {
          say('locks the phone');
          await user.locks();
          await user.waits(roll() * (chance(0.3) ? 180 : 12), look);
          say('unlocks it');
          await user.unlocks();
        } else if (r < 0.91) {
          const min = pick([15, 30, 60]);
          say(`quiet time, ${min} min`);
          const session = await focus.startFocus(min, AGREED);
          if (chance(0.3)) await focus.lockFocus(session);
          await user.waits(0.1, look);
        } else if (r < 0.94) {
          const pkg = pick(AGREED);
          const to = wanted();
          const waits = await deals.useDeal.getState().change(pkg, to);
          await turns.dealsChanged([pkg]);
          say(`changes ${pkg} to ${JSON.stringify(to)}${waits ? ', from tomorrow' : ''}`);
          for (const x of AGREED) page(x).free = true;
          await user.waits(0.1, look);
        } else if (r < 0.97) {
          say('Android closes ScreenLimit, and starts it again');
          await user.goesHome();
          await screenLimitStarts();
        } else {
          say('opens ScreenLimit');
          await user.opensScreenLimit();
          await user.waits(roll() * 2, look);
          await user.goesHome();
        }
      }
      await look();
      count24h();
    }
  }

  it(`keeps its word on ${DAYS} days nobody planned`, async () => {
    for (let i = 0; i < DAYS; i++) {
      if (i > 0) {
        Object.assign(mockDb, { schedules: [], sessions: [], settings: {}, pauses: [] });
        Object.assign(mockPhone, { under: 'home.screen', ours: false, screenOn: true, timer: null, screens: [], open: [], listener: null, watched: new Set(), quiet: {}, messages: [], message: null });
      }
      await day(FROM + i);
    }
    if (process.env.RANDOM_DAYS) console.log(JSON.stringify(shields));
    else for (const kind of ['ask', 'after a turn', 'extra', 'used', 'late', 'quiet', 'done', 'never']) expect(shields[kind] ?? 0).toBeGreaterThan(3);
  }, 600_000);
});
