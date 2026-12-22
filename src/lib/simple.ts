import type { ClosedApps, Closed } from './closed';
import { closedNow } from './closed';
import { isScheduleActive, isSessionActive, nextWindow, type DeepPauseSchedule, type DeepPauseSession } from './deepPause';
import { suggestedTimer, type AppTimers } from './appTimers';

/**
 * Version Eenvoudig of the trial (docs/PROEF.md §3): what its one screen says,
 * worked out from the same settings the engine reads. Pure, so it is tested.
 */

/** What one app gets a day: closed, minutes, or free. */
export type Grant = 'closed' | 'free' | number;
export const GRANTS: readonly Grant[] = ['closed', 5, 10, 15, 20, 30, 40, 45, 60, 75, 90, 120, 'free'];

export function grantOf(pkg: string, timers: AppTimers, closed: readonly string[]): Grant {
  if (closed.includes(pkg)) return 'closed';
  const min = timers[pkg] ?? 0;
  return min > 0 ? min : 'free';
}

/** Where on the slider this is; minutes between two stops (set in the other version) land on the nearest. */
export function grantIndex(grant: Grant): number {
  if (typeof grant !== 'number') return grant === 'closed' ? 0 : GRANTS.length - 1;
  let best = 1;
  GRANTS.forEach((g, i) => {
    if (typeof g === 'number' && Math.abs(g - grant) < Math.abs((GRANTS[best] as number) - grant)) best = i;
  });
  return best;
}

/** The minutes a newly added app starts with, on a stop of the slider. */
export function firstGrant(usualMin: number): number {
  return GRANTS[grantIndex(suggestedTimer(usualMin))] as number;
}

/** "How much time do they get together?": from five minutes each to what it is now, by ten. */
export function togetherStops(apps: number, usualMin: number): number[] {
  const from = Math.max(10, Math.ceil((apps * 5) / 10) * 10);
  const to = Math.max(from + 60, Math.min(480, Math.ceil(usualMin / 10) * 10));
  const out: number[] = [];
  for (let v = from; v <= to; v += 10) out.push(v);
  return out;
}

/**
 * The total spread over the apps by how much each is used, in steps of five
 * minutes, at least five each, adding up to the total exactly.
 */
export function spread(totalMin: number, usual: Record<string, number>, packages: string[]): AppTimers {
  if (packages.length === 0) return {};
  const units = Math.max(packages.length, Math.round(totalMin / 5));
  const weights = packages.map((p) => Math.max(0, usual[p] ?? 0));
  const sum = weights.reduce((a, b) => a + b, 0);
  const free = units - packages.length;
  const exact = weights.map((w) => (sum > 0 ? (free * w) / sum : free / packages.length));
  const given = exact.map(Math.floor);
  let rest = free - given.reduce((a, b) => a + b, 0);
  const byRemainder = exact.map((e, i) => ({ i, r: e - Math.floor(e) })).sort((a, b) => b.r - a.r || a.i - b.i);
  for (const { i } of byRemainder) {
    if (rest <= 0) break;
    given[i] = given[i]! + 1;
    rest--;
  }
  return Object.fromEntries(packages.map((p, i) => [p, (given[i]! + 1) * 5]));
}

/** One row on the screen. */
export type AppNow = {
  packageName: string;
  label: string;
  grant: Grant;
  usedMin: number;
  /** Minutes left today; null without a limit. */
  leftMin: number | null;
  /** 0–1 of its own minutes. */
  leftShare: number;
  /** Closed now, and why. */
  closed: Closed | null;
  /** Without Premium only three apps count; the others rest. */
  resting: boolean;
};

export type RingNow =
  | { kind: 'empty' }
  | { kind: 'left'; minutes: number; share: number }
  | { kind: 'up' }
  | { kind: 'used'; minutes: number }
  /** A Focus or a moment closes every app. `until` null: it follows itself day after day. */
  | { kind: 'locked'; until: number | null; why: 'focus' | 'moment'; label: string; strict: boolean };

export type Block = { kind: 'focus' | 'moment'; label: string; until: number; packages: string[]; strict: boolean };

/** The Focus and the moments that run now, each until it really ends: a block all day long, every day, has no end. */
export function runningBlocks(sessions: DeepPauseSession[], schedules: DeepPauseSchedule[], now: Date): Block[] {
  const out: Block[] = sessions
    .filter((s) => isSessionActive(s, now))
    .map((s) => ({ kind: 'focus', label: s.label, until: s.endsAt, packages: s.packages, strict: s.unbreakable }));
  for (const s of schedules) {
    if (!isScheduleActive(s, now)) continue;
    let end = nextWindow(s, now)?.end.getTime();
    if (end === undefined) continue;
    for (let i = 0; i < 7; i++) {
      const next = nextWindow(s, new Date(end));
      if (!next?.active) break;
      end = i === 6 ? Infinity : next.end.getTime();
    }
    out.push({ kind: 'moment', label: s.label, until: end, packages: s.packages, strict: s.unbreakable });
  }
  return out;
}

