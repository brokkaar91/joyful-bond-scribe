import { tr } from '@/i18n';

import { dealDay, isNight, opensAt, type Deal } from './deal';
import { nextWindow } from './deepPause';
import { formatClock, formatDuration, formatMinutes } from './format';
import { quietOf, type Closings, type Plan, type Quiet, type Skips } from './plan';
import type { SkinId } from '@/turtle/skins';

/**
 * What the widget says (docs/TURTLE.md): the turtle with what is left of the day
 * in his shield, the minutes in words, and a bar while everything is closed for a
 * while. Pure, so it is tested without a phone.
 */

/** Kept on the phone, so the widget can draw while Turtle Mode is closed. */
export type WidgetState = {
  /** The day this is about. It starts at 06:00 (./deal). */
  day: string;
  deal: Deal;
  /** The apps of the agreement. */
  apps: string[];
  /** Of today's minutes, all apps together, in ms; null without a maximum. It stands still while they are not in one. */
  left: number | null;
  /** Used up for today: the minutes, or how often. */
  up: boolean;
  plans: Plan[];
  skips: Skips;
  /** Days in a row, and the shell he wears (src/game). */
  streak: number;
  skin: SkinId;
};

export type LeftView = {
  /** 0–1: how full his shield is. */
  share: number;
  /** On guard with his shield, asleep for the night, or inside his shell: nothing left. */
  pose: 'guard' | 'sleep' | 'hidden';
  /** "54 min" "left today", or "Closed" "until 07:00". */
  total: string;
  unit: string;
};

const closingsOf = ({ plans, skips }: WidgetState): Closings => ({ sessions: [], plans, skips });

/** The set time that closes every app now: the first one to end. */
function allClosed(state: WidgetState, now: Date): (Quiet & { plan: Plan }) | null {
  const each = state.apps.map((p) => quietOf(p, closingsOf(state), now));
  if (each.length === 0 || each.some((q) => !q)) return null;
  const first = each.reduce((a, b) => (b!.until < a!.until ? b : a))!;
  return first.plan ? { ...first, plan: first.plan } : null;
}

/** What is left today, or null without an agreement. */
export function leftView(state: WidgetState, now = new Date()): LeftView | null {
  if (state.apps.length === 0) return null;
  const { deal } = state;
  if (isNight(deal, now)) return { share: 1, pose: 'sleep', total: tr('Good night'), unit: tr('open at {time}', { time: formatClock(opensAt(deal, now)) }) };
  // Kept from another day: every minute is back.
  const same = state.day === dealDay(now);
  const minutes = deal.day === null ? null : same ? Math.ceil((state.left ?? 0) / 60_000) : deal.day;
  if ((same && state.up) || minutes === 0) return { share: 0, pose: 'hidden', total: tr('Used up'), unit: tr('more tomorrow') };
  if (minutes === null) return { share: 1, pose: 'guard', total: tr('On guard'), unit: tr('no maximum') };
  return { share: Math.min(1, minutes / Math.max(1, deal.day!)), pose: 'guard', total: formatMinutes(minutes), unit: tr('left today') };
}

/** "Shield up" that runs, in ms. */
export type FocusSpan = { startedAt: number; endsAt: number };

export type Bar = { left: string; until: string; share: number; endsAt: number };

/** The bar while everything is closed for a while: how long it still takes, and until when. Null: the times to tap. */
export function barOf(state: WidgetState | null, span: FocusSpan | null, now: number): Bar | null {
  const quiet = state && allClosed(state, new Date(now));
  const running =
    span && span.endsAt > now
      ? { from: span.startedAt, to: span.endsAt, until: tr('Closed until {time}', { time: formatClock(new Date(span.endsAt)) }) }
      : quiet
        ? { from: nextWindow(quiet.plan, new Date(now))!.start.getTime(), to: quiet.until, until: tr('{plan} until {time}', { plan: quiet.plan.label, time: formatClock(new Date(quiet.until)) }) }
        : null;
  if (!running) return null;
  // Rounded up: "1 min left" until it is really over.
  const minutes = Math.ceil((running.to - now) / 60_000);
  return {
    left: tr('{time} left', { time: minutes < 60 ? tr('{m} min', { m: minutes }) : formatDuration(minutes) }),
    until: running.until,
    share: Math.min(1, (running.to - now) / Math.max(1, running.to - running.from)),
    endsAt: running.to,
  };
}
