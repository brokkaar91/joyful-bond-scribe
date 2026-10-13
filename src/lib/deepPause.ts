import { tr } from '@/i18n';

import { inTimeWindow } from './day';
import { weekdayShort } from './format';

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

/**
 * A strict block inside its window cannot be switched off, changed or deleted
 * until it ends; that is what the user asked for. Opening an app after the
 * wait on the block screen (the cooldown) still works.
 */
export function isScheduleLocked(schedule: DeepPauseSchedule, now: Date): boolean {
  return schedule.unbreakable && isScheduleActive(schedule, now);
}

/** Which apps are covered right now, from the running session and schedules. */
export function activePackages(
  sessions: DeepPauseSession | DeepPauseSession[] | null,
  schedules: DeepPauseSchedule[],
  now: Date,
): { packages: Set<string>; unbreakable: boolean } {
  const packages = new Set<string>();
  let unbreakable = false;

  // Sessions can overlap (a strict block started during a Focus); every one
  // that is running counts, not just the one that ends last.
  const list = Array.isArray(sessions) ? sessions : sessions ? [sessions] : [];
  for (const session of list) {
    if (!isSessionActive(session, now)) continue;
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
    const start = new Date(day.getFullYear(), day.getMonth(), day.getDate(), schedule.fromHour, 0, 0, 0);
    const end = new Date(
      day.getFullYear(),
      day.getMonth(),
      day.getDate() + (wraps ? 1 : 0),
      schedule.toHour,
      0,
      0,
      0,
    );
    if (end.getTime() <= now.getTime()) continue;
    return { start, end, active: start.getTime() <= now.getTime() };
  }
  return null;
}