export function homeNow(p: {
  apps: { package: string; label: string }[];
  /** The apps that count: with Premium all of them, else three. */
  active: ReadonlySet<string>;
  timers: AppTimers;
  closedApps: ClosedApps;
  used: Record<string, number>;
  blocks: Block[];
  now: Date;
  entitled: boolean;
}): { ring: RingNow; rows: AppNow[] } {
  const rows = p.apps.map(({ package: pkg, label }): AppNow => {
    const grant = grantOf(pkg, p.timers, p.closedApps.closed);
    const usedMin = Math.round(p.used[pkg] ?? 0);
    const leftMin = typeof grant === 'number' ? Math.max(0, grant - usedMin) : null;
    const resting = !p.active.has(pkg);
    const covering = p.blocks.filter((b) => b.packages.includes(pkg)).sort((a, b) => b.until - a.until)[0];
    return {
      packageName: pkg,
      label,
      grant,
      usedMin,
      leftMin,
      leftShare: typeof grant === 'number' && grant > 0 ? (leftMin ?? 0) / grant : 0,
      closed: resting
        ? null
        : closedNow({
            packageName: pkg,
            now: p.now,
            apps: p.closedApps,
            timeUp: leftMin === 0,
            entitled: p.entitled,
            block: covering ? { kind: covering.kind, until: covering.until, label: covering.label } : null,
          }),
      resting,
    };
  });
  return { ring: ringNow(rows, p.blocks), rows };
}

function ringNow(all: AppNow[], blocks: Block[]): RingNow {
  const rows = all.filter((r) => !r.resting);
  if (rows.length === 0) return { kind: 'empty' };

  const covers = (r: AppNow) => blocks.some((b) => b.packages.includes(r.packageName));
  // Apps closed for good are closed anyway; a block that leaves another app open does not close "your apps".
  const open = rows.filter((r) => r.closed?.why !== 'closed');
  if (blocks.length > 0 && open.length > 0 && open.every(covers)) {
    const mine = blocks.filter((b) => open.some((r) => b.packages.includes(r.packageName)));
    const last = mine.reduce((a, b) => (b.until > a.until ? b : a));
    // A Focus the user can stop is named first; it is what the button is about.
    const shown = mine.find((b) => b.kind === 'focus') ?? last;
    return {
      kind: 'locked',
      until: Number.isFinite(last.until) ? last.until : null,
      why: shown.kind,
      label: shown.label,
      strict: shown.strict,
    };
  }

  const limited = rows.filter((r) => typeof r.grant === 'number');
  if (limited.length === 0) return { kind: 'used', minutes: rows.reduce((sum, r) => sum + r.usedMin, 0) };
  const total = limited.reduce((sum, r) => sum + (r.grant as number), 0);
  const minutes = limited.filter((r) => r.closed === null).reduce((sum, r) => sum + (r.leftMin ?? 0), 0);
  return minutes > 0 ? { kind: 'left', minutes, share: minutes / total } : { kind: 'up' };
}

/** "Until tomorrow morning": when the night moment ends, or else 07:00. */
export function morningAfter(schedules: DeepPauseSchedule[], now: Date): Date {
  const night = schedules.find((s) => s.enabled && s.fromHour > s.toHour && s.toHour >= 4 && s.toHour <= 12);
  const hour = night?.toHour ?? 7;
  const at = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, Math.round(hour * 60));
  // Pressed at four in the morning it is this morning; at 6:55 it is not "until 07:00".
  if (at.getTime() - now.getTime() < 60 * 60_000) at.setDate(at.getDate() + 1);
  return at;
}

export type MomentName = 'night' | 'morning' | 'afternoon' | 'evening';

/** A moment is named after its hours, so nobody has to think of a name. */
export function momentName(fromHour: number, toHour: number): MomentName {
  if (fromHour > toHour || fromHour < 5) return 'night';
  if (fromHour < 12) return 'morning';
  return fromHour < 17 ? 'afternoon' : 'evening';
}

/** Half an hour earlier or later; never equal to the other end (that would be no moment at all). */
export function stepHour(hour: number, direction: 1 | -1, other: number): number {
  const step = (h: number) => (h + direction * 0.5 + 24) % 24;
  const next = step(hour);
  return next === other ? step(next) : next;
}

/** An app that comes in joins the moments that were about all apps; one that leaves is taken out of all of them. */
export function momentsWith(schedules: DeepPauseSchedule[], chosenBefore: string[], pkg: string): DeepPauseSchedule[] {
  return schedules
    .filter((s) => !s.packages.includes(pkg) && chosenBefore.every((p) => s.packages.includes(p)))
    .map((s) => ({ ...s, packages: [...s.packages, pkg] }));
}
export function momentsWithout(schedules: DeepPauseSchedule[], pkg: string): DeepPauseSchedule[] {
  return schedules.filter((s) => s.packages.includes(pkg)).map((s) => ({ ...s, packages: s.packages.filter((p) => p !== pkg) }));
}
