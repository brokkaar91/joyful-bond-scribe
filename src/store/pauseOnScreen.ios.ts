import { useRef } from 'react';

import { usePause, type ActivePause } from './pause';

/**
 * The pause to show. After the choice an iPhone needs a moment to go back to the app;
 * until then the pause stays where it was, instead of an empty screen.
 */
export function usePauseOnScreen(): ActivePause | null {
  const active = usePause((s) => s.active);
  const last = useRef(active);
  if (active) last.current = active;
  return active ?? last.current;
}
