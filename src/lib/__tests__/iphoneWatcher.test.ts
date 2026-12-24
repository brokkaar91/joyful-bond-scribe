/**
 * The iPhone's half of the pause flow (services/foregroundWatcher.ios.ts), against a
 * make-believe iPhone: a shield asks for a pause, the user chooses, and the right
 * screen is left over. The simulator showed an empty screen here (2026-12-23).
 */
const IG = 'com.instagram.android';
/** An app without a link we know: the user goes back to it by hand. */
const BEREAL = 'com.bereal.ft';

type Asked = { id: string; cover: string; at: number; minutes?: number };

const mockPhone = {
  /** The shield whose button was tapped. */
  asked: null as Asked | null,
  /** Opening another app by its link works. */
  linksWork: true,
  setUp: true,
  /** Our own screens, the one in front last. */
  screens: [] as string[],
  /** Every move the navigation was asked for. */
  moves: [] as string[],
  shieldsOff: [] as string[],
  state: null as null | ((next: string) => void),
  permission: null as null | (() => void),
  historyWorks: true,
  /** How often the names of the apps were read. */
  namesRead: 0,
  allowed: 'approved',
  /** The apps iOS has a key for, and the ones the user chose. */
  apps: [] as { id: string; lost: boolean }[],
  chosen: [] as string[],
};

jest.mock('react-native', () => ({
  Platform: { OS: 'ios' },
  AppState: {
    addEventListener: (_: string, listener: (next: string) => void) => {
      mockPhone.state = listener;
      return { remove: () => undefined };
    },
  },
  Linking: {
    openURL: async () => {
      if (!mockPhone.linksWork) throw new Error('not installed');
    },
  },
}));

jest.mock('expo-router', () => {
  const path = (to: string | { pathname: string }) => (typeof to === 'string' ? to : to.pathname);
  return {
    router: {
      push: (to: string | { pathname: string }) => {
        mockPhone.moves.push(`push ${path(to)}`);
        mockPhone.screens.push(path(to));
      },
      replace: (to: string | { pathname: string }) => {
        mockPhone.moves.push(`replace ${path(to)}`);
        mockPhone.screens.splice(-1, 1, path(to));
      },
      dismissTo: (to: string) => {
        mockPhone.moves.push(`dismissTo ${to}`);
        const at = mockPhone.screens.lastIndexOf(to);
        if (at < 0) mockPhone.screens.splice(-1, 1, to);
        else mockPhone.screens.length = at + 1;
      },
      back: () => {
        mockPhone.moves.push('back');
        mockPhone.screens.pop();
      },
      canGoBack: () => mockPhone.screens.length > 1,
    },
  };
});

jest.mock('../../native/ScreenTimeNative', () => ({
  ScreenTime: {
    onPermission: (listener: () => void) => {
      mockPhone.permission = listener;
      return { remove: () => undefined };
    },
    permission: () => mockPhone.allowed,
    apps: async () => mockPhone.apps,
    refreshApps: async () => undefined,
    setPlan: async () => undefined,
    takeLog: async () => {
      if (!mockPhone.historyWorks) throw new Error('disk full');
      return [];
    },
    takeAsked: async () => {
      const asked = mockPhone.asked;
      mockPhone.asked = null;
      return asked;
    },
    openApp: async (id: string) => {
      mockPhone.shieldsOff.push(id);
    },
  },
}));

