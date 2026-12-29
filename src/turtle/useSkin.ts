import { create } from 'zustand';

import type { SkinId } from './skins';

/** The shell someone chose. Apart from the game itself, so a drawing needs nothing else. */
export const useLook = create<{ skin: SkinId }>(() => ({ skin: 'classic' }));
export const useSkin = (): SkinId => useLook((s) => s.skin);
