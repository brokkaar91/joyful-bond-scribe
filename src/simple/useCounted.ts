import { useMemo } from 'react';

import { activeApps } from '@/lib/premium';
import { usePremium } from '@/store/premium';
import { useSettings } from '@/store/settings';
import { useUsage } from '@/store/usage';

/** The apps the figures are about: every chosen one with Premium, the free app without (docs/EENVOUDIG.md). */
export function useCounted(): Set<string> {
  const apps = useUsage((s) => s.apps);
  const baseline = useSettings((s) => s.baseline);
  const freeApp = useSettings((s) => s.freeApp);
  const entitled = usePremium((s) => s.entitled);
  return useMemo(() => activeApps(apps, entitled, baseline?.perAppDailyMinutes ?? {}, freeApp), [apps, baseline, freeApp, entitled]);
}