jest.mock('../../db/repositories', () => ({
  listApps: async () => mockPhone.chosen.map((id) => ({ package: id, label: '', category: 'scroll', selected: true })),
  getApp: async () => null,
  getBudget: async () => 0,
  getStrictBudget: async () => 0,
  getSetting: async (_: string, fallback: unknown) => fallback,
  setSetting: async () => undefined,
  openCountToday: async () => 0,
}));
jest.mock('../../services/blocks', () => ({
  pausedPackages: async () => [],
  runningBlocks: async () => ({ schedules: [], sessions: [] }),
  strictRules: async () => [],
}));
jest.mock('../../services/doomscroll', () => ({
  doomscrollSettings: async () => ({ afterMin: 10, lateFrom: 22, lateTo: 6 }),
  openStretch: async () => null,
  setOpenStretch: async () => undefined,
}));
jest.mock('../../services/strictCooldown', () => ({}));
jest.mock('../iphonePlan', () => ({ buildPlan: () => ({ apps: [], blocks: [], limits: [] }) }));
jest.mock('../../store/icons', () => ({
  useAppIcons: {
    getState: () => ({ labels: {}, load: async () => void mockPhone.namesRead++ }),
    setState: () => undefined,
  },
}));
jest.mock('../../store/siteGuard', () => ({ currentSiteGuard: async () => ({}) }));
jest.mock('../siteGuard', () => ({ activeCategories: () => [] }));
jest.mock('../../store/usage', () => ({
  useUsage: { getState: () => ({ refresh: async () => undefined }), subscribe: () => () => undefined },
}));
jest.mock('../../store/pause', () => ({
  readPauseWindows: async () => undefined,
  usePause: {
    getState: () => ({ grace: {}, unlocked: {}, begin: async () => undefined, clear: () => undefined }),
    subscribe: () => () => undefined,
  },
}));
jest.mock('../../store/settings', () => ({
  useSettings: {
    getState: () => ({
      onboardingDone: mockPhone.setUp,
      firmness: { scroll: 'balanced', ai: 'balanced' },
      appTimers: {},
      nightModeEnabled: false,
      nudges: {},
      isModuleOn: () => true,
    }),
    subscribe: () => () => undefined,
  },
}));

// Written out: a type import would pull the iPhone's file into Android's type check.
let watcher: {
  startForegroundWatcher(): Promise<void>;
  stopForegroundWatcher(): void;
  ownAppOpened(): Promise<void>;
  leavePause(to: 'home' | 'app'): Promise<void>;
};

const front = () => mockPhone.screens[mockPhone.screens.length - 1];

/** "Take the pause" on a shield: iOS brings ScreenLimit up. */
async function tapsShield(id: string, cover = 'pause', minutes?: number): Promise<void> {
  mockPhone.asked = { id, cover, at: Date.now(), minutes };
  await watcher.ownAppOpened();
}

/** Out of ScreenLimit, and back into it later. */
async function goesAwayAndComesBack(): Promise<void> {
  mockPhone.state?.('background');
  await watcher.ownAppOpened();
}

beforeEach(async () => {
  jest.resetModules();
  Object.assign(mockPhone, {
    asked: null, linksWork: true, setUp: true, screens: ['/(tabs)/today'], moves: [], shieldsOff: [], historyWorks: true, namesRead: 0,
    allowed: 'approved', apps: [], chosen: [],
  });
  // eslint-disable-next-line @typescript-eslint/no-require-imports -- a fresh watcher for every test
  watcher = require('../../services/foregroundWatcher.ios');
  await watcher.startForegroundWatcher();
  mockPhone.moves = [];
});

afterEach(() => watcher.stopForegroundWatcher());

describe('a tapped shield', () => {
  it('opens the pause, the block or the Scroll limit it was about', async () => {
    await tapsShield(IG);
    expect(front()).toBe('/pause/pause');
    await tapsShield(IG, 'strict');
    expect(front()).toBe('/pause/hard-block');
    await tapsShield(IG, 'scroll', 10);
    expect(front()).toBe('/pause/doomscroll');
    // Never one on top of the other.
    expect(mockPhone.screens).toEqual(['/(tabs)/today', '/pause/doomscroll']);
  });
});

it('shows the pause, also when the history of the shields cannot be written', async () => {
  const warn = jest.spyOn(console, 'warn').mockImplementation(() => undefined);
  mockPhone.historyWorks = false;
  await tapsShield(IG);
  expect(front()).toBe('/pause/pause');
  expect(warn).toHaveBeenCalledTimes(1);
  warn.mockRestore();
});

