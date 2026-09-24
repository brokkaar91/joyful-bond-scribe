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
