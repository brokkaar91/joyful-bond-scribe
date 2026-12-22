import { isNeverPaused } from '@/data/apps';
import { tr } from '@/i18n';
import { BUDGET_WARN_RATIO } from '@/config/constants';

import { limitedApps, limitFor, type AppTimers } from './appTimers';
import type { DeepPauseSchedule, DeepPauseSession } from './deepPause';
import type { DoomscrollSettings } from './doomscroll';
import { formatDuration } from './format';
import { pendingVersions, type HardBlockRule, type HardBlockRuleVersion } from './hardBlock';
import { NUDGE_GAP_MIN, type NudgeSettings } from './nudges';
import { CATEGORY_RULES, type SiteCategory } from './siteCategories';

/**
 * What is closed on an iPhone, and when. On Android ScreenLimit decides at the
 * moment an app opens. An iPhone does not tell us that moment: Apple's own
 * shield goes over an app ahead of time and comes off when ScreenLimit says so.
 * So everything is written down beforehand, as a plan the native side can carry
 * out while ScreenLimit is closed.
 *
 * The rules are Android's (src/lib/pauseDecision.ts, blocks, strict rules,
 * limits); this only writes them down. The other half of the contract is
 * modules/screentime-native/ios/Shared/Plan.swift. Times are epoch ms, empty
 * fields are left out.
 */
export type IphonePlan = {
  apps: PlannedApp[];
  blocks: PlannedBlock[];
  limits: PlannedLimit[];
  scroll?: { afterMin: number; nightAfterMin: number; nightFrom: number; nightTo: number; repeatMin: number };
  sites: string[];
  adultSites?: true;
  quiet?: { from: number; to: number; maxPerDay: number; gapMin: number };
  words: Record<string, string>;
};

export type PlannedApp = { id: string; pause?: 'scroll' | 'ai'; scroll?: true; openUntil?: number; openStrict?: true };

export type PlannedBlock = {
  id: string;
  strict?: true;
  /** The line under the title on the shield. */
  text: string;
  apps: string[];
  when: When;
  /** Only holds until then: a strict rule that was made lighter today. */
  before?: number;
};

type When =
  | { kind: 'always' }
  | { kind: 'between'; from: number; until: number }
  | { kind: 'window'; days: number[]; fromMin: number; toMin: number }
  | { kind: 'limit'; limit: string };

export type PlannedLimit = {
  id: string;
  /** Used up; 80 % of the way; the day's total for a strict rule; an hour over that. */
  kind: 'used' | 'warn' | 'mark' | 'over';
  apps: string[];
  minutes: number;
  /** The lower limit over the same apps, which has to come first. */
  after?: string;
  title?: string;
  body?: string;
};

export type PlanInput = {
  now: Date;
  /** The chosen apps. */
  apps: readonly { package: string; category: string }[];
  /** Those that are really paused: three for free, all with Premium (activeApps). */
  paused: ReadonlySet<string>;
  on: { scroll: boolean; ai: boolean; budget: boolean; doomscroll: boolean; nudges: boolean };
  scroll: DoomscrollSettings;
  timers: AppTimers;
  budgetMin: number;
  strictBudgetMin: number;
  schedules: readonly DeepPauseSchedule[];
  sessions: readonly DeepPauseSession[];
  rules: readonly HardBlockRule[];
  /** The windows from src/store/pause.ts: ten minutes inside a block, an early open of a strict one. */
  grace: Readonly<Record<string, number>>;
  unlocked: Readonly<Record<string, number>>;
  sites: readonly string[];
  guard: readonly SiteCategory[];
  nudges: NudgeSettings;
  /** The app's name, or null when the iPhone keeps it to itself. */
  nameOf: (pkg: string) => string | null;
};

/** The most websites an iPhone blocks at once. */
export const MAX_SITES = 50;

const EVERY_DAY = [0, 1, 2, 3, 4, 5, 6];
const minutes = (hour: number) => Math.round(hour * 60);
const allowed = (packages: readonly string[]) => packages.filter((p) => !isNeverPaused(p));

