import { getSetting, setSetting, updateDoomscroll } from '@/db/repositories';
import { effectiveSettings, type DoomscrollSettings, type Mood } from '@/lib/doomscroll';
import { ScreenTime } from '@/native/ScreenTimeNative';

/**
 * The Scroll limit on an iPhone. iOS counts the minutes and brings the shield
 * up by itself (modules/screentime-native); here is what the user chooses on
 * our own screen after that.
 */

export async function doomscrollSettings(): Promise<DoomscrollSettings> {
  return effectiveSettings(await getSetting<Partial<DoomscrollSettings> | null>('doomscroll', null));
}

/** iOS lets no app dim the screen over another one. */
export const willDim = async () => false;

/** The stretch the last Scroll limit was about: its row in the history. */
export type OpenStretch = { package: string; rowId: number; pauses: number; minutes: number };
const KEY = 'iphoneStretch';
export const openStretch = () => getSetting<OpenStretch | null>(KEY, null);
export const setOpenStretch = (s: OpenStretch | null) => setSetting(KEY, s);

export async function doomscrollChoice(choice: 'stop' | 'more', mood: Mood | null): Promise<void> {
  const s = await openStretch();
  if (!s) return;
  if (mood) await updateDoomscroll(s.rowId, { mood }).catch(() => undefined);
  if (choice === 'more') await ScreenTime.moreTime(s.package);
  // The native side writes "stopped" in its log, as it does for the button on the shield.
  else await ScreenTime.stopScrolling(s.package);
}

export const doomscrollReset = () => setOpenStretch(null);
