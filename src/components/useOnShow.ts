import { useCallback } from 'react';
import { AppState } from 'react-native';
import { useFocusEffect } from 'expo-router';

/**
 * Runs when a screen comes into view, and again when someone comes back to
 * ScreenLimit with that screen still open. A tab stays mounted: without the
 * second part, Today showed this morning's numbers in the evening, and a
 * permission just switched on in Android's settings was still "off" here.
 * Wrap `run` in useCallback.
 */
export default function useOnShow(run: () => void): void {
  useFocusEffect(
    useCallback(() => {
      run();
      const sub = AppState.addEventListener('change', (state) => {
        if (state === 'active') run();
      });
      return () => sub.remove();
    }, [run]),
  );
}
