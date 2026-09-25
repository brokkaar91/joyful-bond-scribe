import { miniLabel } from '@/data/goals';
import { tr } from '@/i18n';

import { inTimeWindow } from './day';

/** SPEC.md §5. Nudges are invitations, never reproaches. */
export type NudgeSettings = {
  /** Continuous minutes in chosen apps before the first nudge. */
  firstAfterMin: number;
  /** Hard ceiling per day. */
  maxPerDay: number;
  quietFrom: number;
  quietTo: number;
  /** Sleep as a goal is the one reason to nudge inside quiet hours. */
  sleepIsGoal: boolean;
  triggers: { session: boolean; budget80: boolean };
};

export const DEFAULT_NUDGE_SETTINGS: NudgeSettings = {
  firstAfterMin: 20,
  maxPerDay: 3,
  quietFrom: 23,
  quietTo: 8,
  sleepIsGoal: false,
  triggers: { session: true, budget80: true },
};

export type NudgeTrigger = 'session' | 'budget80';

export type NudgeContext = {
  now: Date;
  /** Unbroken minutes in the user's chosen apps right now. */
  sessionMinutes: number;
  budgetUsedRatio: number;
  sentToday: number;
  /** When the last nudge went out, so we do not stack two in a row. */
  lastSentAt: Date | null;
  settings: NudgeSettings;
};

export type NudgeDecision = { send: false; reason: string } | { send: true; trigger: NudgeTrigger };

/** At least this long between two nudges, whatever the triggers say. */
const MIN_GAP_MIN = 30;

export function shouldNudge(ctx: NudgeContext): NudgeDecision {
  const { settings: s, now } = ctx;

  if (ctx.sentToday >= s.maxPerDay) return { send: false, reason: 'daily-max' };

  // Quiet hours, unless the user said sleep is what they want back.
  if (inTimeWindow(now, s.quietFrom, s.quietTo) && !s.sleepIsGoal) {
    return { send: false, reason: 'quiet-hours' };
  }

  if (ctx.lastSentAt && now.getTime() - ctx.lastSentAt.getTime() < MIN_GAP_MIN * 60_000) {
    return { send: false, reason: 'too-soon' };
  }

  if (s.triggers.session && ctx.sessionMinutes >= s.firstAfterMin) {
    return { send: true, trigger: 'session' };
  }
  if (s.triggers.budget80 && ctx.budgetUsedRatio >= 0.8) {
    return { send: true, trigger: 'budget80' };
  }

  return { send: false, reason: 'no-trigger' };
}

/**
 * N1, the session trigger: when a nudge for an app opened at `openedAt` would
 * go out if the user stays, or null when the rules say no. It is scheduled
 * ahead and cancelled when they leave, so it is judged at the time it fires.
 */
export function planSessionNudge(
  openedAt: Date,
  today: { sentToday: number; lastSentAt: Date | null },
  settings: NudgeSettings,
): Date | null {
  if (!settings.triggers.session) return null;
  const at = new Date(openedAt.getTime() + settings.firstAfterMin * 60_000);
  const sameDay = at.toDateString() === openedAt.toDateString();
  const decision = shouldNudge({
    now: at,
    sessionMinutes: settings.firstAfterMin,
    budgetUsedRatio: 0,
    sentToday: sameDay ? today.sentToday : 0,
    lastSentAt: today.lastSentAt,
    settings: { ...settings, triggers: { session: true, budget80: false } },
  });
  return decision.send ? at : null;
}

/**
 * N1, the budget trigger: once a day, when a chosen app opens with 80 % or
 * more of the daily budget used — but not once it is used up, because then
 * the pause itself gets longer and says so.
 */
export function shouldBudgetNudge(ctx: {
  now: Date;
  usedMin: number;
  budgetMin: number;
  sentToday: number;
  lastSentAt: Date | null;
  budgetNudgeSentToday: boolean;
  settings: NudgeSettings;
}): boolean {
  if (ctx.budgetMin <= 0 || ctx.budgetNudgeSentToday) return false;
  const ratio = ctx.usedMin / ctx.budgetMin;
  if (ratio < 0.8 || ratio >= 1) return false;
  return shouldNudge({
    now: ctx.now,
    sessionMinutes: 0,
    budgetUsedRatio: ratio,
    sentToday: ctx.sentToday,
    lastSentAt: ctx.lastSentAt,
    settings: { ...ctx.settings, triggers: { session: false, budget80: ctx.settings.triggers.budget80 } },
  }).send;
}

/**
 * Build the nudge text from the user's OWN goals and first names (SPEC.md §5),
 * so it reads as a reminder of what they wanted, not as a telling-off.
 */
export function composeNudge(params: {
  appLabel: string;
  sessionMinutes: number;
  miniGoal?: string | null;
  firstName?: string | null;
}): { title: string; body: string } {
  const { appLabel, sessionMinutes, miniGoal, firstName } = params;

  if (firstName) {
    return {
      title: tr('{name} would love to hear from you.', { name: firstName }),
      body: tr('A 30-second voice note beats another hour of {app}.', { app: appLabel }),
    };
  }
  if (miniGoal) {
    return {
      title: tr('{minutes} minutes of scrolling.', { minutes: sessionMinutes }),
      body: tr('Your “{goal}” is still waiting.', { goal: miniLabel(miniGoal) }),
    };
  }
  return {
    title: tr('{minutes} minutes in {app}.', { minutes: sessionMinutes, app: appLabel }),
    body: tr('Worth a stretch and a glass of water?'),
  };
}

/** The two notification actions from the design. */
export const NUDGE_ACTIONS = [
  {
    id: 'break',
    get title() { return tr('Take a break'); },
  },
  {
    id: 'snooze',
    get title() { return tr('5 more min'); },
  },
] as const;
