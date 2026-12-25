import type { WidgetTaskHandlerProps } from 'react-native-android-widget';

import { openDb } from '@/db';
import { getSetting } from '@/db/repositories';
import { FIRST_LANGUAGE } from '@/config/trial';
import { applyLanguage, type LanguageChoice } from '@/i18n/detect';
import { averageDaily } from '@/lib/usage';
import { PauseLoopNative } from '@/native/PauseLoopNative';
import * as systemUsage from '@/services/usage';

import { SCREEN_TIME_WIDGET, renderScreenTimeWidget } from './screenTimeState';
import { MAIN_WIDGET, renderTimeLeftWidget, saveTimeLeft } from './timeLeftState';

/**
 * Runs when Android asks for a widget: placed, resized, due for its half-hourly
 * update, or a minute passed in a Focus (WidgetClock.kt). It can run without
 * the app open, so it sets the language itself first. Taps open screenlimit://
 * links, which the app handles (src/app/focus.tsx).
 */
export async function widgetTaskHandler({ widgetInfo, widgetAction, renderWidget }: WidgetTaskHandlerProps): Promise<void> {
  const { widgetName, width, height } = widgetInfo;
  if (widgetName !== MAIN_WIDGET && widgetName !== SCREEN_TIME_WIDGET) return;
  if (widgetAction !== 'WIDGET_ADDED' && widgetAction !== 'WIDGET_UPDATE' && widgetAction !== 'WIDGET_RESIZED') return;
  try {
    // Without the app open, nobody else has opened the database yet.
    await openDb();
    applyLanguage(await getSetting<LanguageChoice>('language', FIRST_LANGUAGE));
  } catch {
    applyLanguage('system');
  }
  // Fresh numbers from Android's log when it can be read here; otherwise the
  // ones the app stored last time it was open.
  if (widgetName === MAIN_WIDGET) {
    try {
      const [today, [yesterday], { usageStats }] = await Promise.all([systemUsage.today(), systemUsage.completeDays(1), PauseLoopNative.getPermissionStatus()]);
      await saveTimeLeft({ today, yesterday: yesterday ?? null, measured: usageStats });
    } catch {
      // Drawn from what was stored.
    }
    renderWidget(await renderTimeLeftWidget(width, height));
    return;
  }
  let fresh: { week: Awaited<ReturnType<typeof systemUsage.week>>; usual: number } | null = null;
  try {
    const [week, complete] = await Promise.all([systemUsage.week(), systemUsage.completeDays(7)]);
    fresh = { week, usual: averageDaily(complete).minutes };
  } catch {
    fresh = null;
  }
  renderWidget(await renderScreenTimeWidget(width, fresh));
}
