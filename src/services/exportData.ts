import * as FileSystem from 'expo-file-system';
import * as Sharing from 'expo-sharing';

import { exportAllData } from '@/db';
import { tr } from '@/i18n';
import { dayKey } from '@/lib/day';

/**
 * Settings → Export my data: everything in the database as one JSON file,
 * handed to Android's own share sheet, so the user picks where it goes.
 * Returns false when the file could not be made. The copy sits in the app's
 * cache, which Android clears by itself.
 */
export async function shareMyData(now = new Date()): Promise<boolean> {
  try {
    const data = { app: 'ScreenLimit', exportedAt: now.toISOString(), tables: await exportAllData() };
    const uri = `${FileSystem.cacheDirectory}screenlimit-${dayKey(now)}.json`;
    await FileSystem.writeAsStringAsync(uri, JSON.stringify(data, null, 2));
    if (!(await Sharing.isAvailableAsync())) return false;
    await Sharing.shareAsync(uri, { mimeType: 'application/json', dialogTitle: tr('Export my data') });
    return true;
  } catch {
    return false;
  }
}
