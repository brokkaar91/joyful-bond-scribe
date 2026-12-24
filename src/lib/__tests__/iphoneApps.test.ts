/** The list of apps on an iPhone in the EU (native/PauseLoopNative.ios.ts), as the simulator gave it on 2026-12-24. */
import * as apps from '../../data/apps';
import { IPHONE_APPS, canBeOpened, idForIphone, mayPull, nameOnIphone } from '../../data/iphoneApps';
import { toRanked } from '../appGroups';
import { appName, isUnnamed } from '../appName';
import { answersTo, preselect, splitTop } from '../appRanking';

const SIMULATOR = `com.burbn.instagram com.apple.reminders com.apple.mobilesafari com.apple.DocumentsApp com.apple.Fitness com.apple.Bridge
  com.apple.Posters.UnityPosterApp com.apple.PridePoster com.apple.EmojiPoster com.apple.Passwords com.apple.PreviewShell com.getscreenlimit.app
  com.apple.Posters.KaleidoscopePosterApp com.apple.news com.apple.shortcuts com.apple.MobileSMS com.apple.Posters.WeatherPosterApp com.apple.Maps
  com.apple.Health com.apple.MobileAddressBook com.apple.Passbook com.apple.mobilecal com.apple.Preview com.apple.GradientPoster
  com.apple.Preferences com.apple.mobileslideshow com.king.candycrushsaga`.split(/\s+/);

const mockPhone = {
  permission: 'data',
  list: (async () => []) as () => Promise<{ id: string; name: string | null }[]>,
  before: [] as { id: string; name: string | null }[],
};
jest.mock('react-native', () => ({ Linking: {} }));
jest.mock('expo-notifications', () => ({}));
jest.mock('../../native/ScreenTimeNative', () => ({
  ScreenTime: { permission: () => mockPhone.permission, installedApps: () => mockPhone.list(), apps: async () => mockPhone.before },
}));

// eslint-disable-next-line @typescript-eslint/no-require-imports -- a type import would pull the iPhone's file into Android's type check
const { getInstalledApps } = require('../../native/PauseLoopNative.ios').PauseLoopNative as {
  getInstalledApps(): Promise<{ packageName: string; label: string; category?: number }[]>;
};
const phoneApp = (bundleId: string) => ({ id: idForIphone(bundleId), name: nameOnIphone(idForIphone(bundleId)) });
/** As the screens do: without what is never paused. */
const offered = async () => (await getInstalledApps()).filter((a) => !apps.isNeverPaused(a.packageName) && a.packageName !== 'com.getscreenlimit.app');

beforeEach(() => Object.assign(mockPhone, { permission: 'data', list: async () => SIMULATOR.map(phoneApp), before: [] }));

describe('the list of apps', () => {
  it('has the apps someone can open, not the wallpapers and not ScreenLimit', async () => {
    expect((await offered()).map((a) => a.packageName)).toEqual([
      'com.instagram.android',
      'ios.com.apple.reminders',
      'ios.com.apple.mobilesafari',
      'ios.com.apple.DocumentsApp',
      'ios.com.apple.Fitness',
      'ios.com.apple.Bridge',
      'ios.com.apple.news',
      'ios.com.apple.shortcuts',
      'ios.com.apple.Health',
      'ios.com.apple.MobileAddressBook',
      'ios.com.apple.mobilecal',
      'ios.com.apple.Preview',
      'ios.com.apple.mobileslideshow',
      'ios.com.king.candycrushsaga',
    ]);
  });

  it('puts what takes the most time on top, tools aside, and only suggests what it knows by name', async () => {
    const list = await offered();
    const minutes = { 'ios.com.king.candycrushsaga': 90, 'ios.com.apple.mobileslideshow': 60, 'com.instagram.android': 40, 'ios.com.apple.mobilesafari': 20 };
    const ranked = toRanked(list, minutes, Object.fromEntries(list.map((a) => [a.packageName, a.category ?? -1])));
    expect(splitTop(ranked, new Set()).top.map((a) => a.packageName)).toEqual([
      'ios.com.king.candycrushsaga',
      'com.instagram.android',
      'ios.com.apple.mobilesafari',
    ]);
    expect([...preselect(ranked.filter((a) => a.label))]).toEqual(['com.instagram.android', 'ios.com.apple.mobilesafari']);
  });

  it('is found by name, or by what the id gives away', async () => {
    const ranked = toRanked(await offered(), {});
    const found = (q: string) => ranked.filter((a) => answersTo(a, q)).map((a) => a.packageName);
    expect(found('insta')).toEqual(['com.instagram.android']);
    expect(found('Safari ')).toEqual(['ios.com.apple.mobilesafari']);
    expect(found('Candy Crush')).toEqual(['ios.com.king.candycrushsaga']);
    expect(found('zzz')).toEqual([]);
  });

  it.each([
    ['refuses', () => Promise.reject(new Error('UsageTrackingErrorDomain 2'))],
    ['has none', async () => []],
  ])('is asked for again when Apple %s: iOS is not done with the yes yet', async (_, list) => {
    jest.useFakeTimers();
    let asked = 0;
    Object.assign(mockPhone, { list: () => (++asked < 4 ? list() : Promise.resolve([phoneApp('com.burbn.instagram')])) });
    const answer = getInstalledApps();
    await jest.advanceTimersByTimeAsync(1500);
    jest.useRealTimers();
    expect((await answer).map((a) => a.label)).toEqual(['Instagram']);
    expect(asked).toBe(4);
  });

  it.each([
    ['refuses', () => Promise.reject(new Error('no'))],
    ['has none', async () => []],
    ['says nothing', () => new Promise<never>(() => undefined)],
  ])('is the one of before when Apple %s', async (_, list) => {
    jest.useFakeTimers();
    Object.assign(mockPhone, { list, before: [phoneApp('com.burbn.instagram')] });
    const answer = getInstalledApps();
    await jest.advanceTimersByTimeAsync(5500);
    jest.useRealTimers();
    expect((await answer).map((a) => a.label)).toEqual(['Instagram']);
  });
});

describe('names', () => {
  it('are known for every app in our table that can be paused', () => {
    expect(IPHONE_APPS.filter((a) => !apps.isNeverPaused(a.id) && a.id !== 'com.getscreenlimit.app' && !nameOnIphone(a.id))).toEqual([]);
    expect(nameOnIphone(idForIphone('com.netflix.Netflix'))).toBe('Netflix');
  });

  it('are left to iOS for the rest: “this app” in our texts', () => {
    const game = idForIphone('com.king.candycrushsaga');
    expect(isUnnamed(game)).toBe(true);
    expect(appName(game, '')).toBe('this app');
    expect(appName(idForIphone('com.apple.mobilesafari'), 'Safari')).toBe('Safari');
  });
});

it('keeps an id that is ours already, and knows tools from the rest', () => {
  expect(idForIphone('ios.0123456789ab')).toBe('ios.0123456789ab');
  expect(idForIphone('com.getscreenlimit.app')).toBe('com.getscreenlimit.app');
  expect(apps.isNeverPaused(idForIphone('com.apple.Passwords'))).toBe(true);
  expect(canBeOpened(idForIphone('com.apple.PridePoster'))).toBe(false);
  expect(canBeOpened('com.instagram.android')).toBe(true);
  expect([idForIphone('com.apple.mobilecal'), 'com.instagram.android'].some(mayPull)).toBe(false);
});
