import { existsSync, readFileSync, writeFileSync } from 'fs';
import { join } from 'path';

import * as apps from '@/data/apps';
import { IPHONE_APPS, appLink, idForIphone } from '@/data/iphoneApps';

import { appName } from '../appName';
import { DEFAULT_DOOMSCROLL } from '../doomscroll';
import { MAX_SITES, buildPlan, type PlanInput } from '../iphonePlan';
import { DEFAULT_NUDGE_SETTINGS } from '../nudges';
import { shieldHistory } from '../shieldLog';

const INSTA = 'com.instagram.android';
const YOUTUBE = 'com.google.android.youtube';
const REDDIT = 'com.reddit.frontpage';
const UNNAMED = 'ios.0a1b2c3d4e5f';
/** Tuesday 22 December 2026, 12:00 in the Netherlands. */
const NOON = Date.parse('2026-12-22T11:00:00Z');
const MIN = 60_000;

function input(over: Partial<PlanInput> = {}): PlanInput {
  const chosen = [INSTA, YOUTUBE, REDDIT].map((p) => ({ package: p, category: 'scroll' }));
  return {
    now: new Date(NOON),
    apps: chosen,
    paused: new Set([INSTA, YOUTUBE, REDDIT]),
    on: { scroll: true, ai: false, budget: true, doomscroll: true, nudges: true },
    scroll: { ...DEFAULT_DOOMSCROLL, afterMin: 10, nightAfterMin: 10 },
    timers: {},
    budgetMin: 0,
    strictBudgetMin: 0,
    schedules: [],
    sessions: [],
    rules: [],
    grace: {},
    unlocked: {},
    sites: [],
    guard: [],
    nudges: DEFAULT_NUDGE_SETTINGS,
    nameOf: (p) => ({ [INSTA]: 'Instagram', [YOUTUBE]: 'YouTube', [REDDIT]: 'Reddit' })[p] ?? appName(p),
    ...over,
  };
}

const work = { id: 'w', label: 'Work', days: [1, 2, 3, 4, 5], fromHour: 9, toHour: 17, packages: [YOUTUBE, UNNAMED], unbreakable: false, enabled: true };
const focus = { id: 'f', label: 'Focus', startedAt: NOON - 30 * MIN, endsAt: NOON + 60 * MIN, packages: [INSTA], unbreakable: true };

