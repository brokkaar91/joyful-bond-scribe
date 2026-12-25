import { atHour } from './day';

/** A stretch in which apps are closed: "Quiet time" from Today or the widget, or "Done for today" (./doneForToday). */
export type DeepPauseSession = {
  id: string;
  label: string;
  startedAt: number;
  endsAt: number;
  packages: string[];
  /** Locked: it cannot be ended early. The emergency button always works. */
  unbreakable: boolean;
};

/** The same every week at set hours (./plan). */
export type DeepPauseSchedule = {
  id: string;
  label: string;
  /** 0 = Sunday, as Date#getDay(). */
  days: number[];
  /** Hours from midnight, in halves: 22.5 is 22:30. */
  fromHour: number;
  toHour: number;
  packages: string[];
  unbreakable: boolean;
  enabled: boolean;
};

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

/** One occurrence of a schedule, as wall-clock start and end. */
export type ScheduleWindow = { start: Date; end: Date; active: boolean };

/**
 * The occurrence of `schedule` that is running now, or else the next one to
 * start, within the coming week. Null when the schedule is off or has no days.
 * A window that wraps past midnight (22–07) belongs to the day it starts on.
 */
export function nextWindow(schedule: DeepPauseSchedule, now: Date): ScheduleWindow | null {
  if (!schedule.enabled || schedule.days.length === 0) return null;
  const wraps = schedule.fromHour >= schedule.toHour;
  // Start from yesterday, so a night window that began yesterday is found.
  for (let offset = -1; offset <= 7; offset++) {
    const day = new Date(now.getFullYear(), now.getMonth(), now.getDate() + offset);
    if (!schedule.days.includes(day.getDay())) continue;
    const start = atHour(day, schedule.fromHour);
    const end = atHour(day, schedule.toHour, wraps ? 1 : 0);
    if (end.getTime() <= now.getTime()) continue;
    return { start, end, active: start.getTime() <= now.getTime() };
  }
  return null;
}
