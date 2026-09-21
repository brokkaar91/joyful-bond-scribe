import { inTimeWindow } from './day';

/** SPEC.md §6 F3. Calls and messages always keep working. */
export type DeepPauseSession = {
  id: string;
  label: string;
  startedAt: number;
  endsAt: number;
  packages: string[];
  /** Unbreakable sessions show the hard block (P6) instead of a pause. */
  unbreakable: boolean;
};

export type DeepPauseSchedule = {
  id: string;
  label: string;
  /** 0 = Sunday, as Date#getDay(). */
  days: number[];
  fromHour: number;
  toHour: number;
  packages: string[];
  unbreakable: boolean;
  enabled: boolean;
};

export const DEEP_PAUSE_DURATIONS_MIN = [25, 50, 90];

export function startSession(params: {
  label: string;
  minutes: number;
  packages: string[];
  unbreakable: boolean;
  now: Date;
}): DeepPauseSession {
  return {
    id: `dp-${params.now.getTime()}`,
    label: params.label,
    startedAt: params.now.getTime(),
    endsAt: params.now.getTime() + params.minutes * 60_000,
    packages: params.packages,
    unbreakable: params.unbreakable,
  };
}

export function isSessionActive(session: DeepPauseSession | null, now: Date): boolean {
  return !!session && now.getTime() >= session.startedAt && now.getTime() < session.endsAt;
}

export function isScheduleActive(schedule: DeepPauseSchedule, now: Date): boolean {
  if (!schedule.enabled) return false;
  // A window that wraps past midnight (23:00–07:00) belongs to the day it
  // started on, so check the previous day too.
  const today = now.getDay();
  const wraps = schedule.fromHour > schedule.toHour;
  const startedYesterday = wraps && now.getHours() < schedule.toHour;
  const day = startedYesterday ? (today + 6) % 7 : today;
  if (!schedule.days.includes(day)) return false;
  return inTimeWindow(now, schedule.fromHour, schedule.toHour);
}

/** Which apps are covered right now, from the running session and schedules. */
export function activePackages(
  session: DeepPauseSession | null,
  schedules: DeepPauseSchedule[],
  now: Date,
): { packages: Set<string>; unbreakable: boolean } {
  const packages = new Set<string>();
  let unbreakable = false;

  if (isSessionActive(session, now) && session) {
    session.packages.forEach((p) => packages.add(p));
    unbreakable = unbreakable || session.unbreakable;
  }
  for (const s of schedules) {
    if (isScheduleActive(s, now)) {
      s.packages.forEach((p) => packages.add(p));
      unbreakable = unbreakable || s.unbreakable;
    }
  }
  return { packages, unbreakable };
}

export function remainingMs(session: DeepPauseSession, now: Date): number {
  return Math.max(0, session.endsAt - now.getTime());
}
