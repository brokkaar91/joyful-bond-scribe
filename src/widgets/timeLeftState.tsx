import React from 'react';
import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { requestWidgetUpdate } from 'react-native-android-widget';

import { barOf, leftView, type FocusSpan, type WidgetState } from '@/lib/timeLeft';
import { PauseLoopNative } from '@/native/PauseLoopNative';

import { TimeLeftWidget } from './TimeLeftWidget';

/**
 * The all-in-one widget's name in app.config.ts. It is "Focus" because that
 * widget became this one: another name would take it off every home screen.
 */
export const MAIN_WIDGET = 'Focus';

const STATE_KEY = 'widget.left';
const FOCUS_KEY = 'widget.focus';

/** With the icons of these apps, so the widget has them while ScreenLimit is closed. */
type Stored = WidgetState & { icons: Record<string, string> };

/** In memory while this JavaScript runs; undefined until read back. */
let state: Stored | null | undefined;
let focus: FocusSpan | null | undefined;
/** The last drawing had the bar on it, so the minutes move. */
let barShown = false;
/** The picture of the widget in ScreenLimit itself (WidgetPicture.tsx). */
const listeners = new Set<() => void>();

export function onTimeLeftChange(listener: () => void): () => void {
  listeners.add(listener);
  return () => void listeners.delete(listener);
}

async function read<T>(key: string): Promise<T | null> {
  try {
    const raw = await AsyncStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

async function write(key: string, value: unknown): Promise<void> {
  try {
    if (value === null) await AsyncStorage.removeItem(key);
    else await AsyncStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Not saved: right until ScreenLimit starts again, and then read anew.
  }
}

async function currentState(): Promise<Stored | null> {
  if (state === undefined) {
    const stored = await read<Stored>(STATE_KEY);
    // Something newer may have come in while reading.
    if (state === undefined) state = stored;
  }
  return state;
}

async function currentFocus(): Promise<FocusSpan | null> {
  if (focus === undefined) {
    const stored = await read<FocusSpan>(FOCUS_KEY);
    if (focus === undefined) focus = stored;
  }
  return focus && focus.endsAt > Date.now() ? focus : null;
}

/** The widget as it should look now, for this size. */
export async function renderTimeLeftWidget(widthDp: number, heightDp: number): Promise<React.JSX.Element> {
  const [s, span] = [await currentState(), await currentFocus()];
  const bar = barOf(s, span, Date.now());
  barShown = bar !== null;
  // While it is there, the phone's clock redraws it every minute (WidgetClock.kt).
  if (bar) void PauseLoopNative.setWidgetClock(new Date(bar.endsAt)).catch(() => undefined);
  return <TimeLeftWidget left={s ? leftView(s) : null} icons={s?.icons ?? {}} bar={bar} widthDp={widthDp} heightDp={heightDp} />;
}

/** Draws the widget again from what is known. Never throws. */
export async function redrawTimeLeftWidget(): Promise<void> {
  listeners.forEach((changed) => changed());
  if (Platform.OS !== 'android') return;
  try {
    await requestWidgetUpdate({ widgetName: MAIN_WIDGET, renderWidget: (info) => renderTimeLeftWidget(info.width, info.height) });
  } catch {
    // No widget placed, or no native module (tests, web): nothing to redraw.
  }
}

/**
 * The home screen came up, or a minute passed there. What is left stands still
 * while nobody is in the app: only the bar moves, also when it just ended or a
 * set time began.
 */
export async function tickTimeLeftWidget(): Promise<void> {
  if (barShown || barOf(await currentState(), await currentFocus(), Date.now())) await redrawTimeLeftWidget();
}

/** What ScreenLimit knows now, kept for the next time Android asks for the widget; the caller draws it. */
export async function saveTimeLeft(next: WidgetState, icons: Record<string, string>): Promise<void> {
  const before = await currentState();
  state = {
    ...next,
    // An icon that isn't read yet keeps the one from last time.
    icons: Object.fromEntries(next.apps.flatMap(({ pkg }) => {
      const icon = icons[pkg] ?? before?.icons[pkg];
      return icon ? [[pkg, icon] as const] : [];
    })),
  };
  await write(STATE_KEY, state);
}

/** "Shield up" began (or none runs any more): remembered, and shown on the widget. */
export async function updateFocusWidget(span: FocusSpan | null): Promise<void> {
  if (Platform.OS !== 'android') return;
  focus = span && { startedAt: span.startedAt, endsAt: span.endsAt };
  await write(FOCUS_KEY, focus);
  if (!focus) await PauseLoopNative.setWidgetClock(null).catch(() => undefined);
  await redrawTimeLeftWidget();
}
