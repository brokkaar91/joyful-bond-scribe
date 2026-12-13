import React from 'react';
import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { requestWidgetUpdate } from 'react-native-android-widget';

import { screenTimeView } from '@/lib/screenTimeWidget';
import { averageDaily, type DayUsage } from '@/lib/usage';

import { ScreenTimeWidget, type ScreenTimeStyle } from './ScreenTimeWidget';

/** The widget's name in app.config.ts. */
export const SCREEN_TIME_WIDGET = 'ScreenTime';

const STYLE_KEY = 'widget.screenTimeStyle';
const DATA_KEY = 'widget.screenTimeData';

/** The last week as the app last read it, so the widget can draw without the app. */
type Stored = { week: DayUsage[]; usual: number };

/** Which look the user picked in Settings → Home-screen widgets. "number" until they pick. */
export async function screenTimeStyle(): Promise<ScreenTimeStyle> {
  try {
    return (await AsyncStorage.getItem(STYLE_KEY)) === 'week' ? 'week' : 'number';
  } catch {
    return 'number';
  }
}

export async function setScreenTimeStyle(style: ScreenTimeStyle): Promise<void> {
  try {
    await AsyncStorage.setItem(STYLE_KEY, style);
  } catch {
    // Not saved: the widget keeps its look.
  }
  await redrawScreenTimeWidget();
}

async function stored(): Promise<Stored | null> {
  try {
    const raw = await AsyncStorage.getItem(DATA_KEY);
    return raw ? (JSON.parse(raw) as Stored) : null;
  } catch {
    return null;
  }
}

/** The widget for the given width, from the given week (or the last one stored). */
export async function renderScreenTimeWidget(widthDp: number, data?: Stored | null): Promise<React.JSX.Element> {
  const d = data ?? (await stored()) ?? { week: [], usual: 0 };
  return <ScreenTimeWidget view={screenTimeView(d.week, d.usual)} style={await screenTimeStyle()} widthDp={widthDp} />;
}

async function redrawScreenTimeWidget(data?: Stored): Promise<void> {
  if (Platform.OS !== 'android') return;
  try {
    await requestWidgetUpdate({ widgetName: SCREEN_TIME_WIDGET, renderWidget: (info) => renderScreenTimeWidget(info.width, data) });
  } catch {
    // No widget placed, or no native module (tests, web): nothing to redraw.
  }
}

/**
 * Called when the app has read the phone's screen time: stores it for the
 * widget and redraws. `complete` are the full days before today, for the
 * usual day. Never throws: the widget is a convenience.
 */
export async function updateScreenTimeWidget(week: DayUsage[], complete: DayUsage[]): Promise<void> {
  const data: Stored = { week: week.slice(-7), usual: averageDaily(complete).minutes };
  try {
    await AsyncStorage.setItem(DATA_KEY, JSON.stringify(data));
  } catch {
    // Drawn from memory this once.
  }
  await redrawScreenTimeWidget(data);
}