/** The words on Apple's screen. The native side fills in {app}, {time} and {minutes}. */
function shieldWords(): Record<string, string> {
  return {
    thisApp: tr('this app'),
    pauseTitle: tr('A pause before {app}'),
    pauseText: tr('Breathe along for a moment. Then you choose.'),
    pauseLimitText: tr('Your limit for today is used up, so this pause is longer. Then you choose.'),
    pauseButton: tr('Take the pause'),
    closeButton: tr('Do something else'),
    blockTitle: tr('{app} is paused'),
    strictTitle: tr('{label} is closed until {time}.', { label: '{app}' }),
    strictTitleNoEnd: tr('{label} is closed for now.', { label: '{app}' }),
    strictButton: tr('Still need it?'),
    scrollTitle: tr('{minutes} minutes without a break in {app}'),
    scrollText: tr('The longer you keep going, the longer this pause gets.'),
    scrollStop: tr('Stop scrolling'),
    scrollMore: tr('5 more minutes'),
  };
}

/** Schedules and Focus sessions, and what each says on the shield. */
function plannedBlocks(input: PlanInput): PlannedBlock[] {
  const now = input.now.getTime();
  const text = (label: string, strict: boolean) =>
    !strict
      ? tr('{block} runs until {until}. Messages and calls still reach you.', { block: label, until: '{time}' })
      : label && label !== tr('Strict mode')
        ? tr('You set {block} to strict yourself. Calls and messages still work.', { block: label })
        : tr('You switched Strict mode on yourself. Calls and messages still work.');
  const block = (id: string, b: DeepPauseSchedule | DeepPauseSession, when: When): PlannedBlock => ({
    id,
    ...(b.unbreakable ? { strict: true as const } : {}),
    text: text(b.label, b.unbreakable),
    apps: allowed(b.packages),
    when,
  });
  return [
    ...input.sessions
      .filter((s) => s.endsAt > now)
      .map((s) => block(`session:${s.id}`, s, { kind: 'between', from: s.startedAt, until: s.endsAt })),
    ...input.schedules
      .filter((s) => s.enabled && s.days.length > 0)
      .map((s) =>
        block(`schedule:${s.id}`, s, { kind: 'window', days: [...s.days].sort(), fromMin: minutes(s.fromHour), toMin: minutes(s.toHour) }),
      ),
  ].filter((b) => b.apps.length > 0);
}

/** The strict rules, the versions that were made lighter today included: those hold until midnight. */
function ruleBlocks(input: PlanInput, blocks: PlannedBlock[]): PlannedBlock[] {
  const out: PlannedBlock[] = [];
  for (const rule of input.rules) {
    const add = (v: HardBlockRuleVersion, key: string, before?: number) => {
      const apps = allowed(v.packages);
      if (!v.enabled || apps.length === 0) return;
      const base = {
        strict: true as const,
        text: before
          ? tr('You switched this rule off today. That starts at midnight, so a weak moment can’t undo it. Calls and messages still work.')
          : tr('A rule you set yourself. Calls and messages still work.'),
        ...(before ? { before } : {}),
      };
      if (v.trigger === 'always') out.push({ id: key, ...base, apps, when: { kind: 'always' } });
      if (v.trigger === 'after-23') {
        out.push({ id: key, ...base, apps, when: { kind: 'window', days: EVERY_DAY, fromMin: minutes(v.fromHour ?? 23), toMin: minutes(v.toHour ?? 7) } });
      }
      if (v.trigger === 'over-budget-1h' && input.strictBudgetMin > 0) {
        out.push({ id: key, ...base, apps, when: { kind: 'limit', limit: 'over' } });
      }
      if (v.trigger === 'deep-pause') {
        // Whatever a block closes, this rule closes for real.
        for (const b of blocks) {
          const both = apps.filter((p) => b.apps.includes(p));
          if (both.length > 0) out.push({ id: `${key}:${b.id}`, ...base, apps: both, when: b.when });
        }
      }
    };
    add(rule, `rule:${rule.id}`);
    pendingVersions(rule, input.now).forEach((v, i) => add(v, `rule:${rule.id}:${i}`, rule.effectiveFrom));
  }
  return out;
}

