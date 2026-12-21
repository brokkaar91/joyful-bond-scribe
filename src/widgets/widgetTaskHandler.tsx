import type { WidgetTaskHandlerProps } from 'react-native-android-widget';

import { openDb } from '@/db';
import { getSetting } from '@/db/repositories';
import { FIRST_LANGUAGE } from '@/config/trial';
import { applyLanguage, type LanguageChoice } from '@/i18n/detect';

import { averageDaily } from '@/lib/usage';
import * as systemUsage from '@/services/usage';

import { FOCUS_WIDGET, renderFocusWidget } from './focusWidgetState';
import { SCREEN_TIME_WIDGET, renderScreenTimeWidget } from './screenTimeState';

/**
 * Runs when Android asks for a widget (Focus or screen time): placed, resized or due for its update.
 * It can run without the app open, so it sets the language itself first. Taps
 * open screenlimit:// links, which the app handles (src/app/focus.tsx).
 */
export async function widgetTaskHandler({ widgetInfo, widgetAction, renderWidget }: WidgetTaskHandlerProps): Promise<void> {
  if (widgetInfo.widgetName !== FOCUS_WIDGET && widgetInfo.widgetName !== SCREEN_TIME_WIDGET) return;
  if (widgetAction !== 'WIDGET_ADDED' && widgetAction !== 'WIDGET_UPDATE' && widgetAction !== 'WIDGET_RESIZED') return;
  try {
    // Without the app open, nobody else has opened the database yet.
    await openDb();
    applyLanguage(await getSetting<LanguageChoice>('language', FIRST_LANGUAGE));
  } catch {
    applyLanguage('system');
  }
  if (widgetInfo.widgetName === FOCUS_WIDGET) {
    renderWidget(await renderFocusWidget());
    return;
  }
  // Fresh numbers from Android's log when it can be read here; otherwise the
  // ones the app stored last time it was open.
  let fresh: { week: Awaited<ReturnType<typeof systemUsage.week>>; usual: number } | null = null;
  try {
    const [week, complete] = await Promise.all([systemUsage.week(), systemUsage.completeDays(7)]);
    fresh = { week, usual: averageDaily(complete).minutes };
  } catch {
    fresh = null;
  }
  renderWidget(await renderScreenTimeWidget(widgetInfo.width, fresh));
}
