import { tr, trCount } from '@/i18n';

import { formatDay, weekdayName } from './format';
import type { Entitlement } from './premium';

/**
 * The free trial: the first month of the yearly plan (Geoff, 2026-12-22). How
 * long it really is comes from Google Play, so every text that names a length
 * asks here.
 */

const DAY_MS = 24 * 60 * 60 * 1000;
/** The reminder comes this long before the trial turns into a payment. */
export const TRIAL_REMINDER_MS = 2 * DAY_MS;

/** Google Play can call a month 30 days, 4 weeks or 1 month. */
export function isMonth(days: number): boolean {
  return days >= 28 && days <= 31;
}

/** On the plan: "1 MONTH FREE", or the days when Google Play offers another length. */
export function trialBadge(days: number): string {
  return isMonth(days) ? tr('1 MONTH FREE') : trCount(days, '{n} DAY FREE', '{n} DAYS FREE');
}

/** The button that starts it. */
export function trialButton(days: number): string {
  return isMonth(days) ? tr('Start my free month') : tr('Start my free trial');
}

/** Above the paywall. */
export function trialLabel(days: number): string {
  return isMonth(days) ? tr('Your free month') : tr('Your free trial');
}

/**
 * Right after buying, back where someone was: what is open now, and during a
 * trial until when that is free. One plain message, no tour. `ask` is true when
 * the reminder before the first payment could not arrive, because notifications
 * are off: then the message asks for them, so nobody is surprised by a charge.
 */
export function welcomeToPremium(e: Entitlement, now: number, canNotify: boolean): { title: string; body: string; ask: boolean } {
  if (e.kind === 'trial' && e.expiresAt !== null) {
    const date = formatDay(e.expiresAt);
    return {
      title: isMonth(Math.round((e.expiresAt - now) / DAY_MS)) ? tr('Your free month has started') : tr('Your free trial has started'),
      body: canNotify
        ? tr('Everything is open, and free until {date}. We remind you two days before.', { date })
        : tr('Everything is open, and free until {date}. Allow notifications, and we remind you two days before.', { date }),
      ask: !canNotify,
    };
  }
  return {
    title: tr('Premium is on'),
    body: tr('Every app, Strict mode, your own sites and your full week are open now. Thank you for supporting ScreenLimit.'),
    ask: false,
  };
}

/** Never at night: a reminder due after nine in the evening or before nine in the morning comes at eight the evening before. */
function byDay(ms: number): number {
  const d = new Date(ms);
  const h = d.getHours();
  if (h >= 9 && h < 21) return ms;
  if (h < 9) d.setDate(d.getDate() - 1);
  d.setHours(20, 0, 0, 0);
  return d.getTime();
}

/**
 * The one reminder before a trial turns into a payment, with the price and the
 * day in plain words: nobody should be surprised by a charge. None when there
 * is no trial, when it was canceled, or when its moment has passed.
 */
export function trialReminder(e: Entitlement, price: string, now: number): { at: number; title: string; body: string } | null {
  if (!e.active || e.kind !== 'trial' || !e.willRenew || e.expiresAt === null) return null;
  const at = byDay(e.expiresAt - TRIAL_REMINDER_MS);
  if (at <= now) return null;
  return {
    at,
    title: tr('Your free trial ends in 2 days'),
    body: tr('On {day} Premium continues at {price} a year. Don’t want that? Cancel in Google Play before then and you pay nothing.', {
      day: weekdayName(new Date(e.expiresAt).getDay()),
      price,
    }),
  };
}

/**
 * The Premium diamond on Today always speaks for Premium (Geoff, 2026-10-12):
 * on the free version it invites to try, during the trial it says until when
 * that is free, and once paid it opens the subscription. The free month is for
 * new customers, so whoever had Premium before is not promised it again.
 */
export type DiamondState = { kind: 'try'; free: boolean } | { kind: 'trial'; until: number } | { kind: 'premium' };

export function diamondState(entitled: boolean, e: Entitlement, hadPremium: boolean): DiamondState {
  if (!entitled) return { kind: 'try', free: !hadPremium };
  if (e.active && e.kind === 'trial' && e.expiresAt !== null) return { kind: 'trial', until: e.expiresAt };
  return { kind: 'premium' };
}