describe('the plan for an iPhone', () => {
  it('writes what the Swift side reads', () => {
    const plan = buildPlan(
      input({
        timers: { [INSTA]: 30, [YOUTUBE]: 0 },
        strictBudgetMin: 30,
        schedules: [work],
        sessions: [focus],
        rules: [
          { id: 'r1', trigger: 'over-budget-1h', packages: [INSTA], firmness: 'cooldown15', enabled: true, effectiveFrom: 0 },
          {
            id: 'r2', trigger: 'always', packages: [REDDIT], firmness: 'cooldown15', enabled: false, effectiveFrom: NOON + 12 * 60 * MIN,
            previous: [{ trigger: 'always', packages: [REDDIT], firmness: 'cooldown15', enabled: true }],
          },
        ],
        grace: { [`block:${YOUTUBE}`]: NOON + 5 * MIN },
        sites: ['reddit.com'],
        guard: ['gambling', 'adult'],
      }),
    );
    // One file for both languages: modules/screentime-native/tests/main.swift reads
    // it too. After a change on purpose: delete it, run this test, run the Swift tests.
    const file = join(__dirname, '../../../modules/screentime-native/tests/plan.json');
    if (!existsSync(file)) writeFileSync(file, `${JSON.stringify(plan, null, 1)}\n`);
    expect(plan).toEqual(JSON.parse(readFileSync(file, 'utf8')));
  });

  it('gives a chosen app a pause without a word about minutes', () => {
    const plan = buildPlan(input());
    expect(plan.apps[0]).toEqual({ id: INSTA, pause: 'scroll', scroll: true });
    expect([plan.words.pauseTitle, plan.words.pauseText, plan.words.pauseButton].join()).not.toMatch(/minute|\d/);
  });

  it('follows the switches', () => {
    const off = buildPlan(input({ on: { scroll: false, ai: false, budget: false, doomscroll: false, nudges: false }, timers: { [INSTA]: 30 } }));
    expect(off.apps.every((a) => !a.pause && !a.scroll)).toBe(true);
    expect(off.limits).toEqual([]);
    expect(off.scroll).toBeUndefined();
    // The Scroll limit also counts without a pause on opening, as on Android.
    expect(buildPlan(input({ on: { ...input().on, scroll: false } })).apps[0]).toEqual({ id: INSTA, scroll: true });
  });

  it('leaves out the free apps that are not paused, but counts them in one total', () => {
    const plan = buildPlan(input({ paused: new Set([INSTA]), budgetMin: 60 }));
    expect(plan.apps).toEqual([{ id: INSTA, pause: 'scroll', scroll: true }, { id: YOUTUBE }, { id: REDDIT }]);
    expect(plan.limits).toEqual([
      { id: 'warn', kind: 'warn', apps: [INSTA, YOUTUBE, REDDIT], minutes: 48, title: '48m of your 1h\u00a00m today.', body: 'Still what you came for? Fine if it is.' },
      { id: 'used', kind: 'used', apps: [INSTA, YOUTUBE, REDDIT], minutes: 60, after: 'warn' },
    ]);
  });

  it('never closes the phone, a bank or signing in', () => {
    const all = [...apps.NEVER_PAUSED_PACKAGES, ...apps.MONEY_AND_LOGIN_PACKAGES];
    const plan = buildPlan(
      input({
        apps: all.map((p) => ({ package: p, category: 'scroll' })),
        paused: new Set(all),
        timers: Object.fromEntries(all.map((p) => [p, 30])),
        sessions: [{ ...focus, packages: all }],
        rules: [{ id: 'r', trigger: 'always', packages: all, firmness: 'cooldown15', enabled: true, effectiveFrom: 0 }],
      }),
    );
    expect([plan.apps, plan.blocks, plan.limits]).toEqual([[], [], []]);
  });

  it('opens a strict block after its wait, an ordinary one for ten minutes', () => {
    const until = NOON + 10 * MIN;
    expect(buildPlan(input({ unlocked: { [INSTA]: until }, grace: { [`block:${INSTA}`]: until - 1 } })).apps[0]).toMatchObject({ openUntil: until, openStrict: true });
    expect(buildPlan(input({ grace: { [`block:${INSTA}`]: until } })).apps[0]).toEqual({ id: INSTA, pause: 'scroll', scroll: true, openUntil: until });
    // Over is over, and the visit outside a block is the iPhone's own business.
    expect(buildPlan(input({ unlocked: { [INSTA]: NOON }, grace: { [INSTA]: until } })).apps[0]).toEqual({ id: INSTA, pause: 'scroll', scroll: true });
  });

  it('closes for real what a rule shares with a block', () => {
    const plan = buildPlan(
      input({ schedules: [work], rules: [{ id: 'r', trigger: 'deep-pause', packages: [YOUTUBE, INSTA], firmness: 'cooldown15', enabled: true, effectiveFrom: 0 }] }),
    );
    expect(plan.blocks.map((b) => [b.id, b.strict ?? false, b.apps])).toEqual([
      ['schedule:w', false, [YOUTUBE, UNNAMED]],
      ['rule:r:schedule:w', true, [YOUTUBE]],
    ]);
    expect(plan.blocks[1]!.when).toEqual({ kind: 'window', days: [1, 2, 3, 4, 5], fromMin: 540, toMin: 1020 });
  });

  it('writes half hours as minutes, and forgets what is over or off', () => {
    const plan = buildPlan(
      input({
        schedules: [{ ...work, fromHour: 22.5, toHour: 7 }, { ...work, id: 'off', enabled: false }],
        sessions: [{ ...focus, endsAt: NOON }],
      }),
    );
    expect(plan.blocks.map((b) => b.when)).toEqual([{ kind: 'window', days: [1, 2, 3, 4, 5], fromMin: 1350, toMin: 420 }]);
  });

  it('puts the user’s own sites before the gambling list', () => {
    const plan = buildPlan(input({ sites: ['reddit.com', 'x.com'], guard: ['gambling'] }));
    expect(plan.sites.slice(0, 2)).toEqual(['reddit.com', 'x.com']);
    expect(plan.sites).toHaveLength(MAX_SITES);
    expect(plan.adultSites).toBeUndefined();
  });

  it('warns only for whoever wants that, and lets sleep as a goal through at night', () => {
    const quiet = { ...DEFAULT_NUDGE_SETTINGS, sleepIsGoal: true, triggers: { session: true, budget80: false } };
    const plan = buildPlan(input({ timers: { [INSTA]: 30 }, nudges: quiet }));
    expect(plan.limits).toEqual([{ id: `used:${INSTA}`, kind: 'used', apps: [INSTA], minutes: 30 }]);
    expect(plan.quiet).toEqual({ from: 0, to: 0, maxPerDay: 3, gapMin: 30 });
    const unnamed = buildPlan(input({ apps: [{ package: UNNAMED, category: 'scroll' }], paused: new Set([UNNAMED]), timers: { [UNNAMED]: 30 } }));
    expect(unnamed.limits[0]!.title).toBe('24m of your 30m on this app today.');
  });
});