function clock(d: Date): string {
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

/** "On now · until 07:00", "Starts in 1 h 10 min", "Tomorrow 09:00 – 17:00". */
export function describeWindow(win: ScheduleWindow | null, now: Date): string {
  if (!win) return tr('Off');
  if (win.active) return tr('On now · until {time}', { time: clock(win.end) });
  const minutes = Math.round((win.start.getTime() - now.getTime()) / 60_000);
  if (minutes < 180) {
    const h = Math.floor(minutes / 60);
    const m = minutes % 60;
    const inText =
      h === 0 ? tr('{m} min', { m }) : m === 0 ? tr('{n} h', { n: h }) : tr('{h} h {m} min', { h, m });
    return tr('Starts in {wait} · {time}', { wait: inText, time: clock(win.start) });
  }
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const startDay = new Date(win.start.getFullYear(), win.start.getMonth(), win.start.getDate());
  const days = Math.round((startDay.getTime() - today.getTime()) / 86_400_000);
  const when = days === 0 ? tr('Today') : days === 1 ? tr('Tomorrow') : weekdayShort(win.start.getDay());
  return `${when} ${clock(win.start)} – ${clock(win.end)}`;
}

/**
 * The parts of `date` each enabled schedule covers, as hours from midnight
 * (0–24), for the day bar on the Blocks tab. A night window shows as its
 * evening part on the day it starts and its morning part on the next day.
 */
export function daySegments(
  schedules: DeepPauseSchedule[],
  date: Date,
): { id: string; from: number; to: number }[] {
  const today = date.getDay();
  const yesterday = (today + 6) % 7;
  const out: { id: string; from: number; to: number }[] = [];
  for (const s of schedules) {
    if (!s.enabled) continue;
    const wraps = s.fromHour >= s.toHour;
    if (!wraps) {
      if (s.days.includes(today)) out.push({ id: s.id, from: s.fromHour, to: s.toHour });
      continue;
    }
    if (s.days.includes(yesterday) && s.toHour > 0) out.push({ id: s.id, from: 0, to: s.toHour });
    if (s.days.includes(today)) out.push({ id: s.id, from: s.fromHour, to: 24 });
  }
  return out;
}

/**
 * Hours of the day that at least one segment covers, overlaps counted once
 * (the ring on the Blocks tab: "13 of 24 hours").
 */
export function coveredHours(segments: { from: number; to: number }[]): number {
  const sorted = [...segments].filter((s) => s.to > s.from).sort((a, b) => a.from - b.from);
  let total = 0;
  let end = 0;
  for (const s of sorted) {
    const from = Math.max(s.from, end);
    if (s.to > from) {
      total += s.to - from;
      end = s.to;
    }
  }
  return Math.min(24, total);
}

export type TemplateKey = 'school' | 'focus' | 'study' | 'sleep' | 'morning' | 'dinner' | 'sunday';

export type BlockTemplate = Pick<DeepPauseSchedule, 'label' | 'days' | 'fromHour' | 'toHour'> & {
  /** One line on what it is for. */
  description: string;
  icon: 'book' | 'cal' | 'moon' | 'wave' | 'eye' | 'check' | 'bulb';
  /**
   * The app groups it blocks on top of the chosen apps, like AppBlock's
   * "block all distracting apps" (src/lib/appGroups.ts).
   */
  groups: ('social' | 'video' | 'games' | 'shopping' | 'news')[];
};

const WEEKDAYS = [1, 2, 3, 4, 5];
const EVERY_DAY = [0, 1, 2, 3, 4, 5, 6];

/** Ready-made blocks, shown as cards on the Blocks tab ("Start from a template"). */
export const SCHEDULE_TEMPLATES: Record<TemplateKey, BlockTemplate> = {
  school: {
    get label() { return tr('Back to school'); },
    get description() { return tr('Lessons without scrolling.'); },
    icon: 'book',
    days: WEEKDAYS,
    fromHour: 8,
    toHour: 16,
    groups: ['social', 'video', 'games'],
  },
  focus: {
    get label() { return tr('Deep work'); },
    get description() { return tr('Work hours for work.'); },
    icon: 'cal',
    days: WEEKDAYS,
    fromHour: 9,
    toHour: 17,
    groups: ['social', 'video', 'games', 'shopping'],
  },
  study: {
    get label() { return tr('Study'); },
    get description() { return tr('A morning to study, phone quiet.'); },
    icon: 'bulb',
    days: WEEKDAYS,
    fromHour: 9,
    toHour: 12,
    groups: ['social', 'video', 'games'],
  },
  sleep: {
    get label() { return tr('Bedtime'); },
    get description() { return tr('Wind down; no feeds in bed.'); },
    icon: 'moon',
    days: EVERY_DAY,
    fromHour: 23,
    toHour: 7,
    groups: ['social', 'video', 'games'],
  },
  morning: {
    get label() { return tr('Slow morning'); },
    get description() { return tr('Wake up before you scroll.'); },
    icon: 'eye',
    days: EVERY_DAY,
    fromHour: 7,
    toHour: 9,
    groups: ['social', 'video', 'news'],
  },
  dinner: {
    get label() { return tr('Dinner time'); },
    get description() { return tr('Eat together, phones down.'); },
    icon: 'check',
    days: EVERY_DAY,
    fromHour: 18,
    toHour: 20,
    groups: ['social', 'video', 'games'],
  },
  sunday: {
    get label() { return tr('Offline Sunday'); },
    get description() { return tr('One day a week for yourself.'); },
    icon: 'wave',
    days: [0],
    fromHour: 10,
    toHour: 18,
    groups: ['social', 'video', 'games', 'shopping', 'news'],
  },
};

export const TEMPLATE_ORDER: TemplateKey[] = ['school', 'focus', 'sleep', 'morning', 'dinner', 'study', 'sunday'];

/** "Weekdays", "Every day", "Weekends", "Sundays", or the days themselves. */
export function daysLabel(days: number[]): string {
  const set = [...new Set(days)].sort((a, b) => a - b);
  const key = set.join(',');
  if (key === '0,1,2,3,4,5,6') return tr('Every day');
  if (key === '1,2,3,4,5') return tr('Weekdays');
  if (key === '0,6') return tr('Weekends');
  if (set.length === 1) return weekdayShort(set[0]!);
  // Monday first, as the app's week starts on Monday.
  return [...set.filter((d) => d !== 0), ...(set.includes(0) ? [0] : [])].map(weekdayShort).join(' ');
}

/** Why a block cannot be saved yet, in the words the editor shows; null when fine. */
export function scheduleProblem(s: Pick<DeepPauseSchedule, 'label' | 'days' | 'fromHour' | 'toHour' | 'packages'>): string | null {
  if (s.label.trim().length === 0) return tr('Give it a name');
  if (s.days.length === 0) return tr('Pick at least one day');
  if (s.fromHour === s.toHour) return tr('Start and end are the same time');
  if (s.packages.length === 0) return tr('Pick at least one app');
  return null;
}

/** Length of a window in hours, counting a night window across midnight. */
export function windowHours(fromHour: number, toHour: number): number {
  return (toHour - fromHour + 24) % 24 || 24;
}
