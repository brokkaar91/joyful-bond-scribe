import { usePause, type ActivePause } from './pause';

/** The pause to show: the one that is running (the iPhone: pauseOnScreen.ios.ts). */
export function usePauseOnScreen(): ActivePause | null {
  return usePause((s) => s.active);
}
