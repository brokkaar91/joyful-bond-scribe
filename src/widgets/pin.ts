import { Alert } from 'react-native';

import { tr } from '@/i18n';
import { PauseLoopNative } from '@/native/PauseLoopNative';

import { FOCUS_WIDGET } from './focusWidgetState';

/**
 * "Put Focus on your home screen": Android asks the user in its own dialog.
 * Launchers that can't do that get the long-press steps instead. Android never
 * places a widget by itself.
 */
export async function addFocusWidget(): Promise<void> {
  const asked = await PauseLoopNative.requestPinWidget(FOCUS_WIDGET);
  if (asked) return;
  Alert.alert(
    tr('Put Focus on your home screen'),
    tr('Touch and hold an empty spot on your home screen, tap Widgets, find ScreenLimit and drag “ScreenLimit Focus” to where you want it.'),
  );
}
