import { APP_NAME } from './brand';

/**
 * The test app: "Turtle Mode Test", with an address of its own, so it can stand
 * next to the real one. Everything of it hangs on this one switch.
 */
export const PROEF = process.env.EXPO_PUBLIC_PROEF === '1';

/** As the phone's settings show it, and the name under the icon. */
export const LISTED_NAME = PROEF ? `${APP_NAME} Test` : APP_NAME;

/** Both addresses, as in app.config.ts. The first can never change once it is in Google Play. */
export const APP_ID = 'app.turtlemode';
export const TEST_ID = 'app.turtlemode.test';

/** Turtle Mode itself: never in a list of apps, never closed. */
export const isOwnApp = (packageName: string): boolean => packageName === APP_ID || packageName === TEST_ID;

/** The app's own links ("turtlemode://focus"), as the widgets open them. */
export const SCHEME = PROEF ? 'turtlemodetest' : 'turtlemode';
export const appLink = (path: string): string => `${SCHEME}://${path}`;

/** The language before anyone chose one: that of the phone. */
export const FIRST_LANGUAGE = 'system' as const;
