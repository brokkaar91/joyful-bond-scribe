import type { DealMoment, SavedDeal } from '@/lib/deal';
import { momentOf } from '@/services/deal';
import { useApps, type AppRow } from '@/simple/useApps';
import { useDeal } from '@/store/deal';

export type DealRow = AppRow & DealMoment & { saved: SavedDeal };

/** The apps with an agreement and what holds for them now, for Today and the page of one app. */
export function useDeals() {
  const apps = useApps();
  const deals = useDeal();
  const rows: DealRow[] = apps.counting.flatMap((r) => {
    const moment = momentOf(r.pkg, apps.sessions, apps.now, deals);
    const saved = deals.deals[r.pkg];
    return moment && saved ? [{ ...r, ...moment, saved }] : [];
  });
  return { ...apps, deals: rows, resting: apps.rows.filter((r) => !r.paused) };
}