it('reads the names of the apps again once iOS gives them', () => {
  mockPhone.permission?.();
  expect(mockPhone.namesRead).toBe(1);
});

describe('after the choice', () => {
  it('opens the app and leaves Today behind it', async () => {
    await tapsShield(IG);
    await watcher.leavePause('app');
    expect(mockPhone.shieldsOff).toEqual([IG]);
    expect(mockPhone.screens).toEqual(['/(tabs)/today']);
  });

  it('goes once, however often the button is tapped', async () => {
    mockPhone.linksWork = false;
    await tapsShield(IG);
    mockPhone.moves = [];
    await Promise.all([watcher.leavePause('app'), watcher.leavePause('app'), watcher.leavePause('home')]);
    expect(mockPhone.shieldsOff).toEqual([IG]);
    expect(mockPhone.moves).toEqual(['replace /pause/go-back']);
  });

  it.each([
    ['cannot be opened', IG, false],
    ['has no link', BEREAL, true],
  ])('shows the way back when the app %s, in one single move', async (_, id, linksWork) => {
    mockPhone.linksWork = linksWork;
    await tapsShield(id);
    mockPhone.moves = [];
    await watcher.leavePause('app');
    expect(mockPhone.shieldsOff).toEqual([id]);
    expect(mockPhone.moves).toEqual(['replace /pause/go-back']);
    // Back in ScreenLimit after the app: that screen has done its work.
    await goesAwayAndComesBack();
    expect(mockPhone.screens).toEqual(['/(tabs)/today']);
  });

  it('ends on Today after "Do something else", and the app stays covered', async () => {
    await tapsShield(IG);
    await watcher.leavePause('home');
    expect(mockPhone.screens).toEqual(['/(tabs)/today']);
    expect(mockPhone.shieldsOff).toEqual([]);
  });

  it('takes a pause away that was left without a choice', async () => {
    await tapsShield(IG);
    await goesAwayAndComesBack();
    expect(mockPhone.screens).toEqual(['/(tabs)/today']);
    expect(mockPhone.shieldsOff).toEqual([]);
  });
});

it('goes back to the step someone was at while still setting up', async () => {
  mockPhone.setUp = false;
  mockPhone.screens = ['/onboarding/timers'];
  await tapsShield(IG);
  await watcher.leavePause('home');
  expect(mockPhone.screens).toEqual(['/onboarding/timers']);
});

describe('an app that iOS can no longer cover', () => {
  const lost = () => require('../../store/lostApps').useLostApps.getState().ids; // eslint-disable-line @typescript-eslint/no-require-imports -- the one this watcher filled
  const again = async (ms = 5000) => {
    mockPhone.permission?.();
    await jest.advanceTimersByTimeAsync(ms);
  };
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  it('is mentioned on Today, and no longer once it was chosen again', async () => {
    Object.assign(mockPhone, { chosen: [IG, BEREAL], apps: [{ id: IG, lost: true }, { id: BEREAL, lost: false }] });
    await again();
    expect(lost()).toEqual([IG]);
    mockPhone.apps = [{ id: IG, lost: false }, { id: BEREAL, lost: false }];
    await again();
    expect(lost()).toEqual([]);
  });

  it('is not mentioned while iOS is not done with the yes yet', async () => {
    Object.assign(mockPhone, { chosen: [IG], apps: [{ id: IG, lost: true }] });
    await again(900);
    expect(lost()).toEqual([]);
    mockPhone.apps = [{ id: IG, lost: false }];
    await jest.advanceTimersByTimeAsync(5000);
    expect(lost()).toEqual([]);
  });

  it('is not when it is simply gone from a phone that lists its apps', async () => {
    Object.assign(mockPhone, { chosen: [IG], apps: [{ id: IG, lost: true }], allowed: 'data' });
    await again();
    expect(lost()).toEqual([]);
  });
});
