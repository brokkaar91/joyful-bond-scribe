/**
 * Android names every app itself, so ScreenLimit has its own list. An iPhone
 * that keeps the names of apps to itself has only Apple's (appPicker.ios.ts).
 */
export const usePicksInAppleList = (): boolean => false;

export async function pickApps(): Promise<boolean> {
  return false;
}
