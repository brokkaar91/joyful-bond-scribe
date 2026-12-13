import type { WidgetTaskHandlerProps } from 'react-native-android-widget';

import { getSetting } from '@/db/repositories';
import { applyLanguage, type LanguageChoice } from '@/i18n/detect';

import { FOCUS_WIDGET, renderFocusWidget } from './focusWidgetState';

/**
 * Runs when Android asks for the widget: placed, resized or due for its update.
 * It can run without the app open, so it sets the language itself first. Taps
 * open screenlimit:// links, which the app handles (src/app/focus.tsx).
 */
export async function widgetTaskHandler({ widgetInfo, widgetAction, renderWidget }: WidgetTaskHandlerProps): Promise<void> {
  if (widgetInfo.widgetName !== FOCUS_WIDGET) return;
  if (widgetAction !== 'WIDGET_ADDED' && widgetAction !== 'WIDGET_UPDATE' && widgetAction !== 'WIDGET_RESIZED') return;
  try {
    applyLanguage(await getSetting<LanguageChoice>('language', 'en'));
  } catch {
    applyLanguage('system');
  }
  renderWidget(await renderFocusWidget());
}
