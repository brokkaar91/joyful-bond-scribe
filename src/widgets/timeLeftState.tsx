import React from 'react';
import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { requestWidgetUpdate } from 'react-native-android-widget';

import { focusLeft, nextState, timeLeft, type FocusSpan, type LeftState, type Limits, type Turns } from '@/lib/timeLeft';
import type { DayUsage } from '@/lib/usage';
import { PauseLoopNative } from '@/native/PauseLoopNative';

import { TimeLeftWidget } from './TimeLeftWidget';

/**
 * The all-in-one widget's name in app.config.ts. It is "Focus" because that
 * widget became this one: another name would take it off every home screen.
 */
export const MAIN_WIDGET = 'Focus';

const STATE_KEY = 'widget.timeLeft';
const FOCUS_KEY = 'widget.focus';

type Stored = LeftState & {
  /** Usage access was on: without it nothing is measured. */
  measured: boolean;
  /** The icons of these apps, so the widget has them while ScreenLimit is closed. */
  icons: Record<string, string>;
};

/** In memory while this JavaScript runs; undefined until read back. */
let state: Stored | null | undefined;
let focus: FocusSpan | null | undefined;
/** The last drawing had the green bar of a running Focus. */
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
  barShown = span !== null;
  // While a Focus runs, the phone's clock redraws the bar every minute (WidgetClock.kt).
  if (span) void PauseLoopNative.setWidgetClock(new Date(span.endsAt)).catch(() => undefined);
  return (
    <TimeLeftWidget
      time={s ? timeLeft(s) : null}
      // Turns are counted by ScreenLimit itself, so they need no usage access.
      measured={s?.turns ? true : (s?.measured ?? true)}
      icons={s?.icons ?? {}}
      focus={focusLeft(span, Date.now(), s?.turns !== undefined)}
      deals={s?.turns !== undefined}
      widthDp={widthDp}
      heightDp={heightDp}
    />
  );
}

/** Draws the widget again from what is known, without reading the phone's log. Never throws. */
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
 * The home screen came up, or a minute passed there. Without new numbers only
 * the bar of a running Focus moves, or of one that just ended.
 */
export async function tickTimeLeftWidget(): Promise<void> {
  if (barShown || (await currentFocus())) await redrawTimeLeftWidget();
}

/** The minutes of a day per app, for only these apps: nothing else is kept for the widget. */
const only = (day: DayUsage, limits: Limits) => Object.fromEntries(limits.apps.map((a) => [a.pkg, day.perPackage[a.pkg] ?? 0]));

export type Reading = { today: DayUsage; yesterday: DayUsage | null; measured: boolean };

/**
 * New numbers from the phone's log, and, when ScreenLimit itself runs, the
 * limits as they are now (else the ones from last time). Kept for the next
 * time Android asks for the widget; the caller draws it.
 */
export async function saveTimeLeft(reading: Reading, limits?: Limits & { icons: Record<string, string>; turns?: Turns }): Promise<void> {
  const before = await currentState();
  const { today, yesterday, measured } = reading;
  const now = limits ?? before;
  if (!now) return;
  const known = { apps: now.apps, total: now.total };
  const next = nextState(before, {
    ...known,
    day: today.key,
    yesterday: yesterday?.key ?? '',
    used: only(today, known),
    // The day before, for the apps that had a limit then. A day without any use was not measured.
    usedYesterday: yesterday && before && yesterday.total > 0 ? only(yesterday, before) : null,
  });
  // An icon that isn't read yet keeps the one from last time.
  const icons = Object.fromEntries((now.turns?.apps ?? known.apps).flatMap(({ pkg }) => {
    const icon = now.icons[pkg] ?? before?.icons[pkg];
    return icon ? [[pkg, icon] as const] : [];
  }));
  state = { ...next, measured, icons, ...(now.turns ? { turns: now.turns } : {}) };
  await write(STATE_KEY, state);
}

/** A Focus began (or none runs any more): remembered, and shown on the widget. */
export async function updateFocusWidget(span: FocusSpan | null): Promise<void> {
  if (Platform.OS !== 'android') return;
  focus = span && { startedAt: span.startedAt, endsAt: span.endsAt };
  await write(FOCUS_KEY, focus);
  if (!focus) await PauseLoopNative.setWidgetClock(null).catch(() => undefined);
  await redrawTimeLeftWidget();
}
