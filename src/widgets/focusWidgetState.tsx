import React from 'react';
import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { requestWidgetUpdate } from 'react-native-android-widget';

import { tr } from '@/i18n';
import { formatClock } from '@/lib/format';

import { FocusWidget, type FocusWidgetText } from './FocusWidget';

/** The widget's name in app.config.ts. */
export const FOCUS_WIDGET = 'Focus';

/** When the running Focus ends (ms), so the widget can show it after a restart too. */
const ENDS_KEY = 'widget.focusEndsAt';

/** The widget's texts in the app's language. */
export function focusWidgetText(endsAt: number | null): FocusWidgetText {
  return {
    title: tr('Start Focus'),
    sub: tr('Choose how long. One tap.'),
    big: { 15: '15', 30: '30', 60: '60', 120: tr('{h} h', { h: 2 }) },
    small: { 15: tr('min'), 30: tr('min'), 60: tr('min'), 120: tr('Study') },
    runningTitle: endsAt ? tr('Focus until {time}', { time: formatClock(new Date(endsAt)) }) : tr('Focus'),
    runningSub: tr('Your chosen apps are closed for now'),
    stop: tr('Open ScreenLimit'),
  };
}

/** The widget as it should look now, for the given width. */
export async function renderFocusWidget(widthDp: number): Promise<React.JSX.Element> {
  let endsAt: number | null = null;
  try {
    const stored = Number(await AsyncStorage.getItem(ENDS_KEY));
    endsAt = stored > Date.now() ? stored : null;
  } catch {
    endsAt = null;
  }
  return <FocusWidget text={focusWidgetText(endsAt)} running={endsAt !== null} widthDp={widthDp} />;
}

/**
 * Remembers the running Focus (or none) and redraws every Focus widget on the
 * home screen. Never throws: the widget is a convenience.
 */
export async function updateFocusWidget(endsAt: number | null): Promise<void> {
  if (Platform.OS !== 'android') return;
  try {
    if (endsAt) await AsyncStorage.setItem(ENDS_KEY, String(endsAt));
    else await AsyncStorage.removeItem(ENDS_KEY);
    await requestWidgetUpdate({ widgetName: FOCUS_WIDGET, renderWidget: (info) => renderFocusWidget(info.width) });
  } catch {
    // No widget placed, or no native module (tests, web): nothing to redraw.
  }
}
