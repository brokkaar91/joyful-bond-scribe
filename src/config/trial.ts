/**
 * The trial app (docs/PROEF.md): "ScreenLimit Test", installed next to the real
 * one, with two simpler versions in it. Everything of the trial hangs on this
 * one switch; without EXPO_PUBLIC_PROEF the app is the real ScreenLimit.
 */
export const PROEF = process.env.EXPO_PUBLIC_PROEF === '1';

export const REAL_PACKAGE = 'com.getscreenlimit.app';
export const TRIAL_PACKAGE = 'com.getscreenlimit.app.proef';

/** This app's own package name, as in app.config.ts. */
export const OWN_PACKAGE = PROEF ? TRIAL_PACKAGE : REAL_PACKAGE;

/** The name in Android's own lists, so people know what to look for. */
export const APP_NAME = PROEF ? 'ScreenLimit Test' : 'ScreenLimit';

/** ScreenLimit itself: never in a list of apps, never paused. In the trial that goes for both apps. */
export function isScreenLimit(packageName: string): boolean {
  return packageName === OWN_PACKAGE || (PROEF && packageName === REAL_PACKAGE);
}

/** The app's own links ("screenlimit://focus"), as the widgets open them. */
export const SCHEME = PROEF ? 'screenlimitproef' : 'screenlimit';
export const appLink = (path: string): string => `${SCHEME}://${path}`;

/** The language before anyone chose one: English first in the real app; the trial follows the phone. */
export const FIRST_LANGUAGE = PROEF ? ('system' as const) : ('en' as const);