describe('the iPhone’s names for apps', () => {
  const ours = new Set<string>([
    ...[apps.SCROLL_PACKAGES, apps.AI_PACKAGES, apps.VIDEO_PACKAGES, apps.MESSAGING_PACKAGES, apps.WORK_PACKAGES, apps.SHOPPING_PACKAGES].flatMap(Object.keys),
    ...apps.BROWSER_PACKAGES,
    ...apps.NEVER_PAUSED_PACKAGES,
    ...apps.MONEY_AND_LOGIN_PACKAGES,
  ]);

  it('all lead to an app ScreenLimit knows', () => {
    expect(IPHONE_APPS.map((a) => a.id).filter((id) => !ours.has(id))).toEqual(['com.getscreenlimit.app']);
  });

  it('never call two apps that can be paused the same', () => {
    const pausable = IPHONE_APPS.filter((a) => !apps.isNeverPaused(a.id) && a.id !== 'com.amazon.mShop.android.shopping').map((a) => a.id);
    expect(new Set(pausable).size).toBe(pausable.length);
  });

  it('cover every bank and sign-in app that is never paused', () => {
    const known = new Set(IPHONE_APPS.map((a) => a.id));
    expect(apps.MONEY_AND_LOGIN_PACKAGES.filter((p) => !known.has(p))).toEqual([]);
  });

  it('translate, and open with a link', () => {
    expect(idForIphone('com.burbn.instagram')).toBe(INSTA);
    expect(idForIphone('com.example.unknown')).toBe('ios.com.example.unknown');
    expect(appLink(INSTA)).toBe('instagram://');
    expect(appLink(UNNAMED)).toBeNull();
    expect(IPHONE_APPS.every((a) => !a.link || /^[a-z0-9+.-]+:\/\/$/.test(a.link))).toBe(true);
  });
});

describe('what happened on the shields', () => {
  it('becomes the history Android keeps', () => {
    expect(shieldHistory({ at: NOON, id: INSTA, what: 'closed' })).toEqual({ kind: 'pause', package: INSTA, at: NOON, outcome: 'let-go' });
    expect(shieldHistory({ at: NOON, id: INSTA, what: 'opened' })).toMatchObject({ outcome: 'opened' });
    expect(shieldHistory({ at: NOON, id: INSTA, what: 'scroll', minutes: 10 })).toEqual({ kind: 'scroll', package: INSTA, at: NOON, minutes: 10 });
    expect(shieldHistory({ at: NOON, id: INSTA, what: 'scroll-stop' })).toEqual({ kind: 'scroll-stop', package: INSTA, at: NOON });
    expect(shieldHistory({ at: NOON, id: `warn:${INSTA}`, what: 'warned' })).toEqual({ kind: 'nudge', key: `budget80:${INSTA}`, at: NOON });
    expect(shieldHistory({ at: NOON, id: 'warn', what: 'warned' })).toMatchObject({ key: 'budget80' });
    expect(shieldHistory({ at: NOON, id: INSTA, what: 'early', minutes: 1 })).toBeNull();
  });
});
