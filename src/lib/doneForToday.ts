import { atHour } from './day';
import type { DeepPauseSession } from './deepPause';

/**
 * "Done for today" (Geoff, 2026-12-24; NL "Vandaag niet meer"): the third
 * button on a pause. One tap, and that app is closed until the next morning.
 * It is a block for one app, so everything a block does holds: it survives a
 * restart, it works while ScreenLimit is closed, and "Open anyway" still gives
 * ten minutes (CLAUDE.md rule 5). Pure, so it is tested.
 */

/** The hour a new day starts for it: not midnight, or a late night would open everything again. */
const NEW_DAY_HOUR = 6;
const PREFIX = 'today-';
/** How long a tap that was a slip of the thumb can be taken back on the pause itself. */
const UNDO_MS = 2 * 60_000;

/** Until 06:00; pressed after midnight, that same morning. */
export function doneUntil(now: Date): Date {
  const today = atHour(now, NEW_DAY_HOUR);
  return today.getTime() > now.getTime() ? today : atHour(now, NEW_DAY_HOUR, 1);
}

export function doneForTodayId(packageName: string): string {
  return `${PREFIX}${packageName}`;
}

export function doneForToday(packageName: string, label: string, now: Date): DeepPauseSession {
  return {
    // One per app: pressed again, it is the same one.
    id: doneForTodayId(packageName),
    label,
    startedAt: now.getTime(),
    endsAt: doneUntil(now).getTime(),
    packages: [packageName],
    unbreakable: false,
  };
}

/** Told apart from a Focus, which closes all your apps for as long as you picked. */
export function isDoneForToday(session: { id: string }): boolean {
  return session.id.startsWith(PREFIX);
}

/** Only right after the tap: later it was a choice, and then the way back is on the Blocks tab. */
export function canUndo(since: number | undefined, now = Date.now()): boolean {
  return since !== undefined && now >= since && now - since < UNDO_MS;
}
