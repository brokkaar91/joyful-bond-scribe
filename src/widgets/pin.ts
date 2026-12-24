import { Alert } from 'react-native';

import { tr } from '@/i18n';
import { PauseLoopNative } from '@/native/PauseLoopNative';

import { MAIN_WIDGET } from './timeLeftState';

/**
 * "Put … on your home screen": Android asks the user in its own dialog.
 * Launchers that can't do that get the long-press steps instead. Android never
 * places a widget by itself.
 */
export async function addWidget(name: string): Promise<void> {
  const asked = await PauseLoopNative.requestPinWidget(name);
  if (asked) return;
  Alert.alert(
    tr('Add a widget'),
    tr('Touch and hold an empty spot on your home screen, tap Widgets, find ScreenLimit and drag the widget to where you want it.'),
  );
}

/** The all-in-one widget: what is left per app, and Focus. */
export function addMainWidget(): Promise<void> {
  return addWidget(MAIN_WIDGET);
}
