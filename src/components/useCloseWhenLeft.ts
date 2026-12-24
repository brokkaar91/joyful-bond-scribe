import { useCallback, useRef } from 'react';
import { useFocusEffect } from 'expo-router';

/**
 * A sheet goes with the screen it belongs to. Android draws it over everything
 * in ScreenLimit: left open when someone went on to another app, it covered the
 * pause that came up there.
 */
export default function useCloseWhenLeft(close: () => void): void {
  const latest = useRef(close);
  latest.current = close;
  useFocusEffect(useCallback(() => () => latest.current(), []));
}
