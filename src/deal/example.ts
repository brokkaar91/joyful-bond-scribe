import { create } from 'zustand';

import { addDays, dayKey } from '@/lib/day';
import { NOTHING_YET, dealDay, type DealLog, type DealRecord } from '@/lib/deal';
import type { AgreedApp } from '@/lib/month';
import type { DayUsage } from '@/lib/usage';

/**
 * Only in the test app: five weeks that went by, made up, to see the month and
 * the question of Sunday without waiting for them. Never saved, and gone when
 * the app starts again.
 */
export const useExample = create<{ on: boolean; turn: (on: boolean) => void }>((set) => ({ on: false, turn: (on) => set({ on }) }));

const DAYS = 36;

export function exampleWeeks(apps: AgreedApp[], now: Date, instead: string[]): { apps: AgreedApp[]; log: DealLog; usage: DayUsage[]; sunday: string } {
  const today = new Date(`${dealDay(now)}T12:00:00`);
  const day = (ago: number) => dayKey(addDays(today, -ago));
  const chosen = instead.length > 0 ? instead : ['read', 'walk', 'tea'];
  const log: DealLog = {};
  const usage: DayUsage[] = [];
  for (let ago = DAYS; ago > 0; ago--) {
    const perPackage: Record<string, number> = {};
    log[day(ago)] = Object.fromEntries(
      apps.map(({ pkg, saved }, i): [string, DealRecord] => {
        const agreed = saved.deal.day;
        // About two thirds of it, a little different every day, and once in a while all of it.
        const some = Math.round((agreed ?? 40) * (ago % 6 === 2 ? 1 : 0.55 + ((ago * 7 + i * 5) % 4) * 0.05));
        perPackage[pkg] = ago === 19 ? 240 : some;
        return [pkg, { ...NOTHING_YET, spent: some * 60_000, opens: 4 + ((ago + i) % 5), day: agreed, emergency: i === 0 && (ago === 12 || ago === 25), did: ago % 2 === 0 ? { [chosen[ago % chosen.length]!]: 1 } : {} }];
      }),
    );
    usage.push({ key: day(ago), perPackage, total: 200 });
  }
  return { apps: apps.map((a) => ({ pkg: a.pkg, saved: { deal: a.saved.deal, started: day(DAYS + 1), changedAt: 0 } })), log, usage, sunday: day(0) };
}