/** The minutes that count: each app its own, or one total from before those existed. */
function plannedLimits(input: PlanInput, pausedOn: ReadonlySet<string>, over: boolean): PlannedLimit[] {
  const out: PlannedLimit[] = [];
  const counted = allowed([...limitedApps(input.apps.map((a) => a.package), input.timers)]);
  const tell = input.on.nudges && input.nudges.triggers.budget80;

  const add = (suffix: string, apps: string[], min: number, longer: boolean, app: string | null) => {
    const warnAt = Math.ceil(min * BUDGET_WARN_RATIO);
    const warns = tell && warnAt < min;
    if (warns) {
      const used = { used: formatDuration(warnAt), budget: formatDuration(min) };
      out.push({
        id: `warn${suffix}`,
        kind: 'warn',
        apps,
        minutes: warnAt,
        title: app === null ? tr('{used} of your {budget} today.', used) : tr('{used} of your {budget} on {app} today.', { ...used, app }),
        body: tr('Still what you came for? Fine if it is.'),
      });
    }
    if (longer) out.push({ id: `used${suffix}`, kind: 'used', apps, minutes: min, ...(warns ? { after: `warn${suffix}` } : {}) });
  };

  if (input.on.budget) {
    const total = limitFor('', input.timers, input.budgetMin);
    if (total) add('', counted, total.min, pausedOn.size > 0, null);
    for (const pkg of input.paused) {
      const own = isNeverPaused(pkg) ? 0 : (input.timers[pkg] ?? 0);
      if (own > 0) add(`:${pkg}`, [pkg], own, pausedOn.has(pkg), input.nameOf(pkg) ?? tr('this app'));
    }
  }
  if (over) {
    out.push({ id: 'mark', kind: 'mark', apps: counted, minutes: input.strictBudgetMin });
    out.push({ id: 'over', kind: 'over', apps: counted, minutes: input.strictBudgetMin + 60, after: 'mark' });
  }
  return out.filter((l) => l.apps.length > 0);
}

export function buildPlan(input: PlanInput): IphonePlan {
  const now = input.now.getTime();
  const category = new Map(input.apps.map((a) => [a.package, a.category]));
  const paused = allowed([...input.paused]);
  const kind = (pkg: string) => (category.get(pkg) === 'ai' ? 'ai' : 'scroll');
  const pausedOn = new Set(paused.filter((p) => input.on[kind(p)]));

  const own = plannedBlocks(input);
  const blocks = [...own, ...ruleBlocks(input, own)];
  const limits = plannedLimits(input, pausedOn, blocks.some((b) => b.when.kind === 'limit'));

  // The apps with a pause first: an iPhone covers 50 at most.
  const ids = new Set([...paused, ...blocks.flatMap((b) => b.apps), ...limits.flatMap((l) => l.apps)]);
  const apps = [...ids].map((id): PlannedApp => {
    const early = input.unlocked[id] ?? 0;
    const inBlock = input.grace[`block:${id}`] ?? 0;
    return {
      id,
      ...(pausedOn.has(id) ? { pause: kind(id) } : {}),
      ...(input.on.doomscroll && input.paused.has(id) && kind(id) === 'scroll' ? { scroll: true as const } : {}),
      ...(early > now ? { openUntil: early, openStrict: true as const } : inBlock > now ? { openUntil: inBlock } : {}),
    };
  });

  const gambling = input.guard.includes('gambling') ? CATEGORY_RULES.gambling.domains : [];
  const { afterMin, nightAfterMin, nightFrom, nightTo, repeatMin } = input.scroll;
  const n = input.nudges;
  return {
    apps,
    blocks,
    limits,
    ...(input.on.doomscroll ? { scroll: { afterMin, nightAfterMin, nightFrom, nightTo, repeatMin } } : {}),
    sites: [...new Set([...input.sites, ...gambling])].slice(0, MAX_SITES),
    ...(input.guard.includes('adult') ? { adultSites: true as const } : {}),
    quiet: {
      from: n.sleepIsGoal ? 0 : Math.round(n.quietFrom),
      to: n.sleepIsGoal ? 0 : Math.round(n.quietTo),
      maxPerDay: n.maxPerDay,
      gapMin: NUDGE_GAP_MIN,
    },
    words: shieldWords(),
  };
}
