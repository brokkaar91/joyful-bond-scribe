import { dayKey } from './day';

/**
 * The emergency open (Geoff, 2026-10-03; on every pause since 2026-12-25): for
 * a real need that cannot wait, a ticket, a code, a route someone sent. It
 * opens one app for EMERGENCY_OPEN_MIN minutes, after a hold so it is never a
 * reflex, once a day for all apps together. No agreement, set time or lock
 * goes before it (CLAUDE.md rule 5).
 */
export const EMERGENCY_OPEN_MIN = 10;

/** Whether today's emergency open is still there. A later time (a clock set back) does not count. */
export function emergencyLeft(usedAt: readonly number[], now: Date): boolean {
  return !usedAt.some((at) => at <= now.getTime() && dayKey(new Date(at)) === dayKey(now));
}
