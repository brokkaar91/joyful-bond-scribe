import { categoryFor, isNeverPaused } from '@/data/apps';
import { listApps, upsertApp } from '@/db/repositories';
import { tr } from '@/i18n';
import { isSecret } from '@/lib/appName';
import { PauseLoopNative } from '@/native/PauseLoopNative';
import { ScreenTime } from '@/native/ScreenTimeNative';
import { syncAppTimers } from '@/services/appTimers';
import { syncNativeWatchLists } from '@/services/foregroundWatcher';
import { useAppIcons } from '@/store/icons';
import { usePermissions } from '@/store/permissions';
import { useUsage } from '@/store/usage';

/** Without your minutes iOS does not say which apps you have either: then they are ticked in Apple's own list. */
export function usePicksInAppleList(): boolean {
  const kept = usePermissions((s) => s.checked && !s.usageStats);
  // The minutes, and still no list of apps: Apple's own works all the same.
  const noList = useAppIcons((s) => s.loaded && Object.keys(s.labels).every(isSecret));
  return kept || noList;
}

/** Opens Apple's list and keeps what was ticked. False when nothing changed. */
export async function pickApps(): Promise<boolean> {
  if (!usePermissions.getState().accessibility) {
    await PauseLoopNative.openAccessibilitySettings();
    await usePermissions.getState().refresh();
    const now = usePermissions.getState();
    // With the minutes come the names, and with those our own list.
    if (!now.accessibility || now.usageStats) return false;
  }

  const rows = await listApps();
  const picked = await ScreenTime.pickApps(
    rows.filter((a) => a.selected).map((a) => a.package),
    {
      title: tr('Choose apps'),
      done: tr('Done'),
      cancel: tr('Cancel'),
      footer: tr('Leave out your bank, maps and anything you can’t do without. ScreenLimit skips the ones it recognizes.'),
    },
  );
  if (!picked) return false;

  const chosen = new Set(picked.filter((id) => !isNeverPaused(id)));
  const names = new Map((await ScreenTime.apps()).map((a) => [a.id, a.name]));
  for (const row of rows) {
    if (row.selected !== chosen.has(row.package)) await upsertApp({ ...row, selected: !row.selected });
    chosen.delete(row.package);
  }
  for (const id of chosen) {
    await upsertApp({ package: id, label: names.get(id) ?? '', category: categoryFor(id) === 'ai' ? 'ai' : 'scroll', selected: true });
  }

  useAppIcons.setState({ loaded: false });
  await useAppIcons.getState().load();
  await useUsage.getState().refresh();
  await syncAppTimers({});
  await syncNativeWatchLists();
  return true;
}
